import { createForbiddenError, createUserInputError } from '../errorUtils'
import { isStateUser } from '../../domain-models'
import type { MutationResolvers } from '../../gen/gqlServer'
import { logResolverError, logResolverSuccess } from '../../logger'
import type { Store } from '../../postgres'
import { NotFoundError } from '../../postgres'
import { withResolverSpan, setResolverDetails } from '../attributeHelper'
import type { LDService } from '../../launchDarkly/launchDarkly'
import { GraphQLError } from 'graphql/index'
import {
    validateContractDraftRevisionInput,
    validateEQROContractDraftRevisionInput,
    validateEBContractDraftRevisionInput,
} from '../../domain-models/contractAndRates'
import { canSyntheticDataWrite, canWrite } from '../../oauth/oauthAuthorization'
import {
    parseAndUpdateChipOnlyFields,
    parseAndUpdateEqroFields,
    parseAndUpdateEbFields,
} from '../../domain-models/contractAndRates/dataValidatorHelpers'
import { parseAndValidateDocuments } from '../documentHelpers'

export function updateContractDraftRevision(
    store: Store,
    launchDarkly: LDService
): MutationResolvers['updateContractDraftRevision'] {
    return async (_parent, { input }, context) => {
        const { user } = context

        return withResolverSpan(
            context,
            'updateContractDraftRevision',
            { 'mcreview.package_id': input.contractID },
            async (span) => {
                setResolverDetails(span, user)

                // Check OAuth client read permissions
                if (
                    !canWrite(context) &&
                    !canSyntheticDataWrite(
                        context,
                        'updateContractDraftRevision'
                    )
                ) {
                    const errMessage = `OAuth client does not have write permissions`
                    logResolverError(
                        'updateContractDraftRevision',
                        errMessage,
                        context
                    )
                    throw new GraphQLError(errMessage, {
                        extensions: {
                            code: 'FORBIDDEN',
                            cause: 'INSUFFICIENT_OAUTH_GRANTS',
                        },
                    })
                }

                const featureFlags = await launchDarkly.allFlags({
                    key: context.user.email,
                })
                const { formData, contractID, lastSeenUpdatedAt } = input

                const contractWithHistory =
                    await store.findContractWithHistory(contractID)

                if (contractWithHistory instanceof Error) {
                    const errMessage = `Issue finding contract message: ${contractWithHistory.message}`
                    logResolverError(
                        'updateContractDraftRevision',
                        errMessage,
                        context
                    )

                    if (contractWithHistory instanceof NotFoundError) {
                        throw new GraphQLError(errMessage, {
                            extensions: {
                                code: 'NOT_FOUND',
                                cause: 'DB_ERROR',
                            },
                        })
                    }

                    throw new GraphQLError(errMessage, {
                        extensions: {
                            code: 'INTERNAL_SERVER_ERROR',
                            cause: 'DB_ERROR',
                        },
                    })
                }

                // This resolver is only callable by state users from the same state as the contract
                if (
                    !isStateUser(context.user) ||
                    contractWithHistory.stateCode !== context.user.stateCode
                ) {
                    const msg = !isStateUser(context.user)
                        ? 'User not authorized to modify state data'
                        : 'User not authorized to fetch data from a different state'
                    logResolverError(
                        'updateContractDraftRevision',
                        msg,
                        context
                    )
                    throw createForbiddenError(msg)
                }

                if (
                    !contractWithHistory.draftRevision ||
                    contractWithHistory.status === 'SUBMITTED' ||
                    contractWithHistory.status === 'RESUBMITTED'
                ) {
                    const errMessage = `Contract is not in editable state. Contract: ${contractID} Status: ${contractWithHistory.status}`
                    logResolverError(
                        'updateContractDraftRevision',
                        errMessage,
                        context
                    )
                    throw createUserInputError(errMessage, 'contractID')
                }

                // If updatedAt does not match concurrent editing occurred.
                if (
                    contractWithHistory.draftRevision.updatedAt.getTime() !==
                    lastSeenUpdatedAt.getTime()
                ) {
                    const errMessage = `Concurrent update error: The data you are trying to modify has changed since you last retrieved it. Please refresh the page to continue.`
                    logResolverError(
                        'updateContractDraftRevision',
                        errMessage,
                        context
                    )
                    throw createUserInputError(errMessage)
                }

                const contractSubmissionType =
                    contractWithHistory.contractSubmissionType

                // Parse and validate documents
                const validatedContractDocuments = parseAndValidateDocuments(
                    formData.contractDocuments?.map((d) => ({
                        name: d.name,
                        s3URL: d.s3URL,
                        sha256: d.sha256,
                    })) || [],
                    'HEALTH_PLAN_DOCS'
                )

                const validatedSupportingDocuments = parseAndValidateDocuments(
                    formData.supportingDocuments?.map((d) => ({
                        name: d.name,
                        s3URL: d.s3URL,
                        sha256: d.sha256,
                    })) || [],
                    'HEALTH_PLAN_DOCS'
                )

                // Create formData with validated documents
                // Note: sha256 is required in GenericDocumentInput, so we assert it's present
                const formDataWithValidatedDocs = {
                    ...formData,
                    contractDocuments: validatedContractDocuments.map(
                        (doc) => ({
                            ...doc,
                            sha256: doc.sha256!,
                        })
                    ),
                    supportingDocuments: validatedSupportingDocuments.map(
                        (doc) => ({
                            ...doc,
                            sha256: doc.sha256!,
                        })
                    ),
                }

                // Using zod to validate and transform graphQL types into domain types.
                const draftValidators = {
                    HEALTH_PLAN: () =>
                        validateContractDraftRevisionInput(
                            formDataWithValidatedDocs,
                            contractWithHistory.stateCode,
                            store,
                            featureFlags
                        ),
                    EQRO: () =>
                        validateEQROContractDraftRevisionInput(
                            formDataWithValidatedDocs,
                            contractWithHistory.stateCode,
                            store
                        ),
                    ENROLLMENT_BROKER: () =>
                        validateEBContractDraftRevisionInput(
                            formDataWithValidatedDocs
                        ),
                }
                const parsedFormData = draftValidators[contractSubmissionType]()

                if (parsedFormData instanceof Error) {
                    const errMessage = parsedFormData.message
                    logResolverError(
                        'updateContractDraftRevision',
                        errMessage,
                        context
                    )
                    throw createUserInputError(errMessage)
                }

                // Clear fields that depend on changed answers
                const currentFormData =
                    contractWithHistory.draftRevision.formData
                const fieldUpdaters = {
                    HEALTH_PLAN: () =>
                        parseAndUpdateChipOnlyFields(
                            parsedFormData,
                            featureFlags
                        ),
                    EQRO: () =>
                        parseAndUpdateEqroFields(
                            currentFormData,
                            parsedFormData
                        ),
                    ENROLLMENT_BROKER: () =>
                        parseAndUpdateEbFields(currentFormData, parsedFormData),
                }
                const editableFormData = fieldUpdaters[contractSubmissionType]()

                const contractorID = editableFormData.ebContractorID
                if (contractorID != null) {
                    if (contractorID.trim().length === 0) {
                        throw createUserInputError(
                            'ebContractorID must reference an existing EB contractor',
                            'ebContractorID'
                        )
                    }
                    const contractor =
                        await store.findEBContractorByID(contractorID)
                    if (contractor instanceof NotFoundError) {
                        throw createUserInputError(
                            'ebContractorID must reference an existing EB contractor',
                            'ebContractorID'
                        )
                    }
                    if (contractor instanceof Error) {
                        logResolverError(
                            'updateContractDraftRevision',
                            contractor.message,
                            context
                        )
                        throw new GraphQLError(
                            'Error validating ebContractorID',
                            {
                                extensions: {
                                    code: 'INTERNAL_SERVER_ERROR',
                                    cause: 'DB_ERROR',
                                },
                            }
                        )
                    }
                }

                // Update contract draft revision
                const updateResult = await store.updateDraftContract({
                    contractID,
                    formData: editableFormData,
                })

                if (updateResult instanceof Error) {
                    const errMessage = `Error updating form data: ${contractID}:: ${updateResult.message}`
                    logResolverError(
                        'updateContractDraftRevision',
                        errMessage,
                        context
                    )
                    throw new GraphQLError(errMessage, {
                        extensions: {
                            code: 'INTERNAL_SERVER_ERROR',
                            cause: 'DB_ERROR',
                        },
                    })
                }

                logResolverSuccess('updateContractDraftRevision', context)

                return {
                    contract: updateResult,
                }
            }
        )
    }
}
