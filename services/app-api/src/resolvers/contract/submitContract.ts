import type { Emailer } from '../../emailer'
import {
    defaultFeatureFlags,
    type LDService,
} from '../../launchDarkly/launchDarkly'
import type { Store } from '../../postgres'
import { NotFoundError } from '../../postgres'
import { logError, logResolverError, logResolverSuccess } from '../../logger'
import { isStateUser, contractSubmitters } from '../../domain-models'
import {
    type CHIPFederalAuthority,
    federalAuthorityKeysForCHIP,
    modifiedProvisionMedicaidAmendmentKeys,
    modifiedProvisionMedicaidBaseKeys,
    provisionCHIPKeys,
} from '@mc-review/submissions'
import { createForbiddenError, createUserInputError } from '../errorUtils'
import { GraphQLError } from 'graphql'
import {
    withResolverSpan,
    setResolverDetails,
    recordResolverError,
} from '../attributeHelper'
import type { MutationResolvers, State } from '../../gen/gqlServer'
import {
    parseContract,
    parseEQROContract,
    parseEnrollmentBrokerContract,
} from '../../domain-models/contractAndRates/dataValidatorHelpers'
import type { UpdateInfoType, PackageStatusType } from '../../domain-models'
import type { UpdateDraftContractRatesArgsType } from '../../postgres/contractAndRates/updateDraftContractRates'
import {
    isCHIPOnly,
    isContractWithProvisions,
    generateApplicableProvisionsList,
} from '../../domain-models/contractAndRates'
import type { GeneralizedProvisionType } from '@mc-review/submissions'
import { canSyntheticDataWrite, canWrite } from '../../oauth/oauthAuthorization'
import type { DocumentZipService } from '../../zip/generateZip'
import { buildResubmitRevisionChanges } from '../../emailer/emails/resubmitRevisionChanges'
import { getStateAnalystsEmails, getStatePrograms } from '../helpers'

const validateStatusAndUpdateInfo = (
    status: PackageStatusType,
    updateInfo: UpdateInfoType,
    submittedReason?: string
) => {
    if (status === 'UNLOCKED' && submittedReason) {
        updateInfo.updatedReason = submittedReason // !destructive - edits the actual update info attached to submission
    } else if (status === 'UNLOCKED' && !submittedReason) {
        const errMessage = 'Resubmission requires a reason'
        logError('submitContract', errMessage)
        throw createUserInputError(errMessage)
    } else if (status === 'RESUBMITTED' || status === 'SUBMITTED') {
        const errMessage = `Attempted to submit an already submitted package.`
        logError('submitContract', errMessage)
        throw new GraphQLError(errMessage, {
            extensions: {
                code: 'INTERNAL_SERVER_ERROR',
                cause: 'INVALID_PACKAGE_STATUS',
            },
        })
    }
}

export function submitContract(
    store: Store,
    emailer: Emailer,
    launchDarkly: LDService,
    documentZip: DocumentZipService
): MutationResolvers['submitContract'] {
    return async (_parent, { input }, context) => {
        const { user } = context

        return withResolverSpan(
            context,
            'submitContract',
            { 'mcreview.contract_id': input.contractID },
            async (span) => {
                setResolverDetails(span, user)

                const featureFlags =
                    (await launchDarkly.allFlags({
                        key: context.user.email,
                    })) ?? defaultFeatureFlags()

                // Check OAuth client read permissions
                if (
                    !canWrite(context) &&
                    !canSyntheticDataWrite(context, 'submitContract')
                ) {
                    const errMessage = `OAuth client does not have write permissions`
                    logResolverError('submitContract', errMessage, context)

                    throw new GraphQLError(errMessage, {
                        extensions: {
                            code: 'FORBIDDEN',
                            cause: 'INSUFFICIENT_OAUTH_GRANTS',
                        },
                    })
                }

                const { submittedReason, contractID } = input
                //Set updateInfo default to initial submission
                const updateInfo: UpdateInfoType = {
                    updatedAt: new Date(),
                    updatedBy: context.user,
                    updatedReason: 'Initial submission',
                }

                // This resolver is only callable by state users
                if (!isStateUser(user)) {
                    logResolverError(
                        'submitContract',
                        'user not authorized to fetch state data',
                        context
                    )
                    throw createForbiddenError(
                        'user not authorized to fetch state data'
                    )
                }
                const stateFromCurrentUser: State['code'] = user.stateCode

                // fetch contract and related rates
                // this could be replaced with parsing to locked versus unlocked contracts and rates when types are available
                const contractWithHistory = await store.findContractWithHistory(
                    input.contractID
                )

                if (contractWithHistory instanceof Error) {
                    const errMessage = `Issue finding a contract with history with id ${input.contractID}. Message: ${contractWithHistory.message}`
                    logResolverError('fetchContract', errMessage, context)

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

                const contractSubmissionType =
                    contractWithHistory.contractSubmissionType

                // Validate user authorized to fetch state
                if (contractWithHistory.stateCode !== stateFromCurrentUser) {
                    logResolverError(
                        'submitContract',
                        'user not authorized to fetch data from a different state',
                        context
                    )
                    throw createForbiddenError(
                        'user not authorized to fetch data from a different state'
                    )
                }

                validateStatusAndUpdateInfo(
                    contractWithHistory.status,
                    updateInfo,
                    submittedReason || undefined
                )

                if (!contractWithHistory.draftRevision) {
                    const errMsg =
                        'Submission should not be submittable without a draft revision'
                    logResolverError('submitContract', errMsg, context)
                    throw new GraphQLError(errMsg, {
                        extensions: {
                            code: 'INTERNAL_SERVER_ERROR',
                            cause: 'DB_ERROR',
                        },
                    })
                }

                const initialFormData = {
                    ...contractWithHistory.draftRevision.formData,
                }
                const contractRevisionID = contractWithHistory.draftRevision.id
                const draftRatesWithoutLinkedRates =
                    contractWithHistory.draftRates?.filter((rate) => {
                        return rate.draftRevision?.formData
                    })

                // Remove fields from edits on irrelevant logic branches
                // - CHIP_ONLY population covered should not contain any provision or authority relevant to other population.
                // - We delete at submission instead of update to preserve rates data in case user did not
                // intend or would like to revert the submission type before submitting.
                if (isCHIPOnly(contractWithHistory)) {
                    // remove invalid provisions
                    if (isContractWithProvisions(contractWithHistory)) {
                        const validProvisionsKeys: GeneralizedProvisionType[] =
                            [
                                ...generateApplicableProvisionsList(
                                    contractWithHistory
                                ),
                            ]

                        const allProvisionKeys: GeneralizedProvisionType[] = [
                            ...provisionCHIPKeys,
                            ...modifiedProvisionMedicaidBaseKeys,
                            ...modifiedProvisionMedicaidAmendmentKeys,
                        ]

                        allProvisionKeys.forEach((provision) => {
                            if (!validProvisionsKeys.includes(provision)) {
                                initialFormData[provision] = undefined
                            }
                        })
                    }

                    initialFormData.federalAuthorities =
                        initialFormData.federalAuthorities.filter((authority) =>
                            federalAuthorityKeysForCHIP.includes(
                                authority as CHIPFederalAuthority
                            )
                        )
                }

                // Clear the procurement attestation if the contract is no longer a base contract
                if (initialFormData.contractType !== 'BASE') {
                    initialFormData.procurementAttestation = undefined
                }

                const contractToParse = Object.assign({}, contractWithHistory)
                contractToParse.draftRevision = {
                    ...contractWithHistory.draftRevision,
                    formData: initialFormData,
                }

                contractToParse.draftRates = draftRatesWithoutLinkedRates

                // MCR-5970 if user changes DSNP, ensure rate medicaidPopulations is cleared out
                const isDsnp = initialFormData.dsnpContract

                const contractParsers = {
                    HEALTH_PLAN: parseContract,
                    EQRO: parseEQROContract,
                    ENROLLMENT_BROKER: parseEnrollmentBrokerContract,
                }
                const parsedContract = contractParsers[contractSubmissionType](
                    contractToParse,
                    contractWithHistory.stateCode,
                    store,
                    featureFlags
                )

                if (parsedContract instanceof Error) {
                    const errMessage = parsedContract.message
                    logResolverError('submitContract', errMessage, context)
                    throw createUserInputError(
                        errMessage,
                        'contractID',
                        contractWithHistory.id
                    )
                }
                // add all rates (including any linked rates) back in
                parsedContract.draftRates = contractWithHistory.draftRates
                const parsedSubmissionType =
                    parsedContract.draftRevision?.formData.submissionType

                // If this contract is being submitted as CONTRACT_ONLY but still has associations with rates
                // we need to prune those rates at submission time to make the submission clean
                if (
                    parsedSubmissionType === 'CONTRACT_ONLY' &&
                    parsedContract.draftRates &&
                    parsedContract.draftRates.length > 0
                ) {
                    const rateUpdates: UpdateDraftContractRatesArgsType = {
                        contractID: parsedContract.id,
                        rateUpdates: {
                            create: [],
                            update: [],
                            link: [],
                            unlink: [],
                            delete: [],
                        },
                    }

                    for (const draftRate of parsedContract.draftRates) {
                        if (draftRate.revisions.length === 0) {
                            if (
                                draftRate.parentContractID !== parsedContract.id
                            ) {
                                const errMessage =
                                    'This never submitted rate is not parented to this contract'
                                logResolverError(
                                    'submitContract',
                                    errMessage,
                                    context
                                )
                                console.error(
                                    errMessage,
                                    parsedContract.id,
                                    draftRate.id
                                )
                                throw new GraphQLError(errMessage, {
                                    extensions: {
                                        code: 'INTERNAL_SERVER_ERROR',
                                        cause: 'DB_ERROR',
                                    },
                                })
                            }

                            // this is a child draft rate, delete it
                            rateUpdates.rateUpdates.delete.push({
                                rateID: draftRate.id,
                            })
                        } else {
                            // this is a linked rate, unlink it
                            rateUpdates.rateUpdates.unlink.push({
                                rateID: draftRate.id,
                            })
                        }
                    }
                    const rateResult =
                        await store.updateDraftContractRates(rateUpdates)
                    if (rateResult instanceof Error) {
                        const errMessage =
                            'Error while attempting to clean up rates from a now CONTRACT_ONLY submission'
                        logResolverError('submitContract', errMessage, context)
                        throw new GraphQLError(errMessage, {
                            extensions: {
                                code: 'INTERNAL_SERVER_ERROR',
                                cause: 'DB_ERROR',
                            },
                        })
                    }
                }

                //Contract and rates rate verification
                if (parsedSubmissionType === 'CONTRACT_AND_RATES') {
                    //Ensure a contract and rates contract includes rates
                    if (
                        !parsedContract.draftRates ||
                        parsedContract.draftRates.length === 0
                    ) {
                        const errMessage = `Attempted to submit a contract and rates contract without rates: ${parsedContract.id}`
                        logResolverError('submitContract', errMessage, context)
                        throw createUserInputError(
                            errMessage,
                            'contractID',
                            contractID
                        )
                    }

                    //Ensure included rates are in a valid state
                    if (
                        parsedContract.draftRates &&
                        parsedContract.draftRates.length > 0
                    ) {
                        for (const draftRate of parsedContract.draftRates) {
                            if (
                                ['WITHDRAWN'].includes(
                                    draftRate.consolidatedStatus
                                )
                            ) {
                                const errMessage = `Attempted to submit a contract with a withdrawn rate. Rate id: ${draftRate.id}`
                                logResolverError(
                                    'submitContract',
                                    errMessage,
                                    context
                                )
                                throw createUserInputError(
                                    errMessage,
                                    'rateID',
                                    draftRate.id
                                )
                            }
                        }
                    }

                    //Ensure the rate is updated if dsnp is now false
                    if (
                        !isDsnp &&
                        parsedContract.draftRates &&
                        parsedContract.draftRates.length > 0
                    ) {
                        const updateRates: UpdateDraftContractRatesArgsType['rateUpdates']['update'] =
                            []
                        const linkRates: UpdateDraftContractRatesArgsType['rateUpdates']['link'] =
                            []

                        parsedContract.draftRates.forEach((rate, idx) => {
                            if (rate.parentContractID !== parsedContract.id) {
                                // keep linked rates
                                linkRates.push({
                                    rateID: rate.id,
                                    ratePosition: idx + 1,
                                })
                            }
                            if (rate.parentContractID === parsedContract.id) {
                                // update if it's a child rate and clear off rateMedicaidPopulations
                                if (rate.draftRevision?.formData) {
                                    rate.draftRevision.formData.rateMedicaidPopulations =
                                        []
                                }
                                updateRates.push({
                                    rateID: rate.id,
                                    formData: {
                                        ...rate.draftRevision?.formData,
                                    },
                                    ratePosition: idx + 1,
                                })
                            }
                        })

                        const rateUpdates: UpdateDraftContractRatesArgsType = {
                            contractID: parsedContract.id,
                            rateUpdates: {
                                create: [],
                                update: [...updateRates],
                                link: [
                                    ...linkRates.sort(
                                        (a, b) =>
                                            a.ratePosition - b.ratePosition
                                    ),
                                ],
                                unlink: [],
                                delete: [],
                            },
                        }

                        const rateUpdateResult =
                            await store.updateDraftContractRates(rateUpdates)
                        if (rateUpdateResult instanceof Error) {
                            const errMessage = `Failed to update rates on a child rate when dsnp false with ID: ${parsedContract.id}; ${rateUpdateResult.message}`
                            logResolverError(
                                'submitContract',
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
                    }
                }

                const updateResult = await store.updateDraftContractWithRates({
                    contractID: input.contractID,
                    formData: {
                        ...initialFormData,
                        managedCareEntities:
                            initialFormData.managedCareEntities,
                        stateContacts: initialFormData.stateContacts,
                        supportingDocuments:
                            initialFormData.supportingDocuments.map((doc) => {
                                return {
                                    name: doc.name,
                                    s3URL: doc.s3URL,
                                    sha256: doc.sha256,
                                    s3BucketName: doc.s3BucketName,
                                    s3Key: doc.s3Key,
                                }
                            }),
                        contractDocuments:
                            initialFormData.contractDocuments.map((doc) => {
                                return {
                                    name: doc.name,
                                    s3URL: doc.s3URL,
                                    sha256: doc.sha256,
                                    s3BucketName: doc.s3BucketName,
                                    s3Key: doc.s3Key,
                                }
                            }),
                    },
                })
                if (updateResult instanceof Error) {
                    const errMessage = `Failed to update to be submitted contract with ID: ${contractRevisionID}; ${updateResult.message}`
                    logResolverError('submitContract', errMessage, context)
                    throw new GraphQLError(errMessage, {
                        extensions: {
                            code: 'INTERNAL_SERVER_ERROR',
                            cause: 'DB_ERROR',
                        },
                    })
                }

                // From this point forward we use updateResult instead of contractWithHistory because it is now old data.

                // then submit the contract!
                const submitContractResult = await store.submitContract({
                    contractID: updateResult.id,
                    submittedByUserID: user.id,
                    submittedReason: updateInfo.updatedReason,
                    // `chip-submission-automation` LD flag — gates HEALTH_PLAN CHIP review determination.
                    chipSubmissionAutomationFlag: Boolean(
                        featureFlags?.['chip-submission-automation']
                    ),
                })
                if (submitContractResult instanceof Error) {
                    const errMessage = `Failed to submit contract revision with ID: ${contractRevisionID}; ${submitContractResult.message}`
                    logResolverError('submitContract', errMessage, context)
                    throw new GraphQLError(errMessage, {
                        extensions: {
                            code: 'INTERNAL_SERVER_ERROR',
                            cause: 'DB_ERROR',
                        },
                    })
                }

                // Generate zips!
                const contractZipRes =
                    await documentZip.createContractZips(submitContractResult)
                if (contractZipRes instanceof Error) {
                    const errMessage = `Failed to zip files for contract revision with ID: ${contractRevisionID}: ${contractZipRes.message}`
                    logResolverError('submitContract', errMessage, context)
                    recordResolverError(span, errMessage)
                }

                const rateZipRes =
                    await documentZip.createRateZips(submitContractResult)
                if (rateZipRes instanceof Array) {
                    const errorMessage = `Failed to zip files for ${rateZipRes.length} rate revision(s) on contract ${contractRevisionID}`
                    logResolverError('submitContract', errorMessage, context)
                    recordResolverError(span, errorMessage)

                    rateZipRes.forEach((error, index) => {
                        logResolverError(
                            'submitContract',
                            `Rate zip error ${index + 1}: ${error.message}`,
                            context
                        )
                    })
                }

                // EB emails are not built yet (MCR-6586 to MCR-6590).
                if (contractSubmissionType === 'ENROLLMENT_BROKER') {
                    console.info({
                        message:
                            'submitContract - skipped emails for ENROLLMENT_BROKER submission',
                        operation: 'submitContract',
                        contractID: submitContractResult.id,
                    })
                    logResolverSuccess('submitContract', context)
                    return { contract: submitContractResult }
                }

                // Send emails!
                const status = submitContractResult.status

                const stateAnalystsEmails = await getStateAnalystsEmails(
                    submitContractResult,
                    store,
                    context
                )

                // Get submitter email from every contract submitted revision.
                const submitterEmails = contractSubmitters(submitContractResult)

                const statePrograms = getStatePrograms(
                    submitContractResult.stateCode,
                    store,
                    context
                )

                let cmsContractEmailResult
                let stateContractEmailResult

                if (status === 'RESUBMITTED') {
                    let revisionChanges

                    // Revision history diffs are only enabled for Health plan submissions
                    if (
                        featureFlags['revision-history-enhancements'] &&
                        contractSubmissionType === 'HEALTH_PLAN'
                    ) {
                        const revisionDiff =
                            await store.findRevisionDiffByContractID({
                                contractID: submitContractResult.id,
                            })

                        if (revisionDiff instanceof Error) {
                            logResolverError(
                                'submitContract - revision diff lookup failed',
                                revisionDiff,
                                context
                            )
                            recordResolverError(span, revisionDiff)
                        } else {
                            revisionChanges = buildResubmitRevisionChanges(
                                submitContractResult,
                                revisionDiff,
                                statePrograms
                            )
                        }
                    }

                    cmsContractEmailResult =
                        contractSubmissionType === 'EQRO'
                            ? await emailer.sendResubmittedEQROCMSEmail(
                                  submitContractResult,
                                  updateInfo,
                                  statePrograms
                              )
                            : await emailer.sendResubmittedCMSEmail(
                                  submitContractResult,
                                  updateInfo,
                                  stateAnalystsEmails,
                                  statePrograms,
                                  revisionChanges
                              )
                    stateContractEmailResult =
                        contractSubmissionType === 'EQRO'
                            ? await emailer.sendResubmittedEQROStateEmail(
                                  submitContractResult,
                                  updateInfo,
                                  submitterEmails,
                                  statePrograms
                              )
                            : await emailer.sendResubmittedStateEmail(
                                  submitContractResult,
                                  updateInfo,
                                  submitterEmails,
                                  statePrograms
                              )
                } else if (status === 'SUBMITTED') {
                    cmsContractEmailResult =
                        contractSubmissionType === 'EQRO'
                            ? await emailer.sendCMSNewEQROContract(
                                  submitContractResult,
                                  statePrograms
                              )
                            : await emailer.sendCMSNewContract(
                                  submitContractResult,
                                  stateAnalystsEmails,
                                  statePrograms
                              )
                    stateContractEmailResult =
                        contractSubmissionType === 'EQRO'
                            ? await emailer.sendStateNewEQROContract(
                                  submitContractResult,
                                  submitterEmails,
                                  statePrograms
                              )
                            : await emailer.sendStateNewContract(
                                  submitContractResult,
                                  submitterEmails,
                                  statePrograms
                              )
                }

                if (
                    cmsContractEmailResult instanceof Error ||
                    stateContractEmailResult instanceof Error
                ) {
                    if (cmsContractEmailResult instanceof Error) {
                        logResolverError(
                            'submitContract - CMS email failed',
                            cmsContractEmailResult,
                            context
                        )
                    }
                    if (stateContractEmailResult instanceof Error) {
                        logResolverError(
                            'submitContract - state email failed',
                            stateContractEmailResult,
                            context
                        )
                    }
                    throw new GraphQLError('Email failed', {
                        extensions: {
                            code: 'INTERNAL_SERVER_ERROR',
                            cause: 'EMAIL_ERROR',
                        },
                    })
                }

                logResolverSuccess('submitContract', context)
                return { contract: submitContractResult }
            }
        )
    }
}
