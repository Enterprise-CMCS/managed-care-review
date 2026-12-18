import type {
    ContractDraftRevisionFormDataInput,
    ContractFormData,
    GenericDocumentInput,
} from '../gen/gqlServer'
import { must } from './assertionHelpers'
import { findStatePrograms } from '../postgres'
import { defaultFloridaProgram } from './gqlHelpers'
import { mockEBContractFormData } from './contractDataMocks'

type MockContractFormData = Partial<
    ContractDraftRevisionFormDataInput &
        Pick<
            ContractFormData,
            'ebContractor' | 'ilosExternalRates' | '__typename'
        >
>

const defaultProgramID = (stateCode?: string) =>
    stateCode
        ? must(findStatePrograms(stateCode))[0].id
        : defaultFloridaProgram().id

const documentInput = ({
    name,
    s3URL,
    sha256,
    dateAdded,
}: GenericDocumentInput) => ({
    name,
    s3URL,
    sha256,
    dateAdded: dateAdded ?? undefined,
})

/**
 * Prepare a copy of the supplied form data for a contract draft update.
 * Remove read-only fields, format documents and contacts for GraphQL,
 * and supply a test contact when the caller omits the contact list.
 * Each submission mock adds its own defaults to complete the form.
 */
const prepareFormDataForContractDraftUpdate = (
    formData: MockContractFormData = {}
) => {
    const input = { ...formData }
    delete input.ebContractor
    delete input.ilosExternalRates
    delete input.__typename

    // Fetched documents and contacts also contain fields the mutation rejects.
    if (input.contractDocuments) {
        input.contractDocuments = input.contractDocuments.map(documentInput)
    }
    if (input.supportingDocuments) {
        input.supportingDocuments = input.supportingDocuments.map(documentInput)
    }
    if (input.ilosDocuments) {
        input.ilosDocuments = input.ilosDocuments.map(documentInput)
    }

    const stateContacts = input.stateContacts?.map((contact) => ({
        name: contact.name,
        givenName: contact.givenName ?? undefined,
        familyName: contact.familyName ?? undefined,
        suffix: contact.suffix ?? undefined,
        titleRole: contact.titleRole,
        email: contact.email,
    })) ?? [
        {
            givenName: 'state',
            familyName: 'contact',
            suffix: 'JR.',
            titleRole: 'thestatestofcontacts',
            email: 'statemcstate@examepl.com',
        },
    ]

    return { ...input, stateContacts }
}

/**
 * Provide default contract fields for Health Plan, EQRO, and Enrollment Broker
 * submissions. ILOS submissions use their own defaults as they are technically
 * not contracts.
 */
const mockContractFields = () => ({
    contractDateStart: '2025-06-01',
    contractDateEnd: '2026-06-01',
    contractExecutionStatus: 'EXECUTED' as const,
    submissionType: 'CONTRACT_ONLY' as const,
    contractDocuments: [
        {
            name: 'contractDocument1.pdf',
            s3URL: 's3://bucketname/key/contractDocument1.pdf',
            sha256: 'needs-to-be-there',
            dateAdded: new Date('01/02/2024'),
        },
    ],
    supportingDocuments: [
        {
            name: 'supportingDocument11.pdf',
            s3URL: 's3://bucketname/key/supportingDocument11.pdf',
            sha256: 'needs-to-be-there',
            dateAdded: new Date('01/02/2024'),
        },
    ],
})

const mockGqlContractDraftRevisionFormDataInput = (
    stateCode?: string,
    formData?: MockContractFormData
): ContractDraftRevisionFormDataInput => ({
    ...mockContractFields(),
    programIDs: [defaultProgramID(stateCode)],
    populationCovered: 'MEDICAID',
    riskBasedContract: true,
    submissionDescription: 'Updated submission',
    contractType: 'BASE',
    managedCareEntities: ['MCO'],
    federalAuthorities: ['BENCHMARK'],
    inLieuServicesAndSettings: true,
    modifiedBenefitsProvided: true,
    modifiedGeoAreaServed: true,
    modifiedMedicaidBeneficiaries: true,
    modifiedRiskSharingStrategy: true,
    modifiedIncentiveArrangements: true,
    modifiedWitholdAgreements: true,
    modifiedStateDirectedPayments: true,
    modifiedPassThroughPayments: false,
    modifiedPaymentsForMentalDiseaseInstitutions: false,
    modifiedMedicalLossRatioStandards: false,
    modifiedOtherFinancialPaymentIncentive: false,
    modifiedEnrollmentProcess: false,
    modifiedGrevienceAndAppeal: false,
    modifiedNetworkAdequacyStandards: true,
    modifiedLengthOfContract: true,
    modifiedNonRiskPaymentArrangements: true,
    statutoryRegulatoryAttestation: true,
    statutoryRegulatoryAttestationDescription:
        'Hi, I should be gone after update.',
    ...prepareFormDataForContractDraftUpdate(formData),
})

const mockGqlEQROContractDraftRevisionFormDataInput = (
    stateCode?: string,
    formData?: MockContractFormData
): ContractDraftRevisionFormDataInput => ({
    ...mockContractFields(),
    programIDs: [defaultProgramID(stateCode)],
    submissionDescription: 'A complete EQRO submission',
    contractType: 'BASE',
    managedCareEntities: ['MCO'],
    federalAuthorities: ['BENCHMARK'],
    populationCovered: 'MEDICAID_AND_CHIP',
    eqroNewContractor: true,
    eqroProvisionChipEqrRelatedActivities: true,
    eqroProvisionMcoEqrOrRelatedActivities: true,
    eqroProvisionNewMcoEqrRelatedActivities: true,
    eqroProvisionMcoNewOptionalActivity: true,
    ...prepareFormDataForContractDraftUpdate(formData),
})

const mockGqlEBContractDraftRevisionFormDataInput = (
    _stateCode?: string,
    formData?: MockContractFormData
): ContractDraftRevisionFormDataInput => ({
    ...mockContractFields(),
    programIDs: [],
    managedCareEntities: [],
    federalAuthorities: [],
    submissionDescription: 'A complete Enrollment Broker submission',
    contractType: 'AMENDMENT',
    ...mockEBContractFormData(),
    // The query returns a contractor object. The mutation accepts its ID.
    ...(formData?.ebContractor !== undefined && {
        ebContractorID: formData.ebContractor?.id ?? null,
    }),
    ...prepareFormDataForContractDraftUpdate(formData),
})

const mockGqlILOSContractDraftRevisionFormDataInput = (
    stateCode?: string,
    formData?: MockContractFormData
): ContractDraftRevisionFormDataInput => ({
    programIDs: [defaultProgramID(stateCode)],
    submissionType: 'CONTRACT_AND_RATES',
    submissionDescription: 'An ILOS Actuarial Report',
    contractType: 'BASE',
    contractDocuments: [],
    supportingDocuments: [],
    managedCareEntities: [],
    federalAuthorities: [],
    ilosRateDateStart: '2025-01-01',
    ilosRateDateEnd: '2025-12-31',
    ilosDocuments: [
        {
            name: 'ilosReport1.pdf',
            s3URL: 's3://bucketname/key/ilosReport1.pdf',
            sha256: 'needs-to-be-there',
        },
    ],
    ...prepareFormDataForContractDraftUpdate(formData),
})

export {
    mockGqlContractDraftRevisionFormDataInput,
    mockGqlEQROContractDraftRevisionFormDataInput,
    mockGqlEBContractDraftRevisionFormDataInput,
    mockGqlILOSContractDraftRevisionFormDataInput,
}
