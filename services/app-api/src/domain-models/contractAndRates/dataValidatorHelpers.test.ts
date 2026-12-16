import {
    validateContractDraftRevisionInput,
    validateEQROContractDraftRevisionInput,
    validateILOSContractDraftRevisionInput,
    parseContract,
    parseAndUpdateEqroFields,
    parseAndUpdateChipOnlyFields,
    parseEQROContract,
    parseEnrollmentBrokerContract,
    parseAndUpdateEbFields,
    validateEBContractDraftRevisionInput,
    parseILOSContract,
} from './dataValidatorHelpers'
import {
    mockGqlContractDraftRevisionFormDataInput,
    mockSubmittableHealthPlanContract,
    mockILOSDocument,
    mockILOSContractFormData,
    mockILOSLinkedRate,
    mockDraftILOSContract,
    must,
} from '../../testHelpers'
import type {
    ContractDraftRevisionFormDataInput,
    ContractFormData,
} from '../../gen/gqlClient'
import { sharedTestPrismaClient } from '../../testHelpers/storeHelpers'
import { NewPostgresStore } from '../../postgres'
import type { ContractType } from './contractTypes'
import { s3DlUrl } from '../../testHelpers/documentHelpers'
import {
    defaultFloridaProgram,
    defaultFloridaRateProgram,
} from '../../testHelpers/gqlHelpers'
import { findStatePrograms } from '../../postgres'
import {
    contractFormDataSchema,
    eqroContractFormDataSchema,
    submittableEBContractFormDataSchema,
    ilosContractFormDataSchema,
    updateDraftContractFormDataSchema,
    type ContractFormDataType,
} from './formDataTypes'
import { eqroValidationAndReviewDetermination } from '@mc-review/submissions'
import { z } from 'zod'
import { v4 as uuidv4 } from 'uuid'

describe('Health plan parsing and validation', () => {
    describe('validateContractDraftRevisionInput', () => {
        it('Validates input form data and removes statutoryRegulatoryAttestationDescription', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const stateCode = 'KY'
            const formData = {
                ...mockGqlContractDraftRevisionFormDataInput(stateCode),
                contractDateStart: new Date(2025, 5, 1),
                contractDateEnd: new Date(2026, 4, 30),
                statutoryRegulatoryAttestation: true,
                statutoryRegulatoryAttestationDescription:
                    'Hi, I should be gone after validation.',
                stateContacts: [
                    {
                        name: 'Bill',
                        titleRole: 'A Title',
                        email: '', // Accepts empty string because users can save as draft with incomplete data.
                    },
                ],
            }

            const expectedResult = {
                ...formData,
                statutoryRegulatoryAttestation: true,
                statutoryRegulatoryAttestationDescription: undefined,
                ilosDocuments: [],
                ilosExternalRates: [],
            }

            const validatedFormData = must(
                validateContractDraftRevisionInput(
                    formData,
                    stateCode,
                    postgresStore,
                    {
                        '438-attestation': true,
                    }
                )
            )

            expect(validatedFormData).toEqual(expectedResult)
        })
        it('converts fields that are null to undefined', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const stateCode = 'KY'
            const formData = {
                ...mockGqlContractDraftRevisionFormDataInput(stateCode),
                stateContacts: [
                    {
                        name: 'Bill',
                        titleRole: 'A Title',
                        email: '', // Accepts empty string because users can save as draft with incomplete data.
                    },
                ],
                submissionDescription: null,
                contractType: null,
                riskBasedContract: null,
                dsnpContract: null,
                contractDateStart: null,
                contractDateEnd: null,
                contractExecutionStatus: null,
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
            }

            const expectedResult = {
                ...formData,
                submissionDescription: undefined,
                contractType: undefined,
                riskBasedContract: undefined,
                dsnpContract: undefined,
                contractDateStart: undefined,
                contractDateEnd: undefined,
                contractExecutionStatus: undefined,
                inLieuServicesAndSettings: undefined,
                modifiedBenefitsProvided: undefined,
                modifiedGeoAreaServed: undefined,
                modifiedMedicaidBeneficiaries: undefined,
                modifiedRiskSharingStrategy: undefined,
                modifiedIncentiveArrangements: undefined,
                modifiedWitholdAgreements: undefined,
                modifiedStateDirectedPayments: undefined,
                modifiedPassThroughPayments: undefined,
                modifiedPaymentsForMentalDiseaseInstitutions: undefined,
                modifiedMedicalLossRatioStandards: undefined,
                modifiedOtherFinancialPaymentIncentive: undefined,
                modifiedEnrollmentProcess: undefined,
                modifiedGrevienceAndAppeal: undefined,
                modifiedNetworkAdequacyStandards: undefined,
                modifiedLengthOfContract: undefined,
                modifiedNonRiskPaymentArrangements: undefined,
                statutoryRegulatoryAttestation: undefined,
                statutoryRegulatoryAttestationDescription: undefined,
                ilosDocuments: [],
                ilosExternalRates: [],
            }

            const validatedFormData = must(
                validateContractDraftRevisionInput(
                    formData,
                    stateCode,
                    postgresStore,
                    {
                        '438-attestation': true,
                    }
                )
            )

            expect(validatedFormData).toEqual(expectedResult)
        })
        it('Returns error for invalid data', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const stateCode = 'KY'
            const formData: ContractDraftRevisionFormDataInput = {
                ...mockGqlContractDraftRevisionFormDataInput(stateCode),
                contractDateStart: '2025-06-01',
                contractDateEnd: '2026-05-30',
                statutoryRegulatoryAttestation: false,
                statutoryRegulatoryAttestationDescription: undefined,
                stateContacts: [
                    {
                        name: 'Bill',
                        titleRole: 'A Title',
                        email: 'abc123@gmail',
                    },
                ],
                programIDs: [
                    'imNotAValidProgramID',
                    '83d0e9d9-6592-439a-b46c-3235e8192fa0',
                ],
                submissionType: 'CONTRACT_AND_RATES',
                populationCovered: 'CHIP',
            }

            const validatedFormData = validateContractDraftRevisionInput(
                formData,
                stateCode,
                postgresStore,
                { '438-attestation': true }
            )

            if (!(validatedFormData instanceof Error)) {
                throw new Error(
                    'Unexpected error: Was expecting validateContractDraftRevisionInput to return and error'
                )
            }

            expect(validatedFormData.message).toContain('Invalid email')
            expect(validatedFormData.message).toContain(
                `Program(s) in [${formData.programIDs}] are not valid ${stateCode} programs`
            )
            expect(validatedFormData.message).toContain(
                `populationCoveredSchema of CHIP cannot be submissionType of CONTRACT_AND_RATES`
            )
        })
    })

    describe('parseContract', () => {
        it('requires complete state contacts when the contact model flag is on', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const contract = mockSubmittableHealthPlanContract()
            // Make first contact invalid
            contract.draftRevision!.formData.stateContacts[0].familyName =
                undefined

            const parsedWithFlag = parseContract(
                contract,
                'KY',
                postgresStore,
                { 'contact-data-model-update': true }
            )

            if (!(parsedWithFlag instanceof z.ZodError)) {
                throw new Error('Expected parseContract to return a ZodError')
            }
            expect(parsedWithFlag.issues).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        path: [
                            'draftRevision',
                            'formData',
                            'stateContacts',
                            0,
                            'familyName',
                        ],
                    }),
                ])
            )
        })

        it.each(['certifyingActuaryContacts', 'addtlActuaryContacts'] as const)(
            'requires complete %s when the contact model flag is on',
            async (contactField) => {
                const prismaClient = await sharedTestPrismaClient()
                const postgresStore = NewPostgresStore(prismaClient)
                const contract = mockSubmittableHealthPlanContract()
                // Make actuary contact invalid
                const rateFormData =
                    contract.draftRates![0].draftRevision!.formData
                rateFormData[contactField]![0].familyName = undefined

                const parsedWithFlag = parseContract(
                    contract,
                    'KY',
                    postgresStore,
                    { 'contact-data-model-update': true }
                )

                if (!(parsedWithFlag instanceof z.ZodError)) {
                    throw new Error(
                        'Expected parseContract to return a ZodError'
                    )
                }
                expect(parsedWithFlag.issues).toEqual(
                    expect.arrayContaining([
                        expect.objectContaining({
                            message: expect.stringContaining(
                                contract.draftRates![0].id
                            ),
                            path: [
                                'draftRates',
                                0,
                                'draftRevision',
                                'formData',
                                contactField,
                                0,
                                'familyName',
                            ],
                        }),
                    ])
                )
            }
        )

        it.each(['certifyingActuaryContacts', 'addtlActuaryContacts'] as const)(
            'requires actuarialFirm on %s when the contact model flag is on',
            async (contactField) => {
                const prismaClient = await sharedTestPrismaClient()
                const postgresStore = NewPostgresStore(prismaClient)
                const contract = mockSubmittableHealthPlanContract()
                const rateFormData =
                    contract.draftRates![0].draftRevision!.formData
                rateFormData[contactField]![0].actuarialFirm = undefined
                rateFormData[contactField]![0].actuarialFirmOther = undefined

                const parsedWithFlag = parseContract(
                    contract,
                    'KY',
                    postgresStore,
                    { 'contact-data-model-update': true }
                )

                if (!(parsedWithFlag instanceof z.ZodError)) {
                    throw new Error(
                        'Expected parseContract to return a ZodError'
                    )
                }
                expect(parsedWithFlag.issues).toEqual(
                    expect.arrayContaining([
                        expect.objectContaining({
                            message: expect.stringContaining(
                                contract.draftRates![0].id
                            ),
                            path: [
                                'draftRates',
                                0,
                                'draftRevision',
                                'formData',
                                contactField,
                                0,
                                'actuarialFirm',
                            ],
                        }),
                    ])
                )
            }
        )

        it.each(['certifyingActuaryContacts', 'addtlActuaryContacts'] as const)(
            'requires actuarialFirmOther on %s when actuarialFirm is OTHER',
            async (contactField) => {
                const prismaClient = await sharedTestPrismaClient()
                const postgresStore = NewPostgresStore(prismaClient)
                const contract = mockSubmittableHealthPlanContract()
                const rateFormData =
                    contract.draftRates![0].draftRevision!.formData
                rateFormData[contactField]![0].actuarialFirm = 'OTHER'
                rateFormData[contactField]![0].actuarialFirmOther = undefined

                const parsedWithFlag = parseContract(
                    contract,
                    'KY',
                    postgresStore,
                    { 'contact-data-model-update': true }
                )

                if (!(parsedWithFlag instanceof z.ZodError)) {
                    throw new Error(
                        'Expected parseContract to return a ZodError'
                    )
                }
                expect(parsedWithFlag.issues).toEqual(
                    expect.arrayContaining([
                        expect.objectContaining({
                            message: expect.stringContaining(
                                contract.draftRates![0].id
                            ),
                            path: [
                                'draftRates',
                                0,
                                'draftRevision',
                                'formData',
                                contactField,
                                0,
                                'actuarialFirmOther',
                            ],
                        }),
                    ])
                )
            }
        )

        it('success if valid form data', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const stateCode = 'FL'
            const contract: ContractType = {
                status: 'DRAFT',
                createdAt: new Date(),
                updatedAt: new Date(),
                id: '28b00852-00e3-467c-9311-519e60d43283',
                stateCode: 'FL',
                stateNumber: 5,
                contractSubmissionType: 'HEALTH_PLAN',
                reviewStatus: 'UNDER_REVIEW',
                consolidatedStatus: 'DRAFT',
                mccrsID: undefined,
                revisions: [],
                draftRevision: {
                    id: 'e5bccaa3-d91c-499a-9f2f-c6ce8dbf8a5f',
                    submitInfo: undefined,
                    unlockInfo: undefined,
                    contract: {
                        id: '88a54ccd-a36d-494d-a386-8ecf8b7438e6',
                        stateCode: 'MN',
                        stateNumber: 4,
                        contractSubmissionType: 'HEALTH_PLAN',
                    },
                    createdAt: new Date(11 / 27 / 2023),
                    updatedAt: new Date(11 / 27 / 2023),
                    formData: {
                        programIDs: [defaultFloridaProgram().id],
                        ilosDocuments: [],
                        ilosExternalRates: [],
                        populationCovered: 'MEDICAID',
                        submissionType: 'CONTRACT_AND_RATES',
                        riskBasedContract: true,
                        dsnpContract: true,
                        submissionDescription: 'A real submission',
                        supportingDocuments: [
                            {
                                s3URL: 's3://bucketname/key/contractsupporting1',
                                sha256: 'fakesha',
                                name: 'contractSupporting1',
                                dateAdded: new Date('01/15/2024'),
                                downloadURL: s3DlUrl,
                            },
                            {
                                s3URL: 's3://bucketname/key/contractSupporting2',
                                sha256: 'fakesha',
                                name: 'contractSupporting2',
                                dateAdded: new Date('01/13/2024'),
                                downloadURL: s3DlUrl,
                            },
                        ],
                        stateContacts: [
                            {
                                name: 'Some One',
                                givenName: 'Some',
                                familyName: 'One',
                                email: 'someone@example.com',
                                titleRole: 'sometitle',
                            },
                        ],
                        contractType: 'AMENDMENT',
                        contractExecutionStatus: 'EXECUTED',
                        contractDocuments: [
                            {
                                s3URL: 's3://bucketname/key/contractsupporting1',
                                sha256: 'fakesha',
                                name: 'contractSupporting1',
                                dateAdded: new Date('01/15/2024'),
                                downloadURL: s3DlUrl,
                            },
                        ],
                        contractDateStart: new Date(),
                        contractDateEnd: new Date(),
                        managedCareEntities: ['MCO'],
                        federalAuthorities: ['STATE_PLAN'],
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
                            'valid description',
                    },
                },
                draftRates: [
                    {
                        id: '6ab1b4c0-f9d2-4567-958a-3123e98328eb',
                        createdAt: new Date(),
                        updatedAt: new Date(),
                        status: 'DRAFT',
                        reviewStatus: 'UNDER_REVIEW',
                        consolidatedStatus: 'DRAFT',
                        stateCode: 'FL',
                        stateNumber: 5,
                        parentContractID:
                            'cb9a1ecb-cdb6-4ef2-956d-3fba8776cd8b',
                        packageSubmissions: [],
                        draftRevision: {
                            id: '6c7862a2-f3a1-4171-9fdd-6a8c9c2dd24b',
                            rateID: '6ab1b4c0-f9d2-4567-958a-3123e98328eb',
                            createdAt: new Date(),
                            updatedAt: new Date(),
                            submitInfo: undefined,
                            unlockInfo: undefined,
                            formData: {
                                rateType: 'AMENDMENT',
                                rateCapitationType: 'RATE_CELL',
                                rateCertificationName: 'fake-name',
                                rateMedicaidPopulations: ['MEDICAID_ONLY'],
                                rateDocuments: [
                                    {
                                        s3URL: 's3://bucketname/key/contractsupporting1',
                                        sha256: 'fakesha',
                                        name: 'contractSupporting1',
                                        dateAdded: new Date('01/15/2024'),
                                        downloadURL: s3DlUrl,
                                    },
                                ],
                                supportingDocuments: [],
                                rateDateStart: new Date('2020-02-02'),
                                rateDateEnd: new Date('2021-02-02'),
                                rateDateCertified: new Date(),
                                amendmentEffectiveDateStart: new Date(
                                    '1/1/2023'
                                ),
                                amendmentEffectiveDateEnd: new Date('1/1/2024'),
                                rateProgramIDs: [
                                    defaultFloridaRateProgram().id,
                                ],
                                deprecatedRateProgramIDs: [],
                                certifyingActuaryContacts: [
                                    {
                                        actuarialFirm: 'DELOITTE',
                                        name: 'Actuary Contact 1',
                                        titleRole: 'Test Actuary Contact 1',
                                        email: 'actuarycontact1@test.com',
                                    },
                                ],
                                addtlActuaryContacts: [
                                    {
                                        actuarialFirm: 'DELOITTE',
                                        name: 'Actuary Contact 1',
                                        titleRole: 'Test Actuary Contact 1',
                                        email: 'additionalactuarycontact1@test.com',
                                    },
                                ],
                                actuaryCommunicationPreference:
                                    'OACT_TO_ACTUARY',
                                packagesWithSharedRateCerts: [],
                            },
                        },
                        revisions: [],
                    },
                ],
                packageSubmissions: [],
            }
            const parsedContract = parseContract(
                contract,
                stateCode,
                postgresStore,
                {
                    '438-attestation': true,
                    dsnp: true,
                }
            )

            expect(parsedContract).toEqual(contract)
        })
        it('return error if invalid form data', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const stateCode = 'FL'
            const contract: ContractType = {
                status: 'DRAFT',
                createdAt: new Date(),
                updatedAt: new Date(),
                id: '6ab1b4c0-f9d2-4567-958a-3123e98328e1',
                stateCode: 'MN',
                stateNumber: 5,
                contractSubmissionType: 'HEALTH_PLAN',
                mccrsID: undefined,
                reviewStatus: 'UNDER_REVIEW',
                consolidatedStatus: 'DRAFT',
                revisions: [],
                draftRevision: {
                    id: '6ab1b4c0-f9d2-4567-958a-3123e98328e2',
                    submitInfo: undefined,
                    unlockInfo: undefined,
                    contract: {
                        id: '6ab1b4c0-f9d2-4567-958a-3123e98328e1',
                        stateCode: 'MN',
                        stateNumber: 4,
                        contractSubmissionType: 'HEALTH_PLAN',
                    },
                    createdAt: new Date(11 / 27 / 2023),
                    updatedAt: new Date(11 / 27 / 2023),
                    formData: {
                        programIDs: ['fake-id'],
                        ilosDocuments: [],
                        ilosExternalRates: [],
                        populationCovered: 'CHIP',
                        submissionType: 'CONTRACT_AND_RATES',
                        riskBasedContract: true,
                        submissionDescription: 'A real submission',
                        supportingDocuments: [
                            {
                                s3URL: 's3://bucketname/key/contractsupporting1',
                                sha256: 'fakesha',
                                name: 'contractSupporting1',
                                dateAdded: new Date('01/15/2024'),
                                downloadURL: s3DlUrl,
                            },
                            {
                                s3URL: 's3://bucketname/key/contractSupporting2',
                                sha256: 'fakesha',
                                name: 'contractSupporting2',
                                dateAdded: new Date('01/13/2024'),
                                downloadURL: s3DlUrl,
                            },
                        ],
                        stateContacts: [],
                        contractType: 'AMENDMENT',
                        contractExecutionStatus: 'EXECUTED',
                        contractDocuments: [],
                        contractDateStart: new Date(),
                        contractDateEnd: new Date(),
                        managedCareEntities: ['MCO'],
                        federalAuthorities: ['STATE_PLAN'],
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
                        statutoryRegulatoryAttestation: undefined,
                        statutoryRegulatoryAttestationDescription: undefined,
                    },
                },
                draftRates: [
                    {
                        id: '6ab1b4c0-f9d2-4567-958a-3123e98328e3',
                        createdAt: new Date(),
                        updatedAt: new Date(),
                        status: 'DRAFT',
                        stateCode: 'FL',
                        stateNumber: 5,
                        consolidatedStatus: 'DRAFT',
                        reviewStatus: 'UNDER_REVIEW',
                        parentContractID:
                            '6ab1b4c0-f9d2-4567-958a-3123e98328e8',
                        packageSubmissions: [],
                        draftRevision: {
                            id: '6ab1b4c0-f9d2-4567-958a-3123e98328e4',
                            rateID: '6ab1b4c0-f9d2-4567-958a-3123e98328e6',
                            createdAt: new Date(),
                            updatedAt: new Date(),
                            submitInfo: undefined,
                            unlockInfo: undefined,
                            formData: {
                                rateType: 'AMENDMENT',
                                rateCapitationType: 'RATE_CELL',
                                rateCertificationName: 'fake-rate-name',
                                rateMedicaidPopulations: [],
                                rateDocuments: [
                                    {
                                        s3URL: 'foobar//foobar',
                                        sha256: 'shafake',
                                        name: 'rate doc',
                                    },
                                ],
                                supportingDocuments: [],
                                rateDateStart: new Date('2020-02-02'),
                                rateDateEnd: new Date('2021-02-02'),
                                rateDateCertified: new Date(),
                                // amendmentEffectiveDateStart: new Date('2020-02-05'),
                                // amendmentEffectiveDateEnd: new Date('2020-02-04'),
                                amendmentEffectiveDateStart: undefined,
                                amendmentEffectiveDateEnd: undefined,
                                rateProgramIDs: ['linked-rate-program'],
                                deprecatedRateProgramIDs: [],
                                certifyingActuaryContacts: [
                                    {
                                        actuarialFirm: 'DELOITTE',
                                        name: 'Actuary Contact 1',
                                        titleRole: 'Test Actuary Contact 1',
                                        email: 'actuarycontact1@test.com',
                                    },
                                ],
                                addtlActuaryContacts: [
                                    {
                                        actuarialFirm: 'DELOITTE',
                                        name: 'Actuary Contact 1',
                                        titleRole: 'Test Actuary Contact 1',
                                        email: 'additionalactuarycontact1@test.com',
                                    },
                                ],
                                actuaryCommunicationPreference:
                                    'OACT_TO_ACTUARY',
                                packagesWithSharedRateCerts: [],
                            },
                        },
                        revisions: [],
                    },
                ],
                packageSubmissions: [],
            }
            const parsedContract = parseContract(
                contract,
                stateCode,
                postgresStore,
                {
                    '438-attestation': true,
                    dsnp: true,
                    'chip-submission-automation': true,
                }
            )
            if (!(parsedContract instanceof Error)) {
                throw new Error(
                    'Unexpected error: Was expecting validateContractDraftRevisionInput to return and error'
                )
            }
            expect(parsedContract.issues).toHaveLength(5)
            const errMessages = parsedContract.issues.map((err) => err.message)
            expect(errMessages[0]).toContain(
                'Too small: expected array to have >=1 items'
            )
            expect(errMessages[1]).toContain(
                'Too small: expected array to have >=1 items'
            )
            expect(errMessages[2]).toContain(
                'cannot submit rates with CHIP only populationCovered'
            )
            expect(errMessages[3]).toContain(
                'statutoryRegulatoryAttestationDescription is required when 438-attestation feature flag is on'
            )
            // The rate is linked (parentContractID !== contract.id), so its rateProgramIDs
            // are excluded from this contract's program validation. Only the contract's own
            // 'fake-id' should surface in the error.
            expect(errMessages[4]).toContain(
                'Program(s) in [fake-id] are not valid FL programs'
            )
            expect(errMessages[4]).not.toContain('fakerateprogramid')
        })
        it('return error if rateMedicaidPopulations is missing when dsnpContract is true', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            // dsnpContract is only valid on non-CHIP populations, so this rule
            // is exercised on the default MEDICAID mock (dsnpContract: true)
            const contract = mockSubmittableHealthPlanContract()
            if (!contract.draftRates?.[0]?.draftRevision) {
                throw new Error('Unexpected error: missing draft rate revision')
            }
            contract.draftRates[0].draftRevision.formData.rateMedicaidPopulations =
                []

            const parsedContract = parseContract(
                contract,
                'KY',
                postgresStore,
                {
                    '438-attestation': true,
                    dsnp: true,
                    'chip-submission-automation': true,
                }
            )
            if (!(parsedContract instanceof Error)) {
                throw new Error(
                    'Expected parseContract to return an error for missing rateMedicaidPopulations'
                )
            }
            const errMessages = parsedContract.issues.map((err) => err.message)
            expect(
                errMessages.some((m) =>
                    m.includes(
                        'rateMedicaidPopulations is required when dsnpContract is true'
                    )
                )
            ).toBe(true)
        })
        it('return error if dnspContract is required but not populated', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const stateCode = 'FL'
            const contract: ContractType = {
                status: 'DRAFT',
                createdAt: new Date(),
                updatedAt: new Date(),
                id: '28b00852-00e3-467c-9311-519e60d43283',
                stateCode: 'FL',
                stateNumber: 5,
                contractSubmissionType: 'HEALTH_PLAN',
                reviewStatus: 'UNDER_REVIEW',
                consolidatedStatus: 'DRAFT',
                mccrsID: undefined,
                revisions: [],
                draftRevision: {
                    id: 'e5bccaa3-d91c-499a-9f2f-c6ce8dbf8a5f',
                    submitInfo: undefined,
                    unlockInfo: undefined,
                    contract: {
                        id: '88a54ccd-a36d-494d-a386-8ecf8b7438e6',
                        stateCode: 'MN',
                        stateNumber: 4,
                        contractSubmissionType: 'HEALTH_PLAN',
                    },
                    createdAt: new Date(11 / 27 / 2023),
                    updatedAt: new Date(11 / 27 / 2023),
                    formData: {
                        programIDs: [defaultFloridaProgram().id],
                        ilosDocuments: [],
                        ilosExternalRates: [],
                        populationCovered: 'MEDICAID',
                        submissionType: 'CONTRACT_AND_RATES',
                        riskBasedContract: true,
                        dsnpContract: undefined,
                        submissionDescription: 'A real submission',
                        supportingDocuments: [
                            {
                                s3URL: 's3://bucketname/key/contractsupporting1',
                                sha256: 'fakesha',
                                name: 'contractSupporting1',
                                dateAdded: new Date('01/15/2024'),
                                downloadURL: s3DlUrl,
                            },
                            {
                                s3URL: 's3://bucketname/key/contractSupporting2',
                                sha256: 'fakesha',
                                name: 'contractSupporting2',
                                dateAdded: new Date('01/13/2024'),
                                downloadURL: s3DlUrl,
                            },
                        ],
                        stateContacts: [
                            {
                                name: 'Some One',
                                givenName: 'Some',
                                familyName: 'One',
                                email: 'someone@example.com',
                                titleRole: 'sometitle',
                            },
                        ],
                        contractType: 'AMENDMENT',
                        contractExecutionStatus: 'EXECUTED',
                        contractDocuments: [
                            {
                                s3URL: 's3://bucketname/key/contractsupporting1',
                                sha256: 'fakesha',
                                name: 'contractSupporting1',
                                dateAdded: new Date('01/15/2024'),
                                downloadURL: s3DlUrl,
                            },
                        ],
                        contractDateStart: new Date(),
                        contractDateEnd: new Date(),
                        managedCareEntities: ['MCO'],
                        federalAuthorities: ['STATE_PLAN'],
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
                            'valid description',
                    },
                },
                draftRates: [
                    {
                        id: '6ab1b4c0-f9d2-4567-958a-3123e98328eb',
                        createdAt: new Date(),
                        updatedAt: new Date(),
                        status: 'DRAFT',
                        reviewStatus: 'UNDER_REVIEW',
                        consolidatedStatus: 'DRAFT',
                        stateCode: 'FL',
                        stateNumber: 5,
                        parentContractID:
                            'cb9a1ecb-cdb6-4ef2-956d-3fba8776cd8b',
                        packageSubmissions: [],
                        draftRevision: {
                            id: '6c7862a2-f3a1-4171-9fdd-6a8c9c2dd24b',
                            rateID: '6ab1b4c0-f9d2-4567-958a-3123e98328eb',
                            createdAt: new Date(),
                            updatedAt: new Date(),
                            submitInfo: undefined,
                            unlockInfo: undefined,
                            formData: {
                                rateType: 'AMENDMENT',
                                rateCapitationType: 'RATE_CELL',
                                rateCertificationName: 'fake-name',
                                rateMedicaidPopulations: [],
                                rateDocuments: [
                                    {
                                        s3URL: 's3://bucketname/key/contractsupporting1',
                                        sha256: 'fakesha',
                                        name: 'contractSupporting1',
                                        dateAdded: new Date('01/15/2024'),
                                        downloadURL: s3DlUrl,
                                    },
                                ],
                                supportingDocuments: [],
                                rateDateStart: new Date('2020-02-02'),
                                rateDateEnd: new Date('2021-02-02'),
                                rateDateCertified: new Date(),
                                amendmentEffectiveDateStart: new Date(
                                    '1/1/2023'
                                ),
                                amendmentEffectiveDateEnd: new Date('1/1/2024'),
                                rateProgramIDs: [
                                    defaultFloridaRateProgram().id,
                                ],
                                deprecatedRateProgramIDs: [],
                                certifyingActuaryContacts: [
                                    {
                                        actuarialFirm: 'DELOITTE',
                                        name: 'Actuary Contact 1',
                                        titleRole: 'Test Actuary Contact 1',
                                        email: 'actuarycontact1@test.com',
                                    },
                                ],
                                addtlActuaryContacts: [
                                    {
                                        actuarialFirm: 'DELOITTE',
                                        name: 'Actuary Contact 1',
                                        titleRole: 'Test Actuary Contact 1',
                                        email: 'additionalactuarycontact1@test.com',
                                    },
                                ],
                                actuaryCommunicationPreference:
                                    'OACT_TO_ACTUARY',
                                packagesWithSharedRateCerts: [],
                            },
                        },
                        revisions: [],
                    },
                ],
                packageSubmissions: [],
            }
            const parsedContract = parseContract(
                contract,
                stateCode,
                postgresStore,
                {
                    '438-attestation': true,
                    dsnp: true,
                }
            )
            if (!(parsedContract instanceof Error)) {
                throw new Error(
                    'Unexpected error: Was expecting validateContractDraftRevisionInput to return and error'
                )
            }
            expect(parsedContract.issues).toHaveLength(1)
            const errMessages = parsedContract.issues.map((err) => err.message)
            expect(errMessages[0]).toContain(
                'dsnpContract is required when any of the following Federal Authorities are present: STATE_PLAN,WAIVER_1915B,WAIVER_1115,VOLUNTARY'
            )
        })
        it('return error if a submitted programID is deprecated', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const deprecatedProgram = must(findStatePrograms('KY')).find(
                (p) => p.isDeprecated
            )
            if (!deprecatedProgram) {
                throw new Error(
                    'Test setup error: expected KY to have at least one deprecated program in statePrograms.json'
                )
            }

            const contract = mockSubmittableHealthPlanContract({
                programIDs: [deprecatedProgram.id],
            })

            const parsedContract = parseContract(
                contract,
                'KY',
                postgresStore,
                { '438-attestation': true, dsnp: true }
            )
            if (!(parsedContract instanceof Error)) {
                throw new Error(
                    'Expected parseContract to return an error for deprecated programID'
                )
            }
            const errMessages = parsedContract.issues.map((err) => err.message)
            expect(
                errMessages.some((m) =>
                    m.includes('Submission contains deprecated program(s)')
                )
            ).toBe(true)
        })

        it('does not require dsnpContract for CHIP-only submissions when chip automation is enabled', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const stateCode = 'KY'
            const contract = mockSubmittableHealthPlanContract()
            if (!contract.draftRevision) {
                throw new Error('Unexpected error: no draftRevision')
            }
            contract.draftRevision.formData.populationCovered = 'CHIP'
            contract.draftRevision.formData.submissionType = 'CONTRACT_ONLY'
            contract.draftRevision.formData.federalAuthorities = ['STATE_PLAN']
            contract.draftRevision.formData.dsnpContract = undefined

            const parsedContract = parseContract(
                contract,
                stateCode,
                postgresStore,
                {
                    '438-attestation': true,
                    dsnp: true,
                    'chip-submission-automation': true,
                }
            )

            expect(parsedContract).toEqual(contract)
        })
        it('return error if a child rate has a deprecated rateProgramID', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const deprecatedProgram = must(findStatePrograms('KY')).find(
                (p) => p.isDeprecated
            )
            if (!deprecatedProgram) {
                throw new Error(
                    'Test setup error: expected KY to have at least one deprecated program in statePrograms.json'
                )
            }

            // Default mock rate is a child (parentContractID === contract.id).
            const contract = mockSubmittableHealthPlanContract({
                rateProgramIDs: [deprecatedProgram.id],
            })

            const parsedContract = parseContract(
                contract,
                'KY',
                postgresStore,
                { '438-attestation': true, dsnp: true }
            )
            if (!(parsedContract instanceof Error)) {
                throw new Error(
                    'Expected parseContract to return an error for deprecated rateProgramID on a child rate'
                )
            }
            const errMessages = parsedContract.issues.map((err) => err.message)
            expect(
                errMessages.some(
                    (m) =>
                        m.includes(
                            'Submission contains deprecated program(s)'
                        ) && m.includes(deprecatedProgram.id)
                )
            ).toBe(true)
        })
        it('ignores deprecated rateProgramIDs on linked rates', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const deprecatedProgram = must(findStatePrograms('KY')).find(
                (p) => p.isDeprecated
            )
            if (!deprecatedProgram) {
                throw new Error(
                    'Test setup error: expected KY to have at least one deprecated program in statePrograms.json'
                )
            }

            const contract = mockSubmittableHealthPlanContract({
                rateProgramIDs: [deprecatedProgram.id],
            })
            // Make the rate linked by pointing its parentContractID at a different contract.
            contract.draftRates![0].parentContractID =
                'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'

            const parsedContract = parseContract(
                contract,
                'KY',
                postgresStore,
                { '438-attestation': true, dsnp: true }
            )

            expect(parsedContract).toEqual(contract)
        })

        it.each([undefined, false])(
            'return error for base health plan contract when procurementAttestation is %s and the procurement attestation flag is on',
            async (attestationValue) => {
                const prismaClient = await sharedTestPrismaClient()
                const postgresStore = NewPostgresStore(prismaClient)
                const contract = mockSubmittableHealthPlanContract()
                contract.draftRevision!.formData.contractType = 'BASE'
                contract.draftRevision!.formData.procurementAttestation =
                    attestationValue

                const parsedWithFlag = parseContract(
                    contract,
                    'KY',
                    postgresStore,
                    { 'procurement-attestation': true }
                )

                if (!(parsedWithFlag instanceof z.ZodError)) {
                    throw new Error(
                        'Expected parseContract to return a ZodError'
                    )
                }
                expect(parsedWithFlag.issues).toEqual(
                    expect.arrayContaining([
                        expect.objectContaining({
                            message:
                                'procurementAttestation is required for health plan base contracts when procurement-attestation feature flag is on',
                        }),
                    ])
                )
            }
        )

        it('success for base health plan contract when procurementAttestation is true and the procurement attestation flag is on', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const contract = mockSubmittableHealthPlanContract()
            contract.draftRevision!.formData.contractType = 'BASE'
            contract.draftRevision!.formData.procurementAttestation = true

            const parsedContract = parseContract(
                contract,
                'KY',
                postgresStore,
                { 'procurement-attestation': true }
            )

            expect(parsedContract).toEqual(contract)
        })

        it('success for amendment contract without procurementAttestation when the procurement attestation flag is on', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const contract = mockSubmittableHealthPlanContract()
            contract.draftRevision!.formData.contractType = 'AMENDMENT'
            contract.draftRevision!.formData.procurementAttestation = undefined

            const parsedContract = parseContract(
                contract,
                'KY',
                postgresStore,
                { 'procurement-attestation': true }
            )

            expect(parsedContract).toEqual(contract)
        })

        it('success for base health plan contract without procurementAttestation when the procurement attestation flag is off', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const contract = mockSubmittableHealthPlanContract()
            contract.draftRevision!.formData.contractType = 'BASE'
            contract.draftRevision!.formData.procurementAttestation = undefined

            const parsedContract = parseContract(
                contract,
                'KY',
                postgresStore,
                {}
            )

            expect(parsedContract).toEqual(contract)
        })
    })
})

describe('EQRO parsing and validation', () => {
    const ALL_EQRO_FIELDS = [
        'eqroNewContractor',
        'eqroProvisionMcoEqrOrRelatedActivities',
        'eqroProvisionMcoNewOptionalActivity',
        'eqroProvisionNewMcoEqrRelatedActivities',
        'eqroProvisionChipEqrRelatedActivities',
    ] as const

    const baseCurrentFormData = (
        overrides?: Partial<ContractFormDataType>
    ): ContractFormDataType => ({
        programIDs: [defaultFloridaProgram().id],
        ilosDocuments: [],
        ilosExternalRates: [],
        populationCovered: 'MEDICAID',
        submissionType: 'CONTRACT_ONLY',
        submissionDescription: 'A real EQRO submission',
        supportingDocuments: [
            {
                s3URL: 's3://bucketname/key/contractsupporting1',
                sha256: 'fakesha',
                name: 'contractSupporting1',
                dateAdded: new Date('01/15/2024'),
                downloadURL: s3DlUrl,
            },
        ],
        stateContacts: [
            {
                name: 'Some One',
                givenName: 'Some',
                familyName: 'One',
                email: 'someone@example.com',
                titleRole: 'sometitle',
            },
        ],
        contractType: 'BASE',
        contractExecutionStatus: 'EXECUTED',
        contractDocuments: [
            {
                s3URL: 's3://bucketname/key/contractdoc1',
                sha256: 'fakesha',
                name: 'contractDoc1',
                dateAdded: new Date('01/15/2024'),
                downloadURL: s3DlUrl,
            },
        ],
        contractDateStart: new Date('2025-01-01'),
        contractDateEnd: new Date('2026-01-01'),
        managedCareEntities: ['MCO'],
        federalAuthorities: [],
        eqroNewContractor: true,
        eqroProvisionMcoEqrOrRelatedActivities: true,
        eqroProvisionMcoNewOptionalActivity: true,
        eqroProvisionNewMcoEqrRelatedActivities: true,
        eqroProvisionChipEqrRelatedActivities: true,
        ...overrides,
    })

    const createValidEQROContract = (
        overrides?: Partial<ContractFormDataType>
    ): ContractType => {
        return {
            status: 'DRAFT',
            createdAt: new Date(),
            updatedAt: new Date(),
            id: '88a54ccd-a36d-494d-a386-8ecf8b7438e6',
            stateCode: 'FL',
            stateNumber: 5,
            contractSubmissionType: 'EQRO',
            reviewStatus: 'UNDER_REVIEW',
            consolidatedStatus: 'DRAFT',
            mccrsID: undefined,
            revisions: [],
            draftRevision: {
                id: 'e5bccaa3-d91c-499a-9f2f-c6ce8dbf8a5f',
                submitInfo: undefined,
                unlockInfo: undefined,
                contract: {
                    id: '88a54ccd-a36d-494d-a386-8ecf8b7438e6',
                    stateCode: 'FL',
                    stateNumber: 5,
                    contractSubmissionType: 'EQRO',
                },
                createdAt: new Date(11 / 27 / 2023),
                updatedAt: new Date(11 / 27 / 2023),
                formData: {
                    ...baseCurrentFormData({
                        // EQRO-specific fields for BASE + MEDICAID + MCO
                        eqroNewContractor: true,
                        eqroProvisionMcoNewOptionalActivity: true,
                        eqroProvisionNewMcoEqrRelatedActivities: true,
                        ...overrides,
                    }),
                },
            },
            draftRates: [],
            packageSubmissions: [],
        }
    }

    it('allows procurement attestation for health plans but rejects it for EQRO', () => {
        const healthPlanResult = contractFormDataSchema.safeParse({
            ...mockSubmittableHealthPlanContract().draftRevision!.formData,
            procurementAttestation: true,
        })
        const eqroResult = eqroContractFormDataSchema.safeParse({
            ...baseCurrentFormData(),
            procurementAttestation: true,
        })

        expect(healthPlanResult.success).toBe(true)
        expect(eqroResult.success).toBe(false)

        if (eqroResult.success) {
            throw new Error(
                'Expected EQRO procurement attestation to be rejected'
            )
        }

        expect(eqroResult.error.issues).toContainEqual(
            expect.objectContaining({
                expected: 'undefined',
                code: 'invalid_type',
                path: ['procurementAttestation'],
                message: 'Invalid input: expected undefined, received boolean',
            })
        )
    })

    describe('validateEQROContractDraftRevisionInput', () => {
        it('Successfully validates EQRO data', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const stateCode = 'FL'
            const formData = {
                ...baseCurrentFormData(),
                contractDateStart: undefined,
                contractDateEnd: null,
                stateContacts: [
                    {
                        name: 'Bill',
                        titleRole: 'A Title',
                        email: '', // Accepts empty string because users can save as draft with incomplete data.
                    },
                ],
            }

            const expectedResult = {
                ...formData,
                contractDateEnd: undefined, // zod parsing preprocess nulls to undefined
            }

            const validatedFormData = must(
                validateEQROContractDraftRevisionInput(
                    formData,
                    stateCode,
                    postgresStore
                )
            )

            expect(validatedFormData).toEqual(expectedResult)
        })
        it('Returns error for invalid EQRO data', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const stateCode = 'FL'
            const base = baseCurrentFormData()
            const formData: ContractDraftRevisionFormDataInput = {
                ...base,
                contractDateStart: '2025-06-01',
                contractDateEnd: '2026-05-30',
                contractDocuments: base.contractDocuments.map((doc) => ({
                    ...doc,
                    dateAdded: doc.dateAdded?.toISOString(),
                })),
                supportingDocuments: base.supportingDocuments.map((doc) => ({
                    ...doc,
                    dateAdded: doc.dateAdded?.toISOString(),
                })),
                stateContacts: [
                    {
                        name: 'Bill',
                        titleRole: 'A Title',
                        email: 'abc123@gmail',
                    },
                ],
                programIDs: [
                    'imNotAValidProgramID',
                    '83d0e9d9-6592-439a-b46c-3235e8192fa0',
                ],
                dsnpContract: true,
                ilosDocuments: [],
                ilosRateDateStart: undefined,
                ilosRateDateEnd: undefined,
            }

            const validatedFormData = validateEQROContractDraftRevisionInput(
                formData,
                stateCode,
                postgresStore
            )

            if (!(validatedFormData instanceof Error)) {
                throw new Error(
                    'Unexpected error: Was expecting validateEQROContractDraftRevisionInput to return and error'
                )
            }

            // Expect invalid EQRO form fields
            expect(validatedFormData.issues[0]).toEqual(
                expect.objectContaining({
                    code: 'custom',
                    message:
                        'Program(s) in [imNotAValidProgramID,83d0e9d9-6592-439a-b46c-3235e8192fa0] are not valid FL programs',
                    path: ['programIDs'],
                })
            )

            expect(validatedFormData.issues[1]).toEqual(
                expect.objectContaining({
                    expected: 'undefined',
                    code: 'invalid_type',
                    path: ['dsnpContract'],
                    message:
                        'Invalid input: expected undefined, received boolean',
                })
            )

            expect(validatedFormData.issues[2]).toEqual(
                expect.objectContaining({
                    origin: 'string',
                    code: 'invalid_format',
                    format: 'email',
                    path: ['stateContacts', 0, 'email'],
                    message: 'Invalid email address',
                })
            )
        })
    })

    describe('parseAndUpdateEqroFields', () => {
        describe('when triggering questions have not changed', () => {
            it('returns form data unchanged', () => {
                const currentFormData = baseCurrentFormData()
                const updateFormData = baseCurrentFormData()

                const result = parseAndUpdateEqroFields(
                    currentFormData,
                    updateFormData
                )

                ALL_EQRO_FIELDS.forEach((field) => {
                    expect(result[field]).toBe(true)
                })
            })
        })

        describe('when contract type changes', () => {
            it('nullifies all EQRO fields', () => {
                const currentFormData = baseCurrentFormData({
                    contractType: 'BASE',
                })
                const updateFormData = baseCurrentFormData({
                    contractType: 'AMENDMENT',
                })

                const result = parseAndUpdateEqroFields(
                    currentFormData,
                    updateFormData
                )

                ALL_EQRO_FIELDS.forEach((field) => {
                    expect(result[field]).toBeNull()
                })
            })
        })

        describe('when population covered changes', () => {
            it('nullifies all EQRO fields when changing from MEDICAID to MEDICAID_AND_CHIP', () => {
                const currentFormData = baseCurrentFormData({
                    populationCovered: 'MEDICAID',
                })
                const updateFormData = baseCurrentFormData({
                    populationCovered: 'MEDICAID_AND_CHIP',
                })

                const result = parseAndUpdateEqroFields(
                    currentFormData,
                    updateFormData
                )

                ALL_EQRO_FIELDS.forEach((field) => {
                    expect(result[field]).toBeNull()
                })
            })

            it('nullifies all EQRO fields when changing from CHIP to MEDICAID', () => {
                const currentFormData = baseCurrentFormData({
                    populationCovered: 'CHIP',
                })
                const updateFormData = baseCurrentFormData({
                    populationCovered: 'MEDICAID',
                })

                const result = parseAndUpdateEqroFields(
                    currentFormData,
                    updateFormData
                )

                ALL_EQRO_FIELDS.forEach((field) => {
                    expect(result[field]).toBeNull()
                })
            })

            it('nullifies all EQRO fields when changing from MEDICAID_AND_CHIP to MEDICAID', () => {
                const currentFormData = baseCurrentFormData({
                    populationCovered: 'MEDICAID_AND_CHIP',
                })
                const updateFormData = baseCurrentFormData({
                    populationCovered: 'MEDICAID',
                })

                const result = parseAndUpdateEqroFields(
                    currentFormData,
                    updateFormData
                )

                ALL_EQRO_FIELDS.forEach((field) => {
                    expect(result[field]).toBeNull()
                })
            })

            it('does not nullify fields when changing from CHIP to MEDICAID_AND_CHIP', () => {
                const currentFormData = baseCurrentFormData({
                    populationCovered: 'CHIP',
                })
                const updateFormData = baseCurrentFormData({
                    populationCovered: 'MEDICAID_AND_CHIP',
                })

                const result = parseAndUpdateEqroFields(
                    currentFormData,
                    updateFormData
                )

                ALL_EQRO_FIELDS.forEach((field) => {
                    expect(result[field]).toBe(true)
                })
            })

            it('does not nullify fields when changing from MEDICAID_AND_CHIP to CHIP', () => {
                const currentFormData = baseCurrentFormData({
                    populationCovered: 'MEDICAID_AND_CHIP',
                })
                const updateFormData = baseCurrentFormData({
                    populationCovered: 'CHIP',
                })

                const result = parseAndUpdateEqroFields(
                    currentFormData,
                    updateFormData
                )

                ALL_EQRO_FIELDS.forEach((field) => {
                    expect(result[field]).toBe(true)
                })
            })
        })

        describe('when managed care entities changes', () => {
            it('nullifies all EQRO fields when MCO is added', () => {
                const currentFormData = baseCurrentFormData({
                    managedCareEntities: ['PIHP'],
                })
                const updateFormData = baseCurrentFormData({
                    managedCareEntities: ['PIHP', 'MCO'],
                })

                const result = parseAndUpdateEqroFields(
                    currentFormData,
                    updateFormData
                )

                ALL_EQRO_FIELDS.forEach((field) => {
                    expect(result[field]).toBeNull()
                })
            })

            it('nullifies all EQRO fields when MCO is removed', () => {
                const currentFormData = baseCurrentFormData({
                    managedCareEntities: ['MCO'],
                })
                const updateFormData = baseCurrentFormData({
                    managedCareEntities: ['PIHP'],
                })

                const result = parseAndUpdateEqroFields(
                    currentFormData,
                    updateFormData
                )

                ALL_EQRO_FIELDS.forEach((field) => {
                    expect(result[field]).toBeNull()
                })
            })

            it('does not nullify fields when entities are only reordered', () => {
                const currentFormData = baseCurrentFormData({
                    managedCareEntities: ['MCO', 'PIHP'],
                })
                const updateFormData = baseCurrentFormData({
                    managedCareEntities: ['PIHP', 'MCO', 'PCCM'],
                })

                const result = parseAndUpdateEqroFields(
                    currentFormData,
                    updateFormData
                )

                ALL_EQRO_FIELDS.forEach((field) => {
                    expect(result[field]).toBe(true)
                })
            })
        })

        it('nullifies all EQRO fields when multiple triggering questions change', () => {
            const currentFormData = baseCurrentFormData({
                contractType: 'BASE',
                populationCovered: 'MEDICAID',
                managedCareEntities: ['MCO'],
            })
            const updateFormData = baseCurrentFormData({
                contractType: 'AMENDMENT',
                populationCovered: 'CHIP',
                managedCareEntities: ['PIHP'],
            })

            const result = parseAndUpdateEqroFields(
                currentFormData,
                updateFormData
            )

            ALL_EQRO_FIELDS.forEach((field) => {
                expect(result[field]).toBeNull()
            })
        })
    })

    describe('parseAndUpdateChipOnlyFields', () => {
        it('clears dsnpContract for CHIP-only submissions when chip automation is enabled', () => {
            const result = parseAndUpdateChipOnlyFields(
                {
                    ...baseCurrentFormData({
                        populationCovered: 'CHIP',
                        dsnpContract: true,
                    }),
                },
                { 'chip-submission-automation': true }
            )

            expect(result.dsnpContract).toBeUndefined()
        })

        it('preserves dsnpContract when chip automation is disabled', () => {
            const result = parseAndUpdateChipOnlyFields(
                {
                    ...baseCurrentFormData({
                        populationCovered: 'CHIP',
                        dsnpContract: true,
                    }),
                },
                { 'chip-submission-automation': false }
            )

            expect(result.dsnpContract).toBe(true)
        })
    })

    describe('parseEQROContract', () => {
        it('only requires complete state contacts when the contact model flag is on', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const contract = createValidEQROContract()
            contract.draftRevision!.formData.stateContacts[0].familyName =
                undefined

            const parsedWithFlag = parseEQROContract(
                contract,
                'FL',
                postgresStore,
                { 'contact-data-model-update': true }
            )

            if (!(parsedWithFlag instanceof z.ZodError)) {
                throw new Error(
                    'Expected parseEQROContract to return a ZodError'
                )
            }
            expect(parsedWithFlag.issues).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        path: [
                            'draftRevision',
                            'formData',
                            'stateContacts',
                            0,
                            'familyName',
                        ],
                    }),
                ])
            )
        })

        it('should succeed if valid EQRO contract', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const stateCode = 'FL'
            const contract = createValidEQROContract()

            const parsedContract = parseEQROContract(
                contract,
                stateCode,
                postgresStore
            )

            expect(parsedContract).toEqual(contract)
        })

        it('should return an error if EQRO contract has rates', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const stateCode = 'FL'
            const contract = createValidEQROContract()

            // Add a rate to the contract (should fail)
            contract.draftRates = [
                {
                    id: '6ab1b4c0-f9d2-4567-958a-3123e98328eb',
                    createdAt: new Date(),
                    updatedAt: new Date(),
                    status: 'DRAFT',
                    reviewStatus: 'UNDER_REVIEW',
                    consolidatedStatus: 'DRAFT',
                    stateCode: 'FL',
                    stateNumber: 5,
                    parentContractID: contract.id,
                    packageSubmissions: [],
                    draftRevision: undefined,
                    revisions: [],
                },
            ]

            const parsedContract = parseEQROContract(
                contract,
                stateCode,
                postgresStore
            )

            if (!(parsedContract instanceof Error)) {
                throw new Error('Expected parseEQROContract to return an error')
            }

            const errMessages = parsedContract.issues.map((err) => err.message)
            expect(errMessages[0]).toContain(
                'EQRO submission cannot contain rates'
            )
        })

        it('should return an error if submissionType is not CONTRACT_ONLY', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const stateCode = 'FL'
            const contract = createValidEQROContract()

            // Change submission type (should fail schema validation)
            contract.draftRevision!.formData.submissionType =
                'CONTRACT_AND_RATES'

            const parsedContract = parseEQROContract(
                contract,
                stateCode,
                postgresStore
            )

            if (!(parsedContract instanceof Error)) {
                throw new Error('Expected parseEQROContract to return an error')
            }

            const errMessages = parsedContract.issues.map((err) => err.message)
            expect(errMessages[0]).toContain(
                'Invalid input: expected "CONTRACT_ONLY"'
            )
        })

        it('should return an error if BASE + MEDICAID + MCO missing required EQRO fields', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const stateCode = 'FL'
            const contract = createValidEQROContract()

            // Remove required EQRO fields
            contract.draftRevision!.formData.eqroNewContractor = undefined
            contract.draftRevision!.formData.eqroProvisionMcoNewOptionalActivity =
                undefined
            contract.draftRevision!.formData.eqroProvisionNewMcoEqrRelatedActivities =
                undefined

            const parsedContract = parseEQROContract(
                contract,
                stateCode,
                postgresStore
            )

            if (!(parsedContract instanceof Error)) {
                throw new Error('Expected parseEQROContract to return an error')
            }

            const errMessages = parsedContract.issues.map((err) => err.message)
            expect(errMessages[0]).toContain(
                'is required for BASE contracts with MEDICAID population & MCO entity'
            )
        })

        it('should return an error if BASE + CHIP + MCO missing required EQRO fields', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const stateCode = 'FL'
            const contract = createValidEQROContract()

            // Change to CHIP population
            contract.draftRevision!.formData.populationCovered = 'CHIP'
            // CHIP + MCO requires all these fields
            contract.draftRevision!.formData.eqroNewContractor = undefined
            contract.draftRevision!.formData.eqroProvisionMcoNewOptionalActivity =
                undefined
            contract.draftRevision!.formData.eqroProvisionNewMcoEqrRelatedActivities =
                undefined
            contract.draftRevision!.formData.eqroProvisionChipEqrRelatedActivities =
                undefined

            const parsedContract = parseEQROContract(
                contract,
                stateCode,
                postgresStore
            )

            if (!(parsedContract instanceof Error)) {
                throw new Error('Expected parseEQROContract to return an error')
            }

            const errMessages = parsedContract.issues.map((err) => err.message)
            expect(errMessages[0]).toContain(
                'BASE contracts with CHIP population & MCO entity'
            )
        })

        it('should return an error if BASE + CHIP + no MCO missing required EQRO fields', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const stateCode = 'FL'
            const contract = createValidEQROContract()

            // Change to CHIP population and remove MCO
            contract.draftRevision!.formData.populationCovered = 'CHIP'
            contract.draftRevision!.formData.managedCareEntities = ['PIHP']
            contract.draftRevision!.formData.eqroProvisionChipEqrRelatedActivities =
                undefined

            const parsedContract = parseEQROContract(
                contract,
                stateCode,
                postgresStore
            )

            if (!(parsedContract instanceof Error)) {
                throw new Error('Expected parseEQROContract to return an error')
            }

            const errMessages = parsedContract.issues.map((err) => err.message)
            expect(errMessages[0]).toContain(
                'eqroProvisionChipEqrRelatedActivities is required for BASE contracts with CHIP population & no MCO entity'
            )
        })

        it('should return an error if AMENDMENT + CHIP + MCO missing required EQRO fields', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const stateCode = 'FL'
            const contract = createValidEQROContract()

            // Change to AMENDMENT with CHIP + MCO
            contract.draftRevision!.formData.contractType = 'AMENDMENT'
            contract.draftRevision!.formData.populationCovered =
                'MEDICAID_AND_CHIP'
            contract.draftRevision!.formData.eqroProvisionMcoEqrOrRelatedActivities =
                undefined
            contract.draftRevision!.formData.eqroProvisionChipEqrRelatedActivities =
                undefined

            const parsedContract = parseEQROContract(
                contract,
                stateCode,
                postgresStore
            )

            if (!(parsedContract instanceof Error)) {
                throw new Error('Expected parseEQROContract to return an error')
            }

            const errMessages = parsedContract.issues.map((err) => err.message)
            expect(errMessages[0]).toContain(
                'AMENDMENT contracts with CHIP population & MCO entity'
            )
        })

        it('should return an error if AMENDMENT + conditional fields missing', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const stateCode = 'FL'
            const contract = createValidEQROContract({
                contractType: 'AMENDMENT', // AMENDMENT with MEDICAID + MCO
                populationCovered: 'MEDICAID',
                eqroProvisionMcoEqrOrRelatedActivities: true, // When eqroProvisionMcoEqrOrRelatedActivities is true, additional fields are required
                eqroProvisionMcoNewOptionalActivity: undefined,
                eqroProvisionNewMcoEqrRelatedActivities: undefined,
            })

            const parsedContract = parseEQROContract(
                contract,
                stateCode,
                postgresStore
            )

            if (!(parsedContract instanceof Error)) {
                throw new Error('Expected parseEQROContract to return an error')
            }

            const errMessages = parsedContract.issues.map((err) => err.message)
            expect(errMessages[0]).toContain(
                'eqroProvisionMcoNewOptionalActivity is required for AMENDMENT contracts where eqroProvisionMcoEqrOrRelatedActivities is true'
            )
        })

        it('should return an error if invalid program IDs', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const stateCode = 'FL'
            const contract = createValidEQROContract({
                programIDs: ['fake-program-id', 'another-fake-id'], // Add invalid program ID
            })

            const parsedContract = parseEQROContract(
                contract,
                stateCode,
                postgresStore
            )

            if (!(parsedContract instanceof Error)) {
                throw new Error('Expected parseEQROContract to return an error')
            }

            const errMessages = parsedContract.issues.map((err) => err.message)
            expect(errMessages[0]).toContain(
                'Program(s) in [fake-program-id,another-fake-id] are not valid FL programs'
            )
        })

        it('should return an error if contract execution status is omitted', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const contract = createValidEQROContract({
                contractExecutionStatus: undefined,
            })

            const parsedContract = parseEQROContract(
                contract,
                'FL',
                postgresStore
            )

            expect(parsedContract).toBeInstanceOf(z.ZodError)
            if (!(parsedContract instanceof z.ZodError)) {
                throw new Error('Expected parseEQROContract to return an error')
            }

            expect(parsedContract.issues).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        path: [
                            'draftRevision',
                            'formData',
                            'contractExecutionStatus',
                        ],
                    }),
                ])
            )
        })

        it('should succeed with other optional fields omitted', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const stateCode = 'FL'
            const contract = createValidEQROContract({
                // Ensure optional fields are not set
                federalAuthorities: [],
                riskBasedContract: undefined,
                modifiedBenefitsProvided: undefined,
                modifiedGeoAreaServed: undefined,
                modifiedRiskSharingStrategy: undefined,
            })

            const parsedContract = parseEQROContract(
                contract,
                stateCode,
                postgresStore
            )

            if (parsedContract instanceof Error) {
                throw new Error(
                    `Expected parseEQROContract to succeed but got error: ${parsedContract.message}`
                )
            }

            expect(parsedContract).toEqual(contract)
        })

        it('should return an error if a submitted programID is deprecated', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const kyPrograms = must(findStatePrograms('KY'))
            const deprecatedProgram = kyPrograms.find((p) => p.isDeprecated)
            if (!deprecatedProgram) {
                throw new Error(
                    'Test setup error: expected KY to have at least one deprecated program in statePrograms.json'
                )
            }
            const contract = createValidEQROContract({
                programIDs: [deprecatedProgram.id],
            })

            const parsedContract = parseEQROContract(
                contract,
                'KY',
                postgresStore
            )

            if (!(parsedContract instanceof Error)) {
                throw new Error('Expected parseEQROContract to return an error')
            }

            const errMessages = parsedContract.issues.map((err) => err.message)
            expect(
                errMessages.some((m) =>
                    m.includes('Submission contains deprecated program(s)')
                )
            ).toBe(true)
        })
    })
})

describe('ILOS parsing and validation', () => {
    const expectZodError = (result: unknown, label: string): z.ZodError => {
        if (!(result instanceof z.ZodError)) {
            throw new Error(`Expected ${label} to return a ZodError`)
        }
        return result
    }

    describe('ilosContractFormDataSchema', () => {
        it('blanks health plan and EQRO only fields and defaults ILOS lists', () => {
            const result = ilosContractFormDataSchema.safeParse({
                programIDs: [defaultFloridaProgram().id],
                submissionType: 'CONTRACT_AND_RATES',
                submissionDescription: 'draft',
                contractType: 'BASE',
                stateContacts: [],
                populationCovered: null,
                contractDateStart: null,
                eqroNewContractor: null,
            })

            if (!result.success) {
                throw new Error(z.prettifyError(result.error))
            }

            expect(result.data).toEqual({
                programIDs: [defaultFloridaProgram().id],
                submissionType: 'CONTRACT_AND_RATES',
                submissionDescription: 'draft',
                contractType: 'BASE',
                stateContacts: [],
                contractDocuments: [],
                supportingDocuments: [],
                managedCareEntities: [],
                federalAuthorities: [],
                ilosDocuments: [],
                ilosExternalRates: [],
            })
        })

        it.each([
            ['populationCovered', 'MEDICAID'],
            ['riskBasedContract', true],
            ['contractExecutionStatus', 'EXECUTED'],
            ['contractDateStart', new Date('2025-01-01')],
            ['modifiedBenefitsProvided', true],
            ['inLieuServicesAndSettings', true],
            ['statutoryRegulatoryAttestation', true],
            ['procurementAttestation', true],
            ['eqroNewContractor', true],
        ])('rejects the non-ILOS field %s when it is set', (field, value) => {
            const result = ilosContractFormDataSchema.safeParse({
                ...mockILOSContractFormData(),
                [field]: value,
            })

            expect(result.success).toBe(false)
            if (result.success) {
                throw new Error(`Expected ${field} to be rejected`)
            }
            expect(result.error.issues).toContainEqual(
                expect.objectContaining({
                    expected: 'undefined',
                    code: 'invalid_type',
                    path: [field],
                })
            )
        })

        it.each([
            ['contractDocuments', [mockILOSDocument('contract')]],
            ['supportingDocuments', [mockILOSDocument('supporting')]],
            ['managedCareEntities', ['MCO']],
            ['federalAuthorities', ['STATE_PLAN']],
        ])(
            'rejects the health plan list %s when it has entries',
            (field, value) => {
                const result = ilosContractFormDataSchema.safeParse({
                    ...mockILOSContractFormData(),
                    [field]: value,
                })

                expect(result.success).toBe(false)
                if (result.success) {
                    throw new Error(`Expected ${field} to be rejected`)
                }
                expect(result.error.issues).toContainEqual(
                    expect.objectContaining({
                        code: 'too_big',
                        maximum: 0,
                        path: [field],
                    })
                )
            }
        )

        it.each([
            ['submissionType', 'CONTRACT_ONLY', 'CONTRACT_AND_RATES'],
            ['contractType', 'AMENDMENT', 'BASE'],
        ])(
            'rejects %s when it is not the prefilled ILOS value',
            (field, value, expected) => {
                const result = ilosContractFormDataSchema.safeParse({
                    ...mockILOSContractFormData(),
                    [field]: value,
                })

                expect(result.success).toBe(false)
                if (result.success) {
                    throw new Error(`Expected ${field} to be rejected`)
                }
                expect(result.error.issues).toContainEqual(
                    expect.objectContaining({
                        code: 'invalid_value',
                        values: [expected],
                        path: [field],
                    })
                )
            }
        )

        it('accepts an external rate with no control name or dates in a draft', () => {
            const result = ilosContractFormDataSchema.safeParse({
                ...mockILOSContractFormData(),
                ilosExternalRates: [{ id: uuidv4(), position: 1 }],
            })

            expect(result.success).toBe(true)
        })

        it.each([
            ['ilosRateDateStart', new Date('2025-01-01'), 'invalid_type'],
            ['ilosRateDateEnd', new Date('2025-12-31'), 'invalid_type'],
            ['ilosDocuments', [mockILOSDocument('ilosReport1')], 'too_big'],
            ['ilosExternalRates', [{ position: 1 }], 'too_big'],
        ])(
            'health plan update schema rejects the ILOS field %s when set',
            (field, value, code) => {
                const result = updateDraftContractFormDataSchema.safeParse({
                    ...mockSubmittableHealthPlanContract().draftRevision!
                        .formData,
                    [field]: value,
                })

                expect(result.success).toBe(false)
                if (result.success) {
                    throw new Error(
                        `Expected health plan update schema to reject ${field}`
                    )
                }
                expect(result.error.issues).toContainEqual(
                    expect.objectContaining({ code, path: [field] })
                )
            }
        )

        it.each([
            ['ilosDocuments', [mockILOSDocument('ilosReport1')]],
            ['ilosExternalRates', [{ position: 1 }]],
        ])(
            'EQRO schema rejects the ILOS list %s when it has entries',
            (field, value) => {
                const eqroResult = eqroContractFormDataSchema.safeParse({
                    ...mockSubmittableHealthPlanContract().draftRevision!
                        .formData,
                    [field]: value,
                })

                expect(eqroResult.success).toBe(false)
                if (eqroResult.success) {
                    throw new Error(`Expected EQRO to reject ${field}`)
                }
                expect(eqroResult.error.issues).toContainEqual(
                    expect.objectContaining({
                        code: 'too_big',
                        maximum: 0,
                        path: [field],
                    })
                )
            }
        )

        it.each([
            ['ilosRateDateStart', new Date('2025-01-01')],
            ['ilosRateDateEnd', new Date('2025-12-31')],
        ])('EQRO schema rejects %s when it is set', (field, value) => {
            const eqroResult = eqroContractFormDataSchema.safeParse({
                ...mockSubmittableHealthPlanContract().draftRevision!.formData,
                [field]: value,
            })

            expect(eqroResult.success).toBe(false)
            if (eqroResult.success) {
                throw new Error(`Expected EQRO to reject ${field}`)
            }
            expect(eqroResult.error.issues).toContainEqual(
                expect.objectContaining({
                    expected: 'undefined',
                    code: 'invalid_type',
                    path: [field],
                })
            )
        })

        it.each([
            ['contractFormDataSchema', contractFormDataSchema],
            ['eqroContractFormDataSchema', eqroContractFormDataSchema],
        ])(
            '%s defaults the ILOS lists to [] when they are omitted',
            (_name, schema) => {
                // Minimal form data that both schemas accept, with no ILOS keys.
                const formDataWithoutILOSLists = {
                    programIDs: [defaultFloridaProgram().id],
                    populationCovered: 'MEDICAID',
                    submissionType: 'CONTRACT_ONLY',
                    submissionDescription: 'draft',
                    contractType: 'BASE',
                    stateContacts: [],
                    contractDocuments: [],
                    supportingDocuments: [],
                    managedCareEntities: [],
                    federalAuthorities: [],
                }

                const result = schema.safeParse(formDataWithoutILOSLists)

                if (!result.success) {
                    throw new Error(z.prettifyError(result.error))
                }
                expect(result.data).toEqual({
                    ...formDataWithoutILOSLists,
                    ilosDocuments: [],
                    ilosExternalRates: [],
                })
            }
        )

        it('health plan schema keeps ILOS list entries so ILOS revisions parse through it', () => {
            const result = contractFormDataSchema.safeParse({
                ...mockSubmittableHealthPlanContract().draftRevision!.formData,
                ilosDocuments: [mockILOSDocument('ilosReport1')],
            })

            expect(result.success).toBe(true)
        })
    })

    describe('validateILOSContractDraftRevisionInput', () => {
        it('validates incomplete ILOS draft data', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const formData = {
                ...mockILOSContractFormData(),
                ilosDocuments: [],
                stateContacts: [
                    {
                        name: 'Bill',
                        titleRole: 'A Title',
                        email: '', // Accepts empty string because users can save as draft with incomplete data.
                    },
                ],
                ilosExternalRates: [
                    {
                        id: uuidv4(),
                        rateControlName: 'FL-RATE-002',
                        position: 1,
                    },
                ],
            }

            const validatedFormData = must(
                validateILOSContractDraftRevisionInput(
                    formData,
                    'FL',
                    postgresStore
                )
            )

            expect(validatedFormData).toEqual({
                ...formData,
            })
        })

        it('returns an error for a program that does not belong to the state', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const formData = mockILOSContractFormData({
                programIDs: ['not-a-real-program'],
            })

            const result = expectZodError(
                validateILOSContractDraftRevisionInput(
                    formData,
                    'FL',
                    postgresStore
                ),
                'validateILOSContractDraftRevisionInput'
            )

            expect(result.issues).toContainEqual(
                expect.objectContaining({ path: ['programIDs'] })
            )
        })
    })

    describe('parseILOSContract', () => {
        it('succeeds for a complete ILOS submission with a linked rate and an external rate', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const contract = mockDraftILOSContract()

            const parsedContract = parseILOSContract(
                contract,
                'FL',
                postgresStore
            )

            expect(parsedContract).toEqual(contract)
        })

        it('succeeds when a linked rate parent health plan revision is in a package submission', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const contract = mockDraftILOSContract()
            const ilosRevision = contract.draftRevision!
            // When the health plan contract that owns the linked rate resubmits, its
            // revision lands in the ILOS package's submittedRevisions.
            const healthPlanRevision =
                mockSubmittableHealthPlanContract().draftRevision!
            const submitInfo = {
                updatedAt: new Date('2024-06-15'),
                updatedBy: {
                    email: 'state@example.com',
                    role: 'STATE_USER' as const,
                    givenName: 'State',
                    familyName: 'User',
                },
                updatedReason: 'Initial submission',
            }
            contract.packageSubmissions = [
                {
                    submitInfo,
                    submittedRevisions: [healthPlanRevision, ilosRevision],
                    contractRevision: ilosRevision,
                    rateRevisions: [],
                },
            ]

            const parsedContract = parseILOSContract(
                contract,
                'FL',
                postgresStore
            )

            expect(parsedContract).toEqual(contract)
        })

        it('only requires complete state contacts when the contact model flag is on', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const contract = mockDraftILOSContract()
            contract.draftRevision!.formData.stateContacts[0].familyName =
                undefined

            const parsedWithoutFlag = parseILOSContract(
                contract,
                'FL',
                postgresStore
            )
            expect(parsedWithoutFlag).toEqual(contract)

            const parsedWithFlag = expectZodError(
                parseILOSContract(contract, 'FL', postgresStore, {
                    'contact-data-model-update': true,
                }),
                'parseILOSContract'
            )
            expect(parsedWithFlag.issues).toContainEqual(
                expect.objectContaining({
                    path: [
                        'draftRevision',
                        'formData',
                        'stateContacts',
                        0,
                        'familyName',
                    ],
                })
            )
        })

        it.each([
            {
                description: 'ilosDocuments is empty',
                overrides: { ilosDocuments: [] },
                path: ['draftRevision', 'formData', 'ilosDocuments'],
            },
            {
                description: 'stateContacts is empty',
                overrides: { stateContacts: [] },
                path: ['draftRevision', 'formData', 'stateContacts'],
            },
            {
                description: 'ilosRateDateStart is missing',
                overrides: { ilosRateDateStart: undefined },
                path: ['draftRevision', 'formData', 'ilosRateDateStart'],
            },
            {
                description: 'ilosRateDateEnd is missing',
                overrides: { ilosRateDateEnd: undefined },
                path: ['draftRevision', 'formData', 'ilosRateDateEnd'],
            },
            {
                description: 'submissionType is CONTRACT_ONLY',
                overrides: { submissionType: 'CONTRACT_ONLY' as const },
                path: ['draftRevision', 'formData', 'submissionType'],
            },
            {
                description: 'an external rate is missing its start date',
                overrides: {
                    ilosExternalRates: [
                        {
                            id: uuidv4(),
                            rateControlName: 'FL-RATE-001',
                            rateDateEnd: new Date('2025-12-31'),
                            position: 1,
                        },
                    ],
                },
                path: [
                    'draftRevision',
                    'formData',
                    'ilosExternalRates',
                    0,
                    'rateDateStart',
                ],
            },
            {
                description: 'an external rate is missing its end date',
                overrides: {
                    ilosExternalRates: [
                        {
                            id: uuidv4(),
                            rateControlName: 'FL-RATE-001',
                            rateDateStart: new Date('2025-01-01'),
                            position: 1,
                        },
                    ],
                },
                path: [
                    'draftRevision',
                    'formData',
                    'ilosExternalRates',
                    0,
                    'rateDateEnd',
                ],
            },
        ])(
            'returns an error when $description',
            async ({ overrides, path }) => {
                const prismaClient = await sharedTestPrismaClient()
                const postgresStore = NewPostgresStore(prismaClient)
                const contract = mockDraftILOSContract(overrides)

                const parsedContract = expectZodError(
                    parseILOSContract(contract, 'FL', postgresStore),
                    'parseILOSContract'
                )

                expect(parsedContract.issues).toContainEqual(
                    expect.objectContaining({ path })
                )
            }
        )

        it('accepts an external rate without a control name', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const contract = mockDraftILOSContract({
                ilosExternalRates: [
                    {
                        id: uuidv4(),
                        rateDateStart: new Date('2025-01-01'),
                        rateDateEnd: new Date('2025-12-31'),
                        position: 1,
                    },
                ],
            })

            const parsedContract = parseILOSContract(
                contract,
                'FL',
                postgresStore
            )

            expect(parsedContract).toEqual(contract)
        })

        it('returns an error when a rate is parented to the ILOS submission', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const contract = mockDraftILOSContract()
            contract.draftRates = [mockILOSLinkedRate(contract.id)]

            const parsedContract = expectZodError(
                parseILOSContract(contract, 'FL', postgresStore),
                'parseILOSContract'
            )

            const errMessages = parsedContract.issues.map((err) => err.message)
            expect(errMessages).toContain(
                'ILOS submission can only link existing rates, it cannot contain its own rates'
            )
        })

        const externalRate = {
            id: uuidv4(),
            rateControlName: 'FL-RATE-001',
            rateDateStart: new Date('2025-01-01'),
            rateDateEnd: new Date('2025-12-31'),
            position: 1,
        }

        it.each([
            {
                description: 'only a linked rate',
                externalRates: [],
                draftRates: [mockILOSLinkedRate(uuidv4())],
            },
            {
                description: 'only an external rate',
                externalRates: [externalRate],
                draftRates: [],
            },
        ])(
            'succeeds when the submission has $description',
            async ({ externalRates, draftRates }) => {
                const prismaClient = await sharedTestPrismaClient()
                const postgresStore = NewPostgresStore(prismaClient)
                const contract = mockDraftILOSContract({
                    ilosExternalRates: externalRates,
                })
                contract.draftRates = draftRates

                const parsedContract = parseILOSContract(
                    contract,
                    'FL',
                    postgresStore
                )

                expect(parsedContract).toEqual(contract)
            }
        )

        it('returns an error when a linked rate is withdrawn', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const contract = mockDraftILOSContract()
            const withdrawnRate = mockILOSLinkedRate(uuidv4())
            withdrawnRate.consolidatedStatus = 'WITHDRAWN'
            contract.draftRates = [withdrawnRate]

            const parsedContract = expectZodError(
                parseILOSContract(contract, 'FL', postgresStore),
                'parseILOSContract'
            )

            const errMessages = parsedContract.issues.map((err) => err.message)
            expect(errMessages).toContain(
                `ILOS submission cannot link a withdrawn rate. Rate id: ${withdrawnRate.id}`
            )
        })

        it('returns an error when no rate is associated', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const contract = mockDraftILOSContract({
                ilosExternalRates: [],
            })
            contract.draftRates = []

            const parsedContract = expectZodError(
                parseILOSContract(contract, 'FL', postgresStore),
                'parseILOSContract'
            )

            const errMessages = parsedContract.issues.map((err) => err.message)
            expect(errMessages).toContain(
                'ILOS submission must have at least one linked or external rate'
            )
        })

        it('returns an error when a program is deprecated', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const deprecatedProgram = must(findStatePrograms('KY')).find(
                (program) => program.isDeprecated
            )
            if (!deprecatedProgram) {
                throw new Error(
                    'Test setup error: expected KY to have at least one deprecated program in statePrograms.json'
                )
            }
            const contract = mockDraftILOSContract({
                programIDs: [deprecatedProgram.id],
            })

            const parsedContract = expectZodError(
                parseILOSContract(contract, 'KY', postgresStore),
                'parseILOSContract'
            )

            const errMessages = parsedContract.issues.map((err) => err.message)
            expect(
                errMessages.some((m) =>
                    m.includes('Submission contains deprecated program(s)')
                )
            ).toBe(true)
        })

        it('rejects a health plan contract', async () => {
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)
            const contract = mockSubmittableHealthPlanContract()

            const parsedContract = expectZodError(
                parseILOSContract(contract, 'KY', postgresStore),
                'parseILOSContract'
            )

            expect(parsedContract.issues).toContainEqual(
                expect.objectContaining({ path: ['contractSubmissionType'] })
            )
        })
    })
})

describe('eqroValidationAndReviewDetermination', () => {
    const defaultFormData = (
        overrides?: Partial<ContractFormData>
    ): ContractFormData => ({
        programIDs: ['abbdf9b0-c49e-4c4c-bb6f-040cb7b51cce'], //MN state program
        populationCovered: 'MEDICAID_AND_CHIP',
        submissionType: 'CONTRACT_ONLY',
        submissionDescription: 'Test',
        stateContacts: [
            {
                name: 'test name',
                email: 'test@example.com',
                titleRole: 'title',
            },
        ],
        supportingDocuments: [
            {
                s3URL: 's3://bucketname/key/contractsupporting1.pdf',
                sha256: 'fakesha',
                name: 'contractSupporting1.pdf',
            },
        ],
        contractType: 'BASE',
        contractDocuments: [
            {
                s3URL: 's3://bucketname/key/contract.pdf',
                sha256: 'fakesha',
                name: 'contract.pdf',
            },
        ],
        contractDateStart: '2024-05-04',
        contractDateEnd: '2025-05-04',
        managedCareEntities: ['MCO'],
        federalAuthorities: [],
        eqroNewContractor: true,
        eqroProvisionMcoNewOptionalActivity: true,
        eqroProvisionNewMcoEqrRelatedActivities: false,
        eqroProvisionChipEqrRelatedActivities: null,
        eqroProvisionMcoEqrOrRelatedActivities: null,
        ilosDocuments: [],
        ilosExternalRates: [],
        ...overrides,
    })

    const eqroBaseContractTestData: {
        formData: ContractFormData
        testDescription: string
        expectedResult: boolean
    }[] = [
        {
            formData: {
                ...defaultFormData(),
                contractType: 'BASE',
                populationCovered: 'MEDICAID_AND_CHIP',
                managedCareEntities: ['MCO'],
                eqroNewContractor: true,
                eqroProvisionMcoNewOptionalActivity: true,
                eqroProvisionNewMcoEqrRelatedActivities: true,
                eqroProvisionChipEqrRelatedActivities: false,
            },
            expectedResult: true,
            testDescription:
                'Subject to review when three of three review questions answered yes.',
        },
        {
            formData: {
                ...defaultFormData(),
                contractType: 'BASE',
                populationCovered: 'MEDICAID',
                managedCareEntities: ['MCO'],
                eqroNewContractor: false,
                eqroProvisionMcoNewOptionalActivity: false,
                eqroProvisionNewMcoEqrRelatedActivities: true,
            },
            expectedResult: true,
            testDescription:
                'Subject to review when one of three review questions answered yes.',
        },
        {
            formData: {
                ...defaultFormData(),
                contractType: 'BASE',
                populationCovered: 'CHIP',
                managedCareEntities: ['MCO'],
                eqroNewContractor: false,
                eqroProvisionMcoNewOptionalActivity: false,
                eqroProvisionNewMcoEqrRelatedActivities: false,
                eqroProvisionChipEqrRelatedActivities: true,
            },
            expectedResult: false,
            testDescription:
                'Not subject to review when none of the review questions are answered yes.',
        },
        {
            formData: {
                ...defaultFormData(),
                contractType: 'BASE',
                populationCovered: 'CHIP',
                managedCareEntities: ['PAHP'],
                eqroProvisionChipEqrRelatedActivities: true,
            },
            expectedResult: false,
            testDescription:
                'Not subject to review when none of the review questions are applicable.',
        },
    ]

    it.each(eqroBaseContractTestData)(
        'Base contract $testDescription',
        ({ formData, expectedResult }) => {
            expect(
                eqroValidationAndReviewDetermination('test-id', formData)
            ).toBe(expectedResult)
        }
    )

    const eqroAmendmentContractTestData: {
        formData: ContractFormData
        testDescription: string
        expectedResult: boolean
    }[] = [
        {
            formData: {
                ...defaultFormData(),
                contractType: 'AMENDMENT',
                populationCovered: 'MEDICAID_AND_CHIP',
                managedCareEntities: ['MCO'],
                eqroProvisionMcoEqrOrRelatedActivities: true,
                eqroProvisionMcoNewOptionalActivity: true,
                eqroProvisionNewMcoEqrRelatedActivities: true,
                eqroProvisionChipEqrRelatedActivities: false,
            },
            expectedResult: true,
            testDescription:
                'Subject to review when both review questions are answered yes.',
        },
        {
            formData: {
                ...defaultFormData(),
                contractType: 'AMENDMENT',
                populationCovered: 'MEDICAID',
                managedCareEntities: ['MCO'],
                eqroProvisionMcoEqrOrRelatedActivities: true,
                eqroProvisionMcoNewOptionalActivity: true,
                eqroProvisionNewMcoEqrRelatedActivities: false,
                eqroProvisionChipEqrRelatedActivities: false,
            },
            expectedResult: true,
            testDescription:
                'Subject to review when one of two review questions are answered yes.',
        },
        {
            formData: {
                ...defaultFormData(),
                contractType: 'AMENDMENT',
                populationCovered: 'MEDICAID_AND_CHIP',
                managedCareEntities: ['MCO'],
                eqroProvisionMcoEqrOrRelatedActivities: false,
                eqroProvisionMcoNewOptionalActivity: null,
                eqroProvisionNewMcoEqrRelatedActivities: null,
                eqroProvisionChipEqrRelatedActivities: false,
            },
            expectedResult: false,
            testDescription:
                'Not subject to review when triggering question is answered no.',
        },
        {
            formData: {
                ...defaultFormData(),
                contractType: 'AMENDMENT',
                populationCovered: 'MEDICAID_AND_CHIP',
                managedCareEntities: ['MCO'],
                eqroProvisionMcoEqrOrRelatedActivities: true,
                eqroProvisionMcoNewOptionalActivity: false,
                eqroProvisionNewMcoEqrRelatedActivities: false,
                eqroProvisionChipEqrRelatedActivities: false,
            },
            expectedResult: false,
            testDescription:
                'Not subject to review when none of review questions are answered yes',
        },
        {
            formData: {
                ...defaultFormData(),
                contractType: 'AMENDMENT',
                populationCovered: 'MEDICAID_AND_CHIP',
                managedCareEntities: ['PAHP'],
                eqroProvisionChipEqrRelatedActivities: false,
            },
            expectedResult: false,
            testDescription:
                'Not subject to review when review questions are not applicable',
        },
    ]

    it.each(eqroAmendmentContractTestData)(
        'Amendment contract $testDescription',
        ({ formData, expectedResult }) => {
            expect(
                eqroValidationAndReviewDetermination('test-id', formData)
            ).toBe(expectedResult)
        }
    )
})

describe('Enrollment Broker parsing and validation', () => {
    const ebFormData = (
        overrides?: Partial<ContractFormDataType>
    ): ContractFormDataType => ({
        programIDs: [],
        managedCareEntities: [],
        federalAuthorities: [],
        submissionType: 'CONTRACT_ONLY',
        submissionDescription: 'EB submission',
        contractType: 'BASE',
        contractExecutionStatus: 'EXECUTED',
        contractDateStart: new Date('2026-01-01'),
        contractDateEnd: new Date('2026-12-31'),
        contractDocuments: [
            {
                name: 'contract.pdf',
                s3URL: s3DlUrl,
                sha256: 'fakesha',
            },
        ],
        supportingDocuments: [],
        stateContacts: [
            {
                givenName: 'State',
                familyName: 'Contact',
                titleRole: 'Manager',
                email: 'state@example.com',
            },
        ],
        ilosDocuments: [],
        ilosExternalRates: [],
        ebNewContractor: true,
        ebStateContractIdentifier: 'STATE-123',
        ebContractorID: 'eb-contractor-1',
        ...overrides,
    })

    const ebAmendmentFormData = (overrides?: Partial<ContractFormDataType>) =>
        ebFormData({
            contractType: 'AMENDMENT',
            ebNewContractor: false,
            ebAmendmentNumber: '2',
            ...overrides,
        })

    const ebContract = (formData: ContractFormDataType): ContractType => ({
        status: 'DRAFT',
        createdAt: new Date(),
        updatedAt: new Date(),
        id: '88a54ccd-a36d-494d-a386-8ecf8b7438e6',
        stateCode: 'FL',
        stateNumber: 5,
        contractSubmissionType: 'ENROLLMENT_BROKER',
        reviewStatus: 'UNDER_REVIEW',
        consolidatedStatus: 'DRAFT',
        revisions: [],
        draftRevision: {
            id: 'e5bccaa3-d91c-499a-9f2f-c6ce8dbf8a5f',
            contract: {
                id: '88a54ccd-a36d-494d-a386-8ecf8b7438e6',
                stateCode: 'FL',
                stateNumber: 5,
                contractSubmissionType: 'ENROLLMENT_BROKER',
            },
            createdAt: new Date(),
            updatedAt: new Date(),
            formData,
        },
        draftRates: [],
        packageSubmissions: [],
    })

    const parse = async (
        contract: ContractType,
        featureFlags?: Parameters<typeof parseEnrollmentBrokerContract>[3]
    ) =>
        parseEnrollmentBrokerContract(
            contract,
            'FL',
            NewPostgresStore(await sharedTestPrismaClient()),
            featureFlags
        )

    describe('submittableEBContractFormDataSchema', () => {
        it.each([
            ['base', ebFormData()],
            ['amendment', ebAmendmentFormData()],
        ])('accepts a complete EB %s', (_, formData) => {
            expect(
                submittableEBContractFormDataSchema.safeParse(formData).success
            ).toBe(true)
        })

        it.each([
            'ebNewContractor',
            'ebStateContractIdentifier',
            'ebContractorID',
            'contractExecutionStatus',
            'contractDateStart',
            'contractDateEnd',
        ] as const)('rejects missing %s', (field) => {
            const result = submittableEBContractFormDataSchema.safeParse(
                ebFormData({ [field]: undefined })
            )
            expect(result.success).toBe(false)
            expect(result.error?.issues[0].path).toEqual([field])
        })

        it.each(['contractDocuments', 'stateContacts'] as const)(
            'rejects empty %s',
            (field) => {
                const result = submittableEBContractFormDataSchema.safeParse(
                    ebFormData({ [field]: [] })
                )
                expect(result.success).toBe(false)
                expect(result.error?.issues[0].path).toEqual([field])
            }
        )

        it('rejects CONTRACT_AND_RATES', () => {
            expect(
                submittableEBContractFormDataSchema.safeParse(
                    ebFormData({ submissionType: 'CONTRACT_AND_RATES' })
                ).success
            ).toBe(false)
        })

        it.each([
            ['populationCovered', { populationCovered: 'MEDICAID' }],
            ['programIDs', { programIDs: ['some-program'] }],
            ['managedCareEntities', { managedCareEntities: ['MCO'] }],
            ['riskBasedContract', { riskBasedContract: true }],
        ] satisfies [string, Partial<ContractFormDataType>][])(
            'rejects not-collected field %s',
            (field, override) => {
                const result = submittableEBContractFormDataSchema.safeParse(
                    ebFormData(override)
                )
                expect(result.success).toBe(false)
                expect(result.error?.issues[0].path).toEqual([field])
            }
        )
    })

    describe('validateEBContractDraftRevisionInput', () => {
        it('accepts an incomplete draft and preprocesses nulls to undefined', () => {
            const formData = {
                ...ebFormData(),
                contractDateStart: undefined,
                contractDateEnd: null,
                contractExecutionStatus: null,
                contractDocuments: [],
                ebNewContractor: null,
                ebStateContractIdentifier: null,
                ebContractorID: undefined,
                stateContacts: [{ givenName: 'State', email: '' }],
            }

            expect(
                must(validateEBContractDraftRevisionInput(formData))
            ).toEqual({
                ...formData,
                contractDateEnd: undefined,
                contractExecutionStatus: undefined,
                ebNewContractor: undefined,
                ebStateContractIdentifier: undefined,
            })
        })

        it.each([
            ['populationCovered', { populationCovered: 'MEDICAID' }],
            ['programIDs', { programIDs: ['some-program'] }],
            ['managedCareEntities', { managedCareEntities: ['MCO'] }],
            ['riskBasedContract', { riskBasedContract: true }],
        ] satisfies [string, Partial<ContractFormDataType>][])(
            'rejects not-collected field %s',
            (field, override) => {
                const result = validateEBContractDraftRevisionInput(
                    ebFormData(override)
                )
                expect(result).toBeInstanceOf(z.ZodError)
                expect((result as z.ZodError).issues[0].path).toEqual([field])
            }
        )
    })

    describe('parseEnrollmentBrokerContract', () => {
        it.each([
            ['base', ebFormData()],
            ['amendment', ebAmendmentFormData()],
        ])('accepts a valid %s', async (_, formData) => {
            const contract = ebContract(formData)
            expect(await parse(contract)).toEqual(contract)
        })

        it('rejects rates', async () => {
            const contract = ebContract(ebFormData())
            contract.draftRates = [
                {
                    id: '6ab1b4c0-f9d2-4567-958a-3123e98328eb',
                    createdAt: new Date(),
                    updatedAt: new Date(),
                    status: 'DRAFT',
                    reviewStatus: 'UNDER_REVIEW',
                    consolidatedStatus: 'DRAFT',
                    stateCode: 'FL',
                    stateNumber: 5,
                    parentContractID: contract.id,
                    packageSubmissions: [],
                    draftRevision: undefined,
                    revisions: [],
                },
            ]

            const result = await parse(contract)
            expect(result).toBeInstanceOf(z.ZodError)
            expect(
                (result as z.ZodError).issues.map((i) => i.message)
            ).toContain('Enrollment Broker submission cannot contain rates')
        })

        it('rejects an amendment without an amendment number', async () => {
            const result = await parse(
                ebContract(
                    ebAmendmentFormData({ ebAmendmentNumber: undefined })
                )
            )
            expect(result).toBeInstanceOf(z.ZodError)
            expect((result as z.ZodError).issues.map((i) => i.message)).toEqual(
                [
                    'ebAmendmentNumber is required for Enrollment Broker amendments',
                ]
            )
        })

        it('rejects a new contractor on an amendment', async () => {
            const result = await parse(
                ebContract(ebAmendmentFormData({ ebNewContractor: true }))
            )
            expect(result).toBeInstanceOf(z.ZodError)
            expect((result as z.ZodError).issues.map((i) => i.message)).toEqual(
                ['contractType must be BASE when ebNewContractor is true']
            )
        })

        it('only requires complete state contacts when the contact model flag is on', async () => {
            const contract = ebContract(
                ebFormData({
                    stateContacts: [
                        {
                            givenName: 'State',
                            titleRole: 'Manager',
                            email: 'state@example.com',
                        },
                    ],
                })
            )

            expect(await parse(contract)).toEqual(contract)

            const result = await parse(contract, {
                'contact-data-model-update': true,
            })
            expect(result).toBeInstanceOf(z.ZodError)
            expect((result as z.ZodError).issues[0].path).toEqual([
                'draftRevision',
                'formData',
                'stateContacts',
                0,
                'familyName',
            ])
        })
    })

    describe('parseAndUpdateEbFields', () => {
        const dependentFields = {
            ebAmendmentNumber: '2',
            ebBaseContractInMCReview: true,
            ebPreviousAmendmentInMCReview: true,
            ebLinkedBaseContractID: 'base-id',
            ebLinkedPreviousAmendmentID: 'amendment-id',
        }

        it('leaves dependent fields alone when contractType is unchanged', () => {
            const result = parseAndUpdateEbFields(ebAmendmentFormData(), {
                ...ebAmendmentFormData(),
                ...dependentFields,
            })
            expect(result).toMatchObject(dependentFields)
        })

        it('nulls dependent fields when contractType changes', () => {
            const result = parseAndUpdateEbFields(ebFormData(), {
                ...ebAmendmentFormData(),
                ...dependentFields,
            })
            Object.keys(dependentFields).forEach((field) => {
                expect(result[field as keyof typeof dependentFields]).toBeNull()
            })
            expect(result.ebStateContractIdentifier).toBe('STATE-123')
        })
    })
})
