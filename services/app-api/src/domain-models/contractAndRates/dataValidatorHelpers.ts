import {
    dsnpTriggers,
    eqroValidationAndReviewDetermination,
} from '@mc-review/submissions'
import type { FeatureFlagSettings } from '@mc-review/common-code'
import type { ContractDraftRevisionFormDataInput } from '../../gen/gqlServer'
import type { ContractFormDataType } from './formDataTypes'
import {
    ebContractFormDataSchema,
    eqroContractFormDataSchema,
    ilosContractFormDataSchema,
    submittableActuaryContactSchema,
    submittableStateContactSchema,
} from './formDataTypes'
import {
    preprocessNulls,
    populationCoveredSchema,
    updateDraftContractFormDataSchema,
    type UpdateDraftContractFormDataType,
} from './formDataTypes'
import { z } from 'zod'
import type { Store } from '../../postgres'
import {
    submittableContractSchema,
    submittableEQROContractSchema,
    submittableEBContractSchema,
    submittableILOSContractSchema,
} from './contractTypes'
import type { ContractType, ILOSContractType } from './contractTypes'

const validateStatutoryRegulatoryAttestation = (
    formData: ContractDraftRevisionFormDataInput,
    featureFlags?: FeatureFlagSettings
) =>
    preprocessNulls(
        z
            .string()
            .optional()
            .transform((val) => {
                if (featureFlags?.['438-attestation']) {
                    // Clear out existing statutoryRegulatoryAttestationDescription if statutoryRegulatoryAttestation is true
                    if (formData.statutoryRegulatoryAttestation && val) {
                        return undefined
                    }
                }

                return val ?? undefined
            })
    )

const validateProgramIDs = (stateCode: string, store: Store) => {
    return z.array(z.string()).superRefine((programs, ctx) => {
        const allPrograms = store.findPrograms(stateCode, programs)
        if (allPrograms instanceof Error) {
            ctx.addIssue({
                code: 'custom',
                message: allPrograms.message,
            })
        }
    })
}

const validatePopulationCovered = (
    formData: ContractDraftRevisionFormDataInput
) =>
    populationCoveredSchema.optional().superRefine((coveredType, ctx) => {
        if (
            coveredType === 'CHIP' &&
            formData.submissionType === 'CONTRACT_AND_RATES'
        ) {
            ctx.addIssue({
                code: 'custom',
                message:
                    'populationCoveredSchema of CHIP cannot be submissionType of CONTRACT_AND_RATES',
            })
        }
    })

const parseAndUpdateChipOnlyFields = (
    updateFormData: UpdateDraftContractFormDataType,
    featureFlags?: FeatureFlagSettings
) => {
    if (
        featureFlags?.['chip-submission-automation'] &&
        updateFormData.populationCovered === 'CHIP'
    ) {
        return {
            ...updateFormData,
            dsnpContract: undefined,
        }
    }

    return updateFormData
}

const validateContractDraftRevisionInput = (
    formData: ContractDraftRevisionFormDataInput,
    stateCode: string,
    store: Store,
    featureFlags?: FeatureFlagSettings
): UpdateDraftContractFormDataType | Error => {
    const parsedData = updateDraftContractFormDataSchema
        .extend({
            statutoryRegulatoryAttestationDescription:
                validateStatutoryRegulatoryAttestation(formData, featureFlags),
            programIDs: validateProgramIDs(stateCode, store),
            populationCovered: validatePopulationCovered(formData),
        })
        .safeParse(formData)

    if (parsedData.error) {
        return parsedData.error
    }

    if (!parsedData.data) {
        return new Error(
            'Error: validateContractDraftRevisionInput returned no data'
        )
    }

    return parsedData.data
}

/**
 * Clears all conditional EQRO question responses when any of the triggering
 * questions (contract type, population covered, or managed care entities) have changed.
 *
 * This ensures users must re-answer EQRO questions when their upstream selections change,
 * since different combinations of triggering questions display different EQRO questions.
 *
 * @param currentFormData - The existing form data from the database
 * @param updateFormData - The incoming form data with user updates
 * @returns The updated form data with EQRO fields nullified if triggering questions changed
 */
const parseAndUpdateEqroFields = (
    currentFormData: ContractFormDataType,
    updateFormData: UpdateDraftContractFormDataType
) => {
    const mutatableFormData = { ...updateFormData }

    // Normalize CHIP and MEDICAID_AND_CHIP switching from one to the other results in no changes in conditional questions.
    const normalizePopulation = (population: string | undefined | null) =>
        population === 'CHIP' || population === 'MEDICAID_AND_CHIP'
            ? 'CHIP_RELATED'
            : population

    // Check if any EQRO triggering questions have changed
    const contractTypeChanged =
        updateFormData.contractType !== currentFormData.contractType
    const populationChanged =
        normalizePopulation(updateFormData.populationCovered) !==
        normalizePopulation(currentFormData.populationCovered)
    const managedCareEntitiesChanged =
        updateFormData.managedCareEntities?.includes('MCO') !==
        currentFormData.managedCareEntities?.includes('MCO')

    if (
        !contractTypeChanged &&
        !populationChanged &&
        !managedCareEntitiesChanged
    ) {
        return mutatableFormData
    }

    // Clear all conditional EQRO questions if contract type, population, or managed care entities changed
    mutatableFormData.eqroNewContractor = null
    mutatableFormData.eqroProvisionChipEqrRelatedActivities = null
    mutatableFormData.eqroProvisionMcoEqrOrRelatedActivities = null
    mutatableFormData.eqroProvisionMcoNewOptionalActivity = null
    mutatableFormData.eqroProvisionNewMcoEqrRelatedActivities = null

    return mutatableFormData
}

const validateEQROContractDraftRevisionInput = (
    formData: ContractDraftRevisionFormDataInput,
    stateCode: string,
    store: Store
): UpdateDraftContractFormDataType | z.ZodError => {
    // Validate against schema
    const { data, error } = eqroContractFormDataSchema
        .extend({
            programIDs: validateProgramIDs(stateCode, store),
        })
        .safeParse(formData)

    if (error) {
        return error
    }

    return data
}

/**
 * Clears Enrollment Broker answers that depend on contract type. Only nulls, never sets.
 */
const parseAndUpdateEbFields = (
    currentFormData: ContractFormDataType,
    updateFormData: UpdateDraftContractFormDataType
) => {
    const mutatableFormData = { ...updateFormData }

    if (updateFormData.contractType === currentFormData.contractType) {
        return mutatableFormData
    }

    mutatableFormData.ebAmendmentNumber = null
    mutatableFormData.ebBaseContractInMCReview = null
    mutatableFormData.ebPreviousAmendmentInMCReview = null
    mutatableFormData.ebLinkedBaseContractID = null
    mutatableFormData.ebLinkedPreviousAmendmentID = null

    return mutatableFormData
}

const validateEBContractDraftRevisionInput = (
    formData: ContractDraftRevisionFormDataInput
): UpdateDraftContractFormDataType | z.ZodError => {
    const { data, error } = ebContractFormDataSchema.safeParse(formData)
    return error ?? data
}

const validateILOSContractDraftRevisionInput = (
    formData: ContractDraftRevisionFormDataInput,
    stateCode: string,
    store: Store
): UpdateDraftContractFormDataType | z.ZodError => {
    // Validate against schema
    const { data, error } = ilosContractFormDataSchema
        .extend({
            programIDs: validateProgramIDs(stateCode, store),
        })
        .safeParse(formData)

    if (error) {
        return error
    }

    return data
}

// Validates a draft update against the schema for the contract's submission type
// and applies that type's post-parse adjustments.
const parseContractDraftRevisionInput = (
    contract: ContractType,
    formData: ContractDraftRevisionFormDataInput,
    store: Store,
    featureFlags?: FeatureFlagSettings
): UpdateDraftContractFormDataType | Error => {
    const { contractSubmissionType, stateCode } = contract

    switch (contractSubmissionType) {
        case 'EQRO': {
            if (!contract.draftRevision) {
                return new Error('EQRO draft update requires a draft revision')
            }

            const parsed = validateEQROContractDraftRevisionInput(
                formData,
                stateCode,
                store
            )

            if (parsed instanceof Error) return parsed

            return parseAndUpdateEqroFields(
                contract.draftRevision.formData,
                parsed
            )
        }
        case 'ILOS':
            // ILOS has no conditional fields, so the parsed form data is written as is.
            return validateILOSContractDraftRevisionInput(
                formData,
                stateCode,
                store
            )
        case 'ENROLLMENT_BROKER':
            if (!contract.draftRevision) {
                return new Error('EQRO draft update requires a draft revision')
            }

            const parsed = validateEBContractDraftRevisionInput(formData)

            if (parsed instanceof Error) return parsed

            return parseAndUpdateEbFields(
                contract.draftRevision.formData,
                parsed
            )
        default: {
            // Health plan draft schema.
            const parsed = validateContractDraftRevisionInput(
                formData,
                stateCode,
                store,
                featureFlags
            )
            if (parsed instanceof Error) return parsed
            return parseAndUpdateChipOnlyFields(parsed, featureFlags)
        }
    }
}

// Validate state contacts for completeness
const stateContactValidation = (
    stateContacts: ContractFormDataType['stateContacts']
) => {
    const result = z
        .array(submittableStateContactSchema)
        .safeParse(stateContacts)

    if (result.success) {
        return []
    }

    return result.error.issues.map((issue) => ({
        ...issue,
        path: ['draftRevision', 'formData', 'stateContacts', ...issue.path],
    }))
}

// Validate actuary contacts for completeness
const rateActuaryContactValidation = (
    draftRates: NonNullable<ContractType['draftRates']>
) =>
    draftRates.flatMap((rate, rateIndex) => {
        const rateFormData = rate.draftRevision?.formData
        if (!rateFormData) {
            return [
                {
                    code: 'custom' as const,
                    message: `Rate ${rate.id} draft revision form data is required`,
                    path: [
                        'draftRates',
                        rateIndex,
                        'draftRevision',
                        'formData',
                    ],
                },
            ]
        }

        return (
            ['certifyingActuaryContacts', 'addtlActuaryContacts'] as const
        ).flatMap((contactField) => {
            const result = z
                .array(submittableActuaryContactSchema)
                .safeParse(rateFormData[contactField])

            if (result.success) {
                return []
            }

            return result.error.issues.map((issue) => ({
                ...issue,
                message: `Rate ${rate.id}: ${issue.message}`,
                path: [
                    'draftRates',
                    rateIndex,
                    'draftRevision',
                    'formData',
                    contactField,
                    ...issue.path,
                ],
            }))
        })
    })

const refineForFeatureFlags = (featureFlags?: FeatureFlagSettings) => {
    if (featureFlags) {
        return submittableContractSchema.superRefine((contract, ctx) => {
            const contractFormData = contract.draftRevision.formData
            // Validate state and actuary contacts
            if (featureFlags['contact-data-model-update']) {
                stateContactValidation(contractFormData.stateContacts).forEach(
                    (issue) => ctx.addIssue(issue)
                )
                if (contractFormData.submissionType === 'CONTRACT_AND_RATES') {
                    rateActuaryContactValidation(contract.draftRates).forEach(
                        (issue) => ctx.addIssue(issue)
                    )
                }
            }
            if (featureFlags['438-attestation']) {
                // since we have different validations based on a feature flag, we add them as a refinement here.
                // once 438 attestation ships this refinement should be moved to the submittableContractSchema
                // and statutoryRegulatoryAttestation should be made non-optional.

                if (
                    contractFormData.statutoryRegulatoryAttestation ===
                    undefined
                ) {
                    ctx.addIssue({
                        code: 'custom',
                        message:
                            'statutoryRegulatoryAttestationDescription is required when 438-attestation feature flag is on',
                    })
                }

                if (
                    (contractFormData.statutoryRegulatoryAttestation ===
                        false &&
                        !contractFormData.statutoryRegulatoryAttestationDescription) ||
                    (contractFormData.statutoryRegulatoryAttestationDescription &&
                        contractFormData
                            .statutoryRegulatoryAttestationDescription
                            .length === 0)
                ) {
                    ctx.addIssue({
                        code: 'custom',
                        message:
                            'statutoryRegulatoryAttestationDescription is Required if statutoryRegulatoryAttestation is false',
                    })
                }
            }
            if (featureFlags['dsnp']) {
                const hideDsnpForChipOnly =
                    featureFlags['chip-submission-automation'] &&
                    contractFormData.populationCovered === 'CHIP'
                // when the dnsp flag is on, the dsnpContract field becomes
                // required IF the submission's federal authorities include
                // ANY of the following: 'STATE_PLAN','WAIVER_1915B', 'WAIVER_1115', 'VOLUNTARY'
                const dsnpIsRequired = contractFormData.federalAuthorities.some(
                    (authority) => dsnpTriggers.includes(authority)
                )

                const dsnpNotAnswered =
                    contractFormData.dsnpContract === null ||
                    contractFormData.dsnpContract === undefined
                if (dsnpIsRequired && dsnpNotAnswered && !hideDsnpForChipOnly) {
                    ctx.addIssue({
                        code: 'custom',
                        message: `dsnpContract is required when any of the following Federal Authorities are present: ${dsnpTriggers.toString()}`,
                    })
                }
                // if the contract is associated with a DSNP then
                // associated rate Medicaid populations must be selected
                contract.draftRates.forEach((rate) => {
                    const rateFormData = rate.draftRevision?.formData
                    const noRateMedicaidPopulations =
                        !rateFormData?.rateMedicaidPopulations ||
                        rateFormData?.rateMedicaidPopulations?.length === 0
                    const isDSNPContract = contractFormData.dsnpContract

                    if (isDSNPContract && noRateMedicaidPopulations) {
                        ctx.addIssue({
                            code: 'custom',
                            message: `rateMedicaidPopulations is required when dsnpContract is true`,
                        })
                    }
                })
            }
            if (featureFlags['procurement-attestation']) {
                // once procurement attestation ships this refinement should graduate into
                // a health plan specific submittable schema, alongside the other shipped
                // health plan only refinements above.
                if (
                    contract.contractSubmissionType === 'HEALTH_PLAN' &&
                    contractFormData.contractType === 'BASE' &&
                    contractFormData.procurementAttestation !== true
                ) {
                    ctx.addIssue({
                        code: 'custom',
                        message:
                            'procurementAttestation is required for health plan base contracts when procurement-attestation feature flag is on',
                    })
                }
            }
        })
    } else {
        return submittableContractSchema
    }
}

const parseContract = (
    contract: ContractType,
    stateCode: string,
    store: Store,
    featureFlags?: FeatureFlagSettings
): ContractType | z.ZodError => {
    const contractParser = refineForFeatureFlags(featureFlags)

    // since validating programs requires looking in the DB, and once we move programs into the db that
    // validation will be performed there instead. I'm just adding this check as a refinement instead of trying
    // to make it part of the core zod parsing.
    const contractWithProgramsParser = contractParser.superRefine(
        (contract, ctx) => {
            // collect all contract and rate program IDs for validation
            const allProgramIDs = new Set<string>(
                contract.draftRevision.formData.programIDs
            )
            for (const rate of contract.draftRates) {
                if (rate.parentContractID !== contract.id) {
                    continue
                }
                rate.draftRevision.formData.rateProgramIDs.forEach((id) =>
                    allProgramIDs.add(id)
                )
            }

            // find programs full data using collected ids
            const findResult = store.findPrograms(stateCode, [...allProgramIDs])
            if (findResult instanceof Error) {
                ctx.addIssue({
                    code: 'custom',
                    message: findResult.message,
                })
                return
            }

            // filter out any deprecated programs
            const deprecatedMatches = findResult.filter(
                (program) => program.isDeprecated
            )

            // add parsing error message for deprecated programs
            if (deprecatedMatches.length > 0) {
                const names = deprecatedMatches
                    .map((p) => `${p.name} (${p.id})`)
                    .join(', ')
                ctx.addIssue({
                    code: 'custom',
                    message: `Submission contains deprecated program(s): ${names}`,
                })
            }
        }
    )

    const parsedData = contractWithProgramsParser.safeParse(contract)

    if (parsedData.error) {
        return parsedData.error
    }

    return parsedData.data
}

const parseEQROContract = (
    contract: ContractType,
    stateCode: string,
    store: Store,
    featureFlags?: FeatureFlagSettings
): ContractType | z.ZodError => {
    const eqroContractParser = submittableEQROContractSchema.superRefine(
        (contract, ctx) => {
            if (featureFlags?.['contact-data-model-update']) {
                stateContactValidation(
                    contract.draftRevision.formData.stateContacts
                ).forEach((issue) => ctx.addIssue(issue))
            }

            //Validating programs
            const contractProgramsIDs = new Set(
                contract.draftRevision.formData.programIDs
            )

            const findResult = store.findPrograms(stateCode, [
                ...contractProgramsIDs,
            ])
            if (findResult instanceof Error) {
                ctx.addIssue({
                    code: 'custom',
                    message: findResult.message,
                })
            } else {
                // Reject EQRO submission if any selected program has been deprecated in statePrograms.json
                const deprecatedMatches = findResult.filter(
                    (program) => program.isDeprecated
                )
                if (deprecatedMatches.length > 0) {
                    const names = deprecatedMatches
                        .map((p) => `${p.name} (${p.id})`)
                        .join(', ')
                    ctx.addIssue({
                        code: 'custom',
                        message: `Submission contains deprecated program(s): ${names}`,
                    })
                }
            }

            const hasRates = contract.draftRates && contract.draftRates.length
            if (hasRates) {
                ctx.addIssue({
                    code: 'custom',
                    message: 'EQRO submission cannot contain rates',
                })
            }

            //Validating EQRO fields
            const validationError = eqroValidationAndReviewDetermination(
                contract.id,
                contract.draftRevision.formData
            )

            if (validationError instanceof Error) {
                ctx.addIssue({
                    code: 'custom',
                    message: validationError.message,
                })
            }
        }
    )

    const parsedData = eqroContractParser.safeParse(contract)

    if (parsedData.error) {
        return parsedData.error
    }

    return parsedData.data
}

const parseEnrollmentBrokerContract = (
    contract: ContractType,
    stateCode: string,
    store: Store,
    featureFlags?: FeatureFlagSettings
): ContractType | z.ZodError => {
    const ebContractParser = submittableEBContractSchema.superRefine(
        (contract, ctx) => {
            const formData = contract.draftRevision.formData

            if (featureFlags?.['contact-data-model-update']) {
                stateContactValidation(formData.stateContacts).forEach(
                    (issue) => ctx.addIssue(issue)
                )
            }

            if (contract.draftRates && contract.draftRates.length) {
                ctx.addIssue({
                    code: 'custom',
                    message:
                        'Enrollment Broker submission cannot contain rates',
                })
            }

            if (
                formData.contractType === 'AMENDMENT' &&
                !formData.ebAmendmentNumber?.trim()
            ) {
                ctx.addIssue({
                    code: 'custom',
                    message:
                        'ebAmendmentNumber is required for Enrollment Broker amendments',
                    path: ['draftRevision', 'formData', 'ebAmendmentNumber'],
                })
            }

            if (formData.ebNewContractor && formData.contractType !== 'BASE') {
                ctx.addIssue({
                    code: 'custom',
                    message:
                        'contractType must be BASE when ebNewContractor is true',
                    path: ['draftRevision', 'formData', 'contractType'],
                })
            }
        }
    )

    const { data, error } = ebContractParser.safeParse(contract)
    return error ?? data
}

// parseILOSContract validates an ILOS submission as submittable. ILOS rates are only
// ever linked (existing submitted rates) or external, never child rates of the submission.
const parseILOSContract = (
    contract: ContractType,
    stateCode: string,
    store: Store,
    featureFlags?: FeatureFlagSettings
): ILOSContractType | z.ZodError => {
    const ilosContractParser = submittableILOSContractSchema.superRefine(
        (contract, ctx) => {
            const formData = contract.draftRevision.formData

            if (featureFlags?.['contact-data-model-update']) {
                stateContactValidation(formData.stateContacts).forEach(
                    (issue) => ctx.addIssue(issue)
                )
            }

            //Validating programs
            const contractProgramsIDs = new Set(formData.programIDs)

            const findResult = store.findPrograms(stateCode, [
                ...contractProgramsIDs,
            ])
            if (findResult instanceof Error) {
                ctx.addIssue({
                    code: 'custom',
                    message: findResult.message,
                })
            } else {
                // Reject ILOS submission if any selected program has been deprecated in statePrograms.json
                const deprecatedMatches = findResult.filter(
                    (program) => program.isDeprecated
                )
                if (deprecatedMatches.length > 0) {
                    const names = deprecatedMatches
                        .map((p) => `${p.name} (${p.id})`)
                        .join(', ')
                    ctx.addIssue({
                        code: 'custom',
                        message: `Submission contains deprecated program(s): ${names}`,
                    })
                }
            }

            //Validating rates
            const childRates = contract.draftRates.filter(
                (rate) => rate.parentContractID === contract.id
            )
            if (childRates.length > 0) {
                ctx.addIssue({
                    code: 'custom',
                    message:
                        'ILOS submission can only link existing rates, it cannot contain its own rates',
                })
            }

            contract.draftRates
                .filter((rate) => rate.consolidatedStatus === 'WITHDRAWN')
                .forEach((rate) => {
                    ctx.addIssue({
                        code: 'custom',
                        message: `ILOS submission cannot link a withdrawn rate. Rate id: ${rate.id}`,
                    })
                })

            // Every ILOS submission needs at least one associated rate, linked or external.
            const hasAssociatedRate =
                contract.draftRates.length > 0 ||
                formData.ilosExternalRates.length > 0
            if (!hasAssociatedRate) {
                ctx.addIssue({
                    code: 'custom',
                    message:
                        'ILOS submission must have at least one linked or external rate',
                })
            }
        }
    )

    const parsedData = ilosContractParser.safeParse(contract)

    if (parsedData.error) {
        return parsedData.error
    }

    return parsedData.data
}

export {
    parseContractDraftRevisionInput,
    validateContractDraftRevisionInput,
    parseContract,
    parseEQROContract,
    parseEnrollmentBrokerContract,
    parseILOSContract,
    parseAndUpdateEqroFields,
    parseAndUpdateEbFields,
    parseAndUpdateChipOnlyFields,
    validateEQROContractDraftRevisionInput,
    validateEBContractDraftRevisionInput,
    validateILOSContractDraftRevisionInput,
}
