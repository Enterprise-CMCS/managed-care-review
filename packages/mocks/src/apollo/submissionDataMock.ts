import type {
    ContractRevisionFragmentFragment,
    RateRevisionFragmentFragment,
    FetchContractWithQuestionsQuery,
} from '../gen/gqlClient'
import { mockEqroDocument, mockDocument, s3DlUrl } from './documentDataMock'
import { mockMNState } from './stateMock'

export type ContractFormData = ContractRevisionFragmentFragment['formData']
type RateFormData = RateRevisionFragmentFragment['formData']
type ActuaryContact = RateFormData['certifyingActuaryContacts'][number]
type StateContact = ContractFormData['stateContacts'][number]
export type ContractWithQuestions =
    FetchContractWithQuestionsQuery['fetchContract']['contract']

// Each builder returns a fresh, complete GraphQL selection. Scenarios override
// only the fields they exercise, including explicit nulls.
export function mockActuaryContact(
    overrides: Partial<ActuaryContact> = {}
): ActuaryContact {
    return {
        __typename: 'ActuaryContact',
        id: null,
        actuarialFirmOther: null,
        actuarialFirm: 'DELOITTE',
        name: 'Actuary Contact',
        givenName: 'Actuary',
        familyName: 'Contact',
        suffix: '1',
        titleRole: 'Test Actuary Contact 1',
        email: 'actuarycontact1@test.com',
        ...overrides,
    }
}

export function mockStateContact(
    overrides: Partial<StateContact> = {}
): StateContact {
    return {
        __typename: 'StateContact',

        name: 'State Contact',
        givenName: 'State',
        familyName: 'Contact',
        suffix: '1',
        titleRole: 'Test State Contact 1',
        email: 'actuarycontact1@test.com',
        ...overrides,
    }
}

export function mockContract(
    overrides: Partial<ContractWithQuestions> = {}
): ContractWithQuestions {
    return {
        initiallySubmittedAt: null,
        mccrsID: null,
        dateContractDocsExecuted: null,
        draftRevision: null,
        draftRates: null,
        reviewStatusActions: null,
        withdrawnRates: null,
        undoUnlockPackages: null,
        questions: null,
        __typename: 'Contract',
        status: 'SUBMITTED',
        consolidatedStatus: 'SUBMITTED',
        webURL: 'https://testmcreview.example/submissions/test-abc-123',
        reviewStatus: 'UNDER_REVIEW',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        lastUpdatedForDisplay: new Date().toISOString(),
        id: 'test-abc-123',
        stateCode: 'MN',
        state: mockMNState(),
        stateNumber: 5,
        contractSubmissionType: 'HEALTH_PLAN',
        packageSubmissions: [],
        ...overrides,
    }
}

export function mockBaseContractForm(
    overrides: Partial<ContractFormData> = {}
): ContractFormData {
    return {
        populationCovered: 'MEDICAID',
        riskBasedContract: null,
        dsnpContract: null,
        contractType: 'BASE',
        contractExecutionStatus: 'EXECUTED',
        contractDateStart: null,
        contractDateEnd: null,
        inLieuServicesAndSettings: null,
        modifiedBenefitsProvided: null,
        modifiedGeoAreaServed: null,
        modifiedMedicaidBeneficiaries: null,
        modifiedRiskSharingStrategy: null,
        modifiedIncentiveArrangements: null,
        modifiedWitholdAgreements: null,
        modifiedStateDirectedPayments: null,
        modifiedPassThroughPayments: null,
        modifiedPaymentsForMentalDiseaseInstitutions: null,
        modifiedMedicalLossRatioStandards: null,
        modifiedOtherFinancialPaymentIncentive: null,
        modifiedEnrollmentProcess: null,
        modifiedGrevienceAndAppeal: null,
        modifiedNetworkAdequacyStandards: null,
        modifiedLengthOfContract: null,
        modifiedNonRiskPaymentArrangements: null,
        statutoryRegulatoryAttestation: null,
        statutoryRegulatoryAttestationDescription: null,
        procurementAttestation: null,
        eqroNewContractor: null,
        eqroProvisionMcoNewOptionalActivity: null,
        eqroProvisionNewMcoEqrRelatedActivities: null,
        eqroProvisionChipEqrRelatedActivities: null,
        eqroProvisionMcoEqrOrRelatedActivities: null,
        ebNewContractor: null,
        ebBaseContractInMCReview: null,
        ebPreviousAmendmentInMCReview: null,
        ebAmendmentNumber: null,
        ebStateContractIdentifier: null,
        ebContractor: null,
        ilosRateDateStart: null,
        ilosRateDateEnd: null,
        ilosDocuments: [],
        ilosExternalRates: [],
        __typename: 'ContractFormData',
        programIDs: ['abbdf9b0-c49e-4c4c-bb6f-040cb7b51cce'],
        submissionType: 'CONTRACT_ONLY',
        submissionDescription: '',
        supportingDocuments: [],
        stateContacts: [],
        contractDocuments: [],
        managedCareEntities: ['MCO'],
        federalAuthorities: ['STATE_PLAN'],
        ...overrides,
    }
}

export function mockAmendmentForm(
    overrides: Partial<ContractFormData> = {}
): ContractFormData {
    return mockBaseContractForm({
        riskBasedContract: true,
        dsnpContract: true,
        contractType: 'AMENDMENT',
        contractDateStart: new Date().toISOString().slice(0, 10),
        contractDateEnd: new Date().toISOString().slice(0, 10),
        inLieuServicesAndSettings: true,
        modifiedBenefitsProvided: true,
        modifiedGeoAreaServed: false,
        modifiedMedicaidBeneficiaries: true,
        modifiedRiskSharingStrategy: true,
        modifiedIncentiveArrangements: false,
        modifiedWitholdAgreements: false,
        modifiedStateDirectedPayments: true,
        modifiedPassThroughPayments: true,
        modifiedPaymentsForMentalDiseaseInstitutions: false,
        modifiedMedicalLossRatioStandards: true,
        modifiedOtherFinancialPaymentIncentive: false,
        modifiedEnrollmentProcess: true,
        modifiedGrevienceAndAppeal: false,
        modifiedNetworkAdequacyStandards: true,
        modifiedLengthOfContract: false,
        modifiedNonRiskPaymentArrangements: true,
        statutoryRegulatoryAttestation: true,
        statutoryRegulatoryAttestationDescription:
            'everything meets regulatory attestation',
        submissionType: 'CONTRACT_AND_RATES',
        submissionDescription: 'A real submission',
        contractDocuments: [
            mockDocument({
                id: 'contract',
                s3URL: 's3://bucketname/key/contract',
                name: 'contract',
                dateAdded: '2024-01-01T00:00:00.000Z',
                downloadURL: s3DlUrl,
            }),
        ],
        ...overrides,
    })
}

export function mockChipForm(
    overrides: Partial<ContractFormData> = {}
): ContractFormData {
    return mockBaseContractForm({
        populationCovered: 'CHIP',
        riskBasedContract: true,
        dsnpContract: true,
        contractDateStart: '2024-07-01',
        contractDateEnd: '2025-06-30',
        programIDs: ['08d114c2-0c01-4a1a-b8ff-e2b79336672d'],
        submissionDescription:
            'This amendment revises calendar year (CY) 2019 capitation rates, adds new language concerning capitation payments related to a program no longer authorized by law, and changes the requirement that the MCO pay or deny clean paper claims within thirty (30), rather than twenty-one (21) calendar days of receipt.',
        stateContacts: [
            mockStateContact({
                name: 'Raymond Holt',
                givenName: 'Raymond',
                familyName: 'Holt',
                suffix: '',
                titleRole: 'test',
                email: 'kaleigh@example.com',
            }),
        ],
        contractDocuments: [
            mockDocument({
                id: 'Test document.pdf',
                name: 'Test document.pdf',
                s3URL: 's3://uploads-val-uploads-798659716464/63f44255-e82a-4156-996c-876a1ca86768.pdf/Test document.pdf',
                sha256: 'fakeSha',
                dateAdded: '2024-05-07T00:00:00.000Z',
            }),
        ],
        federalAuthorities: ['WAIVER_1115'],
        ...overrides,
    })
}

export function mockEqroForm(
    overrides: Partial<ContractFormData> = {}
): ContractFormData {
    return mockBaseContractForm({
        contractDateStart: '2026-01-01',
        contractDateEnd: '2026-12-31',
        eqroNewContractor: true,
        eqroProvisionMcoNewOptionalActivity: true,
        eqroProvisionNewMcoEqrRelatedActivities: true,
        submissionDescription: 'Submission that will be not subject to review',
        stateContacts: [
            mockStateContact({
                name: 'anne smith',
                givenName: 'anne',
                familyName: 'smith',
                suffix: '',
                titleRole: 'tester',
                email: 'anne@example.com',
            }),
        ],
        contractDocuments: [
            mockEqroDocument(
                '57f32425-4bfd-4639-a290-e804cd4213fb',
                '2026-03-23T17:01:31.902Z'
            ),
        ],
        managedCareEntities: ['PAHP'],
        federalAuthorities: [],
        ...overrides,
    })
}

export function mockRateForm(
    overrides: Partial<RateFormData> = {}
): RateFormData {
    const today = new Date().toISOString().slice(0, 10)
    return {
        rateType: 'AMENDMENT',
        rateMedicaidPopulations: null,
        rateCapitationType: 'RATE_CELL',
        rateDateStart: today,
        rateDateEnd: today,
        rateDateCertified: today,
        amendmentEffectiveDateStart: today,
        amendmentEffectiveDateEnd: today,
        rateCertificationName: null,
        actuaryCommunicationPreference: 'OACT_TO_ACTUARY',
        __typename: 'RateFormData',
        rateDocuments: [
            mockDocument({
                id: 'rate',
                s3URL: 's3://bucketname/key/rate',
                name: 'rate',
                dateAdded: '2023-01-01T00:00:00.000Z',
                downloadURL: s3DlUrl,
            }),
        ],
        supportingDocuments: [],
        deprecatedRateProgramIDs: [],
        rateProgramIDs: ['abbdf9b0-c49e-4c4c-bb6f-040cb7b51cce'],
        consolidatedRateProgramIDs: ['abbdf9b0-c49e-4c4c-bb6f-040cb7b51cce'],
        certifyingActuaryContacts: [mockActuaryContact()],
        addtlActuaryContacts: [
            mockActuaryContact({ email: 'additionalactuarycontact1@test.com' }),
        ],
        packagesWithSharedRateCerts: [],
        ...overrides,
    }
}
