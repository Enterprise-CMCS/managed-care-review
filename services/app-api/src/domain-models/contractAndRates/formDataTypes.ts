import { z } from 'zod'
import { ebContractorSchema } from '../EBContractorType'
import { statusSchema } from './statusType'

const populationCoveredSchema = z.union([
    z.literal('MEDICAID'),
    z.literal('CHIP'),
    z.literal('MEDICAID_AND_CHIP'),
])

const contractTypeSchema = z.union([z.literal('BASE'), z.literal('AMENDMENT')])

const contractExecutionStatusSchema = z.union([
    z.literal('EXECUTED'),
    z.literal('UNEXECUTED'),
])

const actuarialFirmTypeSchema = z.union([
    z.literal('MERCER'),
    z.literal('MILLIMAN'),
    z.literal('OPTUMAS'),
    z.literal('GUIDEHOUSE'),
    z.literal('DELOITTE'),
    z.literal('STATE_IN_HOUSE'),
    z.literal('OTHER'),
])

const actuaryCommunicationTypeSchema = z.union([
    z.literal('OACT_TO_ACTUARY'),
    z.literal('OACT_TO_STATE'),
])

const federalAuthoritySchema = z.union([
    z.literal('STATE_PLAN'),
    z.literal('WAIVER_1915B'),
    z.literal('WAIVER_1115'),
    z.literal('VOLUNTARY'),
    z.literal('BENCHMARK'),
    z.literal('TITLE_XXI'),
])

const rateTypeSchema = z.union([z.literal('NEW'), z.literal('AMENDMENT')])

const rateMedicaidPopulationsSchema = z.union([
    z.literal('MEDICARE_MEDICAID_WITH_DSNP'),
    z.literal('MEDICAID_ONLY'),
    z.literal('MEDICARE_MEDICAID_WITHOUT_DSNP'),
])

const rateCapitationTypeSchema = z.union([
    z.literal('RATE_CELL'),
    z.literal('RATE_RANGE'),
])

const submissionTypeSchema = z.union([
    z.literal('CONTRACT_ONLY'),
    z.literal('CONTRACT_AND_RATES'),
])

const documentSchema = z.object({
    id: z.string().optional(),
    name: z.string(),
    s3URL: z.string(), // deprecated
    sha256: z.string(),
    dateAdded: z.date().optional(), //  date added to the first submission to CMS
    downloadURL: z.string().optional(),
    s3BucketName: z.string().optional(),
    s3Key: z.string().optional(),
})

// ILOS report documents. ILOSDocument stores s3BucketName and s3Key as required columns,
// so they are required here too; the resolvers fill them from s3URL before validation.
const ilosDocumentSchema = documentSchema.extend({
    s3BucketName: z.string(),
    s3Key: z.string(),
})

// A rate outside MC-Review on an ILOS submission. Lives on the ILOS submission revision,
const ilosExternalRateSchema = z.object({
    id: z.uuid(),
    rateControlName: z.string().optional(), // states may not know it at submission time
    rateDateStart: z.date().optional(),
    rateDateEnd: z.date().optional(),
    // Shares one sequence with the linked rates' ratePosition
    position: z.number().min(1),
})

const managedCareEntitiesSchema = z.union([
    z.literal('MCO'),
    z.literal('PIHP'),
    z.literal('PAHP'),
    z.literal('PCCM'),
])

const packagesWithSharedRateCerts = z.object({
    packageName: z.string(),
    packageId: z.string(),
    packageStatus: statusSchema.optional(),
})

const stateContactSchema = z.object({
    // Deprecated full name field. Retained for backward compatibility and
    // historical data; constructed from givenName/familyName (no suffix) with
    // fallback to the stored value. See constructContactName.
    name: z.string().optional(),
    givenName: z.string().optional(),
    familyName: z.string().optional(),
    suffix: z.string().optional(),
    titleRole: z.string().optional(),
    email: z.email().optional().or(z.literal('')),
})

const submittableStateContactSchema = stateContactSchema.extend({
    givenName: z.string().min(1),
    familyName: z.string().min(1),
    titleRole: z.string().min(1),
    email: z.email(),
})

const actuaryContactSchema = z.object({
    id: z.string().optional(),
    // Deprecated full name field. See stateContactSchema.name above.
    name: z.string().optional(),
    givenName: z.string().optional(),
    familyName: z.string().optional(),
    suffix: z.string().optional(),
    titleRole: z.string().optional(),
    email: z.email().optional().or(z.literal('')),
    actuarialFirm: actuarialFirmTypeSchema.optional(),
    actuarialFirmOther: z.string().optional(),
})

const submittableActuaryContactSchema = actuaryContactSchema
    .extend({
        givenName: z.string().min(1),
        familyName: z.string().min(1),
        titleRole: z.string().min(1),
        email: z.email(),
    })
    .superRefine((contact, ctx) => {
        if (contact.actuarialFirm === undefined) {
            ctx.addIssue({
                code: 'custom',
                message: 'Actuary contact must have an actuarialFirm',
                path: ['actuarialFirm'],
            })
        }

        if (
            contact.actuarialFirm === 'OTHER' &&
            !contact.actuarialFirmOther?.trim()
        ) {
            ctx.addIssue({
                code: 'custom',
                message:
                    'Actuary contact must have actuarialFirmOther when actuarialFirm is OTHER',
                path: ['actuarialFirmOther'],
            })
        }
    })

function preprocessNulls<T extends z.ZodType>(schema: T) {
    return z.preprocess((val) => val ?? undefined, schema)
}

// genericContractFormDataSchema has all the types for all fields in ContractFormData
// they will be modified to create the draft and the submitted types.
const genericContractFormDataSchema = z.object({
    programIDs: z.array(z.string()),
    submissionType: submissionTypeSchema,
    submissionDescription: z.string(),
    contractType: contractTypeSchema,

    populationCovered: populationCoveredSchema,
    riskBasedContract: z.boolean(),
    dsnpContract: z.boolean().optional(),
    stateContacts: z.array(stateContactSchema),
    supportingDocuments: z.array(documentSchema),
    contractExecutionStatus: contractExecutionStatusSchema,
    contractDocuments: z.array(documentSchema),
    contractDateStart: z.date(),
    contractDateEnd: z.date(),
    managedCareEntities: z.array(managedCareEntitiesSchema),
    federalAuthorities: z.array(federalAuthoritySchema),
    inLieuServicesAndSettings: z.boolean().optional(),
    modifiedBenefitsProvided: z.boolean().optional(),
    modifiedGeoAreaServed: z.boolean().optional(),
    modifiedMedicaidBeneficiaries: z.boolean().optional(),
    modifiedRiskSharingStrategy: z.boolean().optional(),
    modifiedIncentiveArrangements: z.boolean().optional(),
    modifiedWitholdAgreements: z.boolean().optional(),
    modifiedStateDirectedPayments: z.boolean().optional(),
    modifiedPassThroughPayments: z.boolean().optional(),
    modifiedPaymentsForMentalDiseaseInstitutions: z.boolean().optional(),
    modifiedMedicalLossRatioStandards: z.boolean().optional(),
    modifiedOtherFinancialPaymentIncentive: z.boolean().optional(),
    modifiedEnrollmentProcess: z.boolean().optional(),
    modifiedGrevienceAndAppeal: z.boolean().optional(),
    modifiedNetworkAdequacyStandards: z.boolean().optional(),
    modifiedLengthOfContract: z.boolean().optional(),
    modifiedNonRiskPaymentArrangements: z.boolean().optional(),
    statutoryRegulatoryAttestation: preprocessNulls(z.boolean().optional()),
    statutoryRegulatoryAttestationDescription: preprocessNulls(
        z.string().optional()
    ),
    procurementAttestation: preprocessNulls(z.boolean().optional()),

    //EQRO submission field only
    eqroNewContractor: preprocessNulls(z.boolean().optional()),
    eqroProvisionMcoNewOptionalActivity: preprocessNulls(
        z.boolean().optional()
    ),
    eqroProvisionNewMcoEqrRelatedActivities: preprocessNulls(
        z.boolean().optional()
    ),
    eqroProvisionChipEqrRelatedActivities: preprocessNulls(
        z.boolean().optional()
    ),
    eqroProvisionMcoEqrOrRelatedActivities: preprocessNulls(
        z.boolean().optional()
    ),

    // Enrollment Broker submission fields only
    ebNewContractor: preprocessNulls(z.boolean().optional()),
    ebBaseContractInMCReview: preprocessNulls(z.boolean().optional()),
    ebPreviousAmendmentInMCReview: preprocessNulls(z.boolean().optional()),
    ebAmendmentNumber: preprocessNulls(z.string().optional()),
    ebStateContractIdentifier: preprocessNulls(z.string().optional()),
    ebContractor: preprocessNulls(ebContractorSchema.optional()),
    ebContractorID: preprocessNulls(z.string().optional()),
    ebLinkedBaseContractID: preprocessNulls(z.string().optional()),
    ebLinkedPreviousAmendmentID: preprocessNulls(z.string().optional()),

    // ILOS submission fields only. Optional here so health plan and EQRO form
    // data is unchanged (the keys are simply absent). ilosContractFormDataSchema
    // fills missing lists with [] on output so ILOS code always reads an array;
    // callers are never required to send [].
    ilosRateDateStart: preprocessNulls(z.date().optional()),
    ilosRateDateEnd: preprocessNulls(z.date().optional()),
    // ILOS lists default to [] for every submission type to match the non-null GQL list
    // types, the same way federalAuthorities is always an array.
    ilosDocuments: z.array(ilosDocumentSchema).default([]),
    ilosExternalRates: z.array(ilosExternalRateSchema).default([]),
})

// contractFormDataSchema is the normal contractFormData setup for Draft contracts. Most fields are optional and array fields can be empty.
const contractFormDataSchema = genericContractFormDataSchema.extend({
    contractDateStart: preprocessNulls(
        genericContractFormDataSchema.shape.contractDateStart.optional()
    ),
    contractDateEnd: preprocessNulls(
        genericContractFormDataSchema.shape.contractDateEnd.optional()
    ),
    populationCovered: preprocessNulls(
        genericContractFormDataSchema.shape.populationCovered.optional()
    ),
    riskBasedContract: preprocessNulls(
        genericContractFormDataSchema.shape.riskBasedContract.optional()
    ),
    dsnpContract: preprocessNulls(
        genericContractFormDataSchema.shape.dsnpContract.optional()
    ),
    contractExecutionStatus: preprocessNulls(
        genericContractFormDataSchema.shape.contractExecutionStatus.optional()
    ),

    inLieuServicesAndSettings: preprocessNulls(
        genericContractFormDataSchema.shape.inLieuServicesAndSettings.optional()
    ),
    modifiedBenefitsProvided: preprocessNulls(
        genericContractFormDataSchema.shape.modifiedBenefitsProvided.optional()
    ),
    modifiedGeoAreaServed: preprocessNulls(
        genericContractFormDataSchema.shape.modifiedGeoAreaServed.optional()
    ),
    modifiedMedicaidBeneficiaries: preprocessNulls(
        genericContractFormDataSchema.shape.modifiedMedicaidBeneficiaries.optional()
    ),
    modifiedRiskSharingStrategy: preprocessNulls(
        genericContractFormDataSchema.shape.modifiedRiskSharingStrategy.optional()
    ),
    modifiedIncentiveArrangements: preprocessNulls(
        genericContractFormDataSchema.shape.modifiedIncentiveArrangements.optional()
    ),
    modifiedWitholdAgreements: preprocessNulls(
        genericContractFormDataSchema.shape.modifiedWitholdAgreements.optional()
    ),
    modifiedStateDirectedPayments: preprocessNulls(
        genericContractFormDataSchema.shape.modifiedStateDirectedPayments.optional()
    ),
    modifiedPassThroughPayments: preprocessNulls(
        genericContractFormDataSchema.shape.modifiedPassThroughPayments.optional()
    ),
    modifiedPaymentsForMentalDiseaseInstitutions: preprocessNulls(
        genericContractFormDataSchema.shape.modifiedPaymentsForMentalDiseaseInstitutions.optional()
    ),
    modifiedMedicalLossRatioStandards: preprocessNulls(
        genericContractFormDataSchema.shape.modifiedMedicalLossRatioStandards.optional()
    ),
    modifiedOtherFinancialPaymentIncentive: preprocessNulls(
        genericContractFormDataSchema.shape.modifiedOtherFinancialPaymentIncentive.optional()
    ),
    modifiedEnrollmentProcess: preprocessNulls(
        genericContractFormDataSchema.shape.modifiedEnrollmentProcess.optional()
    ),
    modifiedGrevienceAndAppeal: preprocessNulls(
        genericContractFormDataSchema.shape.modifiedGrevienceAndAppeal.optional()
    ),
    modifiedNetworkAdequacyStandards: preprocessNulls(
        genericContractFormDataSchema.shape.modifiedNetworkAdequacyStandards.optional()
    ),
    modifiedLengthOfContract: preprocessNulls(
        genericContractFormDataSchema.shape.modifiedLengthOfContract.optional()
    ),
    modifiedNonRiskPaymentArrangements: preprocessNulls(
        genericContractFormDataSchema.shape.modifiedNonRiskPaymentArrangements.optional()
    ),
    federalAuthorities:
        genericContractFormDataSchema.shape.federalAuthorities.default([]),
    // statutoryRegulatoryAttestation: genericContractFormDataSchema.shape.statutoryRegulatoryAttestation.optional(),
})

const eqroContractFormDataSchema = genericContractFormDataSchema.extend({
    contractDateStart: preprocessNulls(
        genericContractFormDataSchema.shape.contractDateStart.optional()
    ),
    contractDateEnd: preprocessNulls(
        genericContractFormDataSchema.shape.contractDateEnd.optional()
    ),
    contractExecutionStatus: preprocessNulls(
        genericContractFormDataSchema.shape.contractExecutionStatus.optional()
    ),
    // Fields not applicable to EQRO submissions should be undefined.
    riskBasedContract: preprocessNulls(z.undefined().optional()),
    dsnpContract: preprocessNulls(z.undefined().optional()),
    inLieuServicesAndSettings: preprocessNulls(z.undefined().optional()),
    modifiedBenefitsProvided: preprocessNulls(z.undefined().optional()),
    modifiedGeoAreaServed: preprocessNulls(z.undefined().optional()),
    modifiedMedicaidBeneficiaries: preprocessNulls(z.undefined().optional()),
    modifiedRiskSharingStrategy: preprocessNulls(z.undefined().optional()),
    modifiedIncentiveArrangements: preprocessNulls(z.undefined().optional()),
    modifiedWitholdAgreements: preprocessNulls(z.undefined().optional()),
    modifiedStateDirectedPayments: preprocessNulls(z.undefined().optional()),
    modifiedPassThroughPayments: preprocessNulls(z.undefined().optional()),
    modifiedPaymentsForMentalDiseaseInstitutions: preprocessNulls(
        z.undefined().optional()
    ),
    modifiedMedicalLossRatioStandards: preprocessNulls(
        z.undefined().optional()
    ),
    modifiedOtherFinancialPaymentIncentive: preprocessNulls(
        z.undefined().optional()
    ),
    modifiedEnrollmentProcess: preprocessNulls(z.undefined().optional()),
    modifiedGrevienceAndAppeal: preprocessNulls(z.undefined().optional()),
    modifiedNetworkAdequacyStandards: preprocessNulls(z.undefined().optional()),
    modifiedLengthOfContract: preprocessNulls(z.undefined().optional()),
    modifiedNonRiskPaymentArrangements: preprocessNulls(
        z.undefined().optional()
    ),
    statutoryRegulatoryAttestation: preprocessNulls(z.undefined().optional()),
    statutoryRegulatoryAttestationDescription: preprocessNulls(
        z.undefined().optional()
    ),
    procurementAttestation: preprocessNulls(z.undefined().optional()),
    // should always be an empty array to match GQL types
    federalAuthorities:
        genericContractFormDataSchema.shape.federalAuthorities.default([]),
    // ILOS fields are not applicable to EQRO submissions. The lists stay [] to match the
    // non-null GQL list types and reject any entries.
    ilosRateDateStart: preprocessNulls(z.undefined().optional()),
    ilosRateDateEnd: preprocessNulls(z.undefined().optional()),
    ilosDocuments: z.array(ilosDocumentSchema).max(0).default([]),
    ilosExternalRates: z.array(ilosExternalRateSchema).max(0).default([]),
})

// Enrollment Broker draft form data. Built on the generic schema rather than the
// EQRO one so the two submission types can change independently.
const ebContractFormDataSchema = genericContractFormDataSchema.extend({
    contractDateStart: preprocessNulls(
        genericContractFormDataSchema.shape.contractDateStart.optional()
    ),
    contractDateEnd: preprocessNulls(
        genericContractFormDataSchema.shape.contractDateEnd.optional()
    ),
    contractExecutionStatus: preprocessNulls(
        genericContractFormDataSchema.shape.contractExecutionStatus.optional()
    ),
    // Fields not applicable to Enrollment Broker submissions should be undefined.
    populationCovered: preprocessNulls(z.undefined().optional()),
    riskBasedContract: preprocessNulls(z.undefined().optional()),
    dsnpContract: preprocessNulls(z.undefined().optional()),
    inLieuServicesAndSettings: preprocessNulls(z.undefined().optional()),
    modifiedBenefitsProvided: preprocessNulls(z.undefined().optional()),
    modifiedGeoAreaServed: preprocessNulls(z.undefined().optional()),
    modifiedMedicaidBeneficiaries: preprocessNulls(z.undefined().optional()),
    modifiedRiskSharingStrategy: preprocessNulls(z.undefined().optional()),
    modifiedIncentiveArrangements: preprocessNulls(z.undefined().optional()),
    modifiedWitholdAgreements: preprocessNulls(z.undefined().optional()),
    modifiedStateDirectedPayments: preprocessNulls(z.undefined().optional()),
    modifiedPassThroughPayments: preprocessNulls(z.undefined().optional()),
    modifiedPaymentsForMentalDiseaseInstitutions: preprocessNulls(
        z.undefined().optional()
    ),
    modifiedMedicalLossRatioStandards: preprocessNulls(
        z.undefined().optional()
    ),
    modifiedOtherFinancialPaymentIncentive: preprocessNulls(
        z.undefined().optional()
    ),
    modifiedEnrollmentProcess: preprocessNulls(z.undefined().optional()),
    modifiedGrevienceAndAppeal: preprocessNulls(z.undefined().optional()),
    modifiedNetworkAdequacyStandards: preprocessNulls(z.undefined().optional()),
    modifiedLengthOfContract: preprocessNulls(z.undefined().optional()),
    modifiedNonRiskPaymentArrangements: preprocessNulls(
        z.undefined().optional()
    ),
    statutoryRegulatoryAttestation: preprocessNulls(z.undefined().optional()),
    statutoryRegulatoryAttestationDescription: preprocessNulls(
        z.undefined().optional()
    ),
    procurementAttestation: preprocessNulls(z.undefined().optional()),
    // should always be an empty array to match GQL types
    federalAuthorities:
        genericContractFormDataSchema.shape.federalAuthorities.default([]),
    // arrays stay arrays to match GQL types, but must be empty
    programIDs: genericContractFormDataSchema.shape.programIDs
        .max(0)
        .default([]),
    managedCareEntities: genericContractFormDataSchema.shape.managedCareEntities
        .max(0)
        .default([]),
    // ILOS fields are not applicable to EQRO submissions. The lists stay [] to match the
    // non-null GQL list types and reject any entries.
    ilosRateDateStart: preprocessNulls(z.undefined().optional()),
    ilosRateDateEnd: preprocessNulls(z.undefined().optional()),
    ilosDocuments: z.array(ilosDocumentSchema).max(0).default([]),
    ilosExternalRates: z.array(ilosExternalRateSchema).max(0).default([]),
})

// ilosContractFormDataSchema is the draft form data for an ILOS submission. ILOS submissions
// reuse the contract tables but are not contracts: they keep programs, description, state
// contacts, and the prefilled submissionType and contractType, add the ILOS fields, and blank
// every health plan and EQRO field, the way eqroContractFormDataSchema blanks health plan fields.
const ilosContractFormDataSchema = genericContractFormDataSchema.extend({
    // Prefilled by the client on create and never user-editable. Pinned here so a
    // client cannot send another value on create or update. submissionType stays
    // CONTRACT_AND_RATES so the existing rate link and withdraw paths that skip
    // CONTRACT_ONLY submissions treat ILOS like a health plan.
    submissionType: z.literal('CONTRACT_AND_RATES'),
    contractType: z.literal('BASE'),
    // Fields not applicable to ILOS submissions should be undefined.
    populationCovered: preprocessNulls(z.undefined().optional()),
    riskBasedContract: preprocessNulls(z.undefined().optional()),
    dsnpContract: preprocessNulls(z.undefined().optional()),
    contractExecutionStatus: preprocessNulls(z.undefined().optional()),
    contractDateStart: preprocessNulls(z.undefined().optional()),
    contractDateEnd: preprocessNulls(z.undefined().optional()),
    inLieuServicesAndSettings: preprocessNulls(z.undefined().optional()),
    modifiedBenefitsProvided: preprocessNulls(z.undefined().optional()),
    modifiedGeoAreaServed: preprocessNulls(z.undefined().optional()),
    modifiedMedicaidBeneficiaries: preprocessNulls(z.undefined().optional()),
    modifiedRiskSharingStrategy: preprocessNulls(z.undefined().optional()),
    modifiedIncentiveArrangements: preprocessNulls(z.undefined().optional()),
    modifiedWitholdAgreements: preprocessNulls(z.undefined().optional()),
    modifiedStateDirectedPayments: preprocessNulls(z.undefined().optional()),
    modifiedPassThroughPayments: preprocessNulls(z.undefined().optional()),
    modifiedPaymentsForMentalDiseaseInstitutions: preprocessNulls(
        z.undefined().optional()
    ),
    modifiedMedicalLossRatioStandards: preprocessNulls(
        z.undefined().optional()
    ),
    modifiedOtherFinancialPaymentIncentive: preprocessNulls(
        z.undefined().optional()
    ),
    modifiedEnrollmentProcess: preprocessNulls(z.undefined().optional()),
    modifiedGrevienceAndAppeal: preprocessNulls(z.undefined().optional()),
    modifiedNetworkAdequacyStandards: preprocessNulls(z.undefined().optional()),
    modifiedLengthOfContract: preprocessNulls(z.undefined().optional()),
    modifiedNonRiskPaymentArrangements: preprocessNulls(
        z.undefined().optional()
    ),
    statutoryRegulatoryAttestation: preprocessNulls(z.undefined().optional()),
    statutoryRegulatoryAttestationDescription: preprocessNulls(
        z.undefined().optional()
    ),
    procurementAttestation: preprocessNulls(z.undefined().optional()),
    eqroNewContractor: preprocessNulls(z.undefined().optional()),
    eqroProvisionMcoNewOptionalActivity: preprocessNulls(
        z.undefined().optional()
    ),
    eqroProvisionNewMcoEqrRelatedActivities: preprocessNulls(
        z.undefined().optional()
    ),
    eqroProvisionChipEqrRelatedActivities: preprocessNulls(
        z.undefined().optional()
    ),
    eqroProvisionMcoEqrOrRelatedActivities: preprocessNulls(
        z.undefined().optional()
    ),
    // Health plan only lists must be empty. They default to [] to match GQL types
    // and reject any entries so health plan data cannot ride along on an ILOS submission.
    contractDocuments: genericContractFormDataSchema.shape.contractDocuments
        .max(0)
        .default([]),
    supportingDocuments: genericContractFormDataSchema.shape.supportingDocuments
        .max(0)
        .default([]),
    managedCareEntities: genericContractFormDataSchema.shape.managedCareEntities
        .max(0)
        .default([]),
    federalAuthorities: genericContractFormDataSchema.shape.federalAuthorities
        .max(0)
        .default([]),
    // ILOS fields
    ilosDocuments: z.array(ilosDocumentSchema).default([]),
    ilosExternalRates: z.array(ilosExternalRateSchema).default([]),
})

// submittedFormDataSchema is the schema used during submission validation. Most fields are required and most arrays are nonempty.
// refinements check for validations across the whole formData
const submittableContractFormDataSchema = genericContractFormDataSchema
    .extend({
        managedCareEntities:
            genericContractFormDataSchema.shape.managedCareEntities.nonempty(),
        stateContacts:
            genericContractFormDataSchema.shape.stateContacts.nonempty(),
        contractDocuments:
            genericContractFormDataSchema.shape.contractDocuments.nonempty(),
        federalAuthorities:
            genericContractFormDataSchema.shape.federalAuthorities.nonempty(),
    })
    .superRefine((formData, ctx) => {
        if (
            formData.populationCovered === 'CHIP' &&
            formData.submissionType === 'CONTRACT_AND_RATES'
        ) {
            ctx.addIssue({
                code: 'custom',
                message: 'cannot submit rates with CHIP only populationCovered',
            })
        }
    })

const submittableEQROContractFormDataSchema = eqroContractFormDataSchema.extend(
    {
        contractDateStart:
            genericContractFormDataSchema.shape.contractDateStart,
        contractDateEnd: genericContractFormDataSchema.shape.contractDateEnd,
        populationCovered:
            genericContractFormDataSchema.shape.populationCovered,
        managedCareEntities:
            genericContractFormDataSchema.shape.managedCareEntities.nonempty(),
        stateContacts:
            genericContractFormDataSchema.shape.stateContacts.nonempty(),
        contractDocuments:
            genericContractFormDataSchema.shape.contractDocuments.nonempty(),
        contractExecutionStatus:
            genericContractFormDataSchema.shape.contractExecutionStatus,
        submissionType: z.literal('CONTRACT_ONLY'),
    }
)

const submittableEBContractFormDataSchema = ebContractFormDataSchema.extend({
    contractDateStart: genericContractFormDataSchema.shape.contractDateStart,
    contractDateEnd: genericContractFormDataSchema.shape.contractDateEnd,
    stateContacts: genericContractFormDataSchema.shape.stateContacts.nonempty(),
    contractDocuments:
        genericContractFormDataSchema.shape.contractDocuments.nonempty(),
    contractExecutionStatus:
        genericContractFormDataSchema.shape.contractExecutionStatus,
    submissionType: z.literal('CONTRACT_ONLY'),
    ebNewContractor: z.boolean(),
    ebStateContractIdentifier: z.string().min(1),
    ebContractorID: z.string().min(1),
})

// submittableILOSContractFormDataSchema is the schema used during ILOS submission validation.
// The ILOS rating period is required. Every external rate present needs both dates, as
// submittableRateFormDataSchema requires them on a rate. parseILOSContract checks that the
// submission has at least one linked or external rate.
const submittableILOSContractFormDataSchema = ilosContractFormDataSchema.extend(
    {
        ilosRateDateStart: z.date(),
        ilosRateDateEnd: z.date(),
        stateContacts:
            genericContractFormDataSchema.shape.stateContacts.nonempty(),
        ilosDocuments: z.array(ilosDocumentSchema).nonempty(),
        ilosExternalRates: z.array(
            ilosExternalRateSchema.extend({
                rateDateStart: z.date(),
                rateDateEnd: z.date(),
            })
        ),
    }
)

const genericRateFormDataSchema = z.object({
    id: z.string().optional(), // 10.4.23 eng pairing - we discussed future reactor that would delete this from the rate revision form data schema all together.
    rateID: z.string().optional(), // 10.4.23 eng pairing - we discussed future refactor to move this up to rate revision schema.
    rateType: rateTypeSchema,
    rateCapitationType: rateCapitationTypeSchema,
    rateDocuments: z.array(documentSchema),
    supportingDocuments: z.array(documentSchema),
    rateDateStart: z.date(),
    rateDateEnd: z.date(),
    rateDateCertified: z.date(),
    rateMedicaidPopulations: z.array(rateMedicaidPopulationsSchema),
    amendmentEffectiveDateStart: preprocessNulls(z.date().optional()),
    amendmentEffectiveDateEnd: preprocessNulls(z.date().optional()),
    deprecatedRateProgramIDs: z.array(z.string()),
    rateProgramIDs: z.array(z.string()),
    rateCertificationName: z.string(),
    certifyingActuaryContacts: z.array(actuaryContactSchema),
    addtlActuaryContacts: z.array(actuaryContactSchema),
    actuaryCommunicationPreference: actuaryCommunicationTypeSchema,
    packagesWithSharedRateCerts: z.array(packagesWithSharedRateCerts),
})

const rateFormDataSchema = genericRateFormDataSchema.extend({
    // id: genericRateFormDataSchema.shape.id.optional(),
    // rateID: genericRateFormDataSchema.shape.rateID.optional(),
    rateType: preprocessNulls(
        genericRateFormDataSchema.shape.rateType.optional()
    ),
    rateCapitationType: preprocessNulls(
        genericRateFormDataSchema.shape.rateCapitationType.optional()
    ),
    rateDocuments: preprocessNulls(
        genericRateFormDataSchema.shape.rateDocuments.optional()
    ),
    supportingDocuments: preprocessNulls(
        genericRateFormDataSchema.shape.supportingDocuments.optional()
    ),
    rateDateStart: preprocessNulls(
        genericRateFormDataSchema.shape.rateDateStart.optional()
    ),
    rateDateEnd: preprocessNulls(
        genericRateFormDataSchema.shape.rateDateEnd.optional()
    ),
    rateDateCertified: preprocessNulls(
        genericRateFormDataSchema.shape.rateDateCertified.optional()
    ),
    deprecatedRateProgramIDs: preprocessNulls(
        genericRateFormDataSchema.shape.deprecatedRateProgramIDs.optional()
    ),
    rateProgramIDs: preprocessNulls(
        genericRateFormDataSchema.shape.rateProgramIDs.optional()
    ),
    rateMedicaidPopulations: preprocessNulls(
        genericRateFormDataSchema.shape.rateMedicaidPopulations.optional()
    ),
    rateCertificationName: preprocessNulls(
        genericRateFormDataSchema.shape.rateCertificationName.optional()
    ),
    certifyingActuaryContacts: preprocessNulls(
        genericRateFormDataSchema.shape.certifyingActuaryContacts.optional()
    ),
    addtlActuaryContacts: preprocessNulls(
        genericRateFormDataSchema.shape.addtlActuaryContacts.optional()
    ),
    actuaryCommunicationPreference: preprocessNulls(
        genericRateFormDataSchema.shape.actuaryCommunicationPreference.optional()
    ),
    packagesWithSharedRateCerts: preprocessNulls(
        genericRateFormDataSchema.shape.packagesWithSharedRateCerts.optional()
    ),
})

const strippedRateFormDataSchema = rateFormDataSchema.omit({
    rateDocuments: true,
    addtlActuaryContacts: true,
    certifyingActuaryContacts: true,
    actuaryCommunicationPreference: true,
    packagesWithSharedRateCerts: true,
    supportingDocuments: true,
})

const strippedContractFormDataSchema = contractFormDataSchema.pick({
    programIDs: true,
    populationCovered: true,
    submissionType: true,
    contractType: true,
    contractDateStart: true,
    contractDateEnd: true,
    managedCareEntities: true,
    ilosRateDateStart: true,
    ilosRateDateEnd: true,
})

const submittableRateFormDataSchema = genericRateFormDataSchema.extend({
    rateDocuments: genericRateFormDataSchema.shape.rateDocuments.nonempty(),
    rateProgramIDs: genericRateFormDataSchema.shape.rateProgramIDs.nonempty(),
    certifyingActuaryContacts:
        genericRateFormDataSchema.shape.certifyingActuaryContacts.nonempty(),
})

const draftContractFormDataBaseSchema = contractFormDataSchema
    .omit({
        ebContractor: true,
    })
    .extend({
        contractType: preprocessNulls(contractTypeSchema.optional()),
        submissionDescription: preprocessNulls(z.string().optional()),
        eqroNewContractor: z.boolean().optional().nullish(),
        eqroProvisionMcoNewOptionalActivity: z.boolean().optional().nullish(),
        eqroProvisionNewMcoEqrRelatedActivities: z
            .boolean()
            .optional()
            .nullish(),
        eqroProvisionChipEqrRelatedActivities: z.boolean().optional().nullish(),
        eqroProvisionMcoEqrOrRelatedActivities: z
            .boolean()
            .optional()
            .nullish(),

        ebNewContractor: z.boolean().optional().nullish(),
        ebBaseContractInMCReview: z.boolean().optional().nullish(),
        ebPreviousAmendmentInMCReview: z.boolean().optional().nullish(),
        ebAmendmentNumber: z.string().optional().nullish(),
        ebStateContractIdentifier: z.string().optional().nullish(),
        ebContractorID: z.string().optional().nullish(),
        // Not written by ordinary form saves; included so dependent-field clearing can null them.
        ebLinkedBaseContractID: z.string().optional().nullish(),
        ebLinkedPreviousAmendmentID: z.string().optional().nullish(),
    })

// The store write type for a draft update of any submission type. It is derived from the
// base so the per-type draft schemas (health plan below, eqroContractFormDataSchema,
// ilosContractFormDataSchema) can each narrow the fields the other types do not carry.
type UpdateDraftContractFormDataType = Partial<
    z.infer<typeof draftContractFormDataBaseSchema>
>

// Draft form data for health plan and enrollment broker submissions.
const updateDraftContractFormDataSchema =
    draftContractFormDataBaseSchema.extend({
        // ILOS fields are not applicable to health plan or enrollment broker
        // submissions. Pinned like the EQRO schema so a client cannot write them.
        ilosRateDateStart: preprocessNulls(z.undefined().optional()),
        ilosRateDateEnd: preprocessNulls(z.undefined().optional()),
        ilosDocuments: z.array(ilosDocumentSchema).max(0).default([]),
        ilosExternalRates: z.array(ilosExternalRateSchema).max(0).default([]),
    })

type DocumentType = z.infer<typeof documentSchema>
type ILOSDocumentType = z.infer<typeof ilosDocumentSchema>
type ILOSExternalRateType = z.infer<typeof ilosExternalRateSchema>
type ContractFormDataType = z.infer<typeof contractFormDataSchema>
type ILOSContractFormDataType = z.infer<typeof ilosContractFormDataSchema>
type RateFormDataType = z.infer<typeof rateFormDataSchema>
type StrippedRateFormDataType = z.infer<typeof strippedRateFormDataSchema>
type StrippedContractFormDataType = z.infer<
    typeof strippedContractFormDataSchema
>

type RateFormEditableType = Partial<RateFormDataType>
type StateContactType = z.infer<typeof stateContactSchema>
type ActuaryContactType = z.infer<typeof actuaryContactSchema>

export {
    submittableStateContactSchema,
    submittableActuaryContactSchema,
    submittableContractFormDataSchema,
    submittableEQROContractFormDataSchema,
    submittableEBContractFormDataSchema,
    submittableILOSContractFormDataSchema,
    submittableRateFormDataSchema,
    contractFormDataSchema,
    ilosContractFormDataSchema,
    ilosDocumentSchema,
    ilosExternalRateSchema,
    rateFormDataSchema,
    preprocessNulls,
    documentSchema,
    strippedRateFormDataSchema,
    strippedContractFormDataSchema,
    rateMedicaidPopulationsSchema,
    contractTypeSchema,
    populationCoveredSchema,
    eqroContractFormDataSchema,
    ebContractFormDataSchema,
    updateDraftContractFormDataSchema,
}

export type {
    ContractFormDataType,
    ILOSContractFormDataType,
    ILOSExternalRateType,
    RateFormDataType,
    DocumentType,
    ILOSDocumentType,
    RateFormEditableType,
    StateContactType,
    ActuaryContactType,
    StrippedRateFormDataType,
    StrippedContractFormDataType,
    UpdateDraftContractFormDataType,
}
