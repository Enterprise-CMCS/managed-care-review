import { v4 as uuidv4 } from 'uuid'
import { mockContractRevision } from '../../testHelpers/contractDataMocks'
import { mockRateRevision } from '../../testHelpers/rateDataMocks'
import {
    contractFormDataSchema,
    updateDraftContractFormDataSchema,
} from '../../domain-models/contractAndRates/formDataTypes'
import {
    getContractRateStatus,
    contractFormDataToDomainModel,
    rateFormDataToDomainModel,
} from './prismaSharedContractRateHelpers'
import { strippedRateRevisionToDomainModel } from './parseRateWithHistory'
import type { ContractRevisionTableWithFormData } from './prismaSharedContractRateHelpers'

describe('prismaToDomainModel', () => {
    describe('contractFormDataToDomainModel', () => {
        it.each([false, true])(
            'preserves joined contractor details when isDeprecated=%s',
            (isDeprecated) => {
                const contractor = {
                    id: '161a7110-e8fc-43d3-b859-8c75f4680a3b',
                    name: 'Selected contractor',
                    isDeprecated,
                }
                const revision = mockContractRevision(undefined, {
                    ebContractorID: contractor.id,
                    ebContractor: contractor,
                })
                const formData = contractFormDataSchema.parse(
                    contractFormDataToDomainModel(revision)
                )

                expect(formData.ebContractorID).toBe(contractor.id)
                expect(formData.ebContractor).toEqual(contractor)
                // Display data must not become an editable form answer.
                const input = updateDraftContractFormDataSchema.parse(formData)
                expect(input.ebContractorID).toBe(contractor.id)
                expect(input).not.toHaveProperty('ebContractor')
            }
        )

        it('omits contractor details when no contractor is selected', () => {
            const formData = contractFormDataToDomainModel(
                mockContractRevision()
            )
            expect(formData.ebContractorID).toBeUndefined()
            expect(formData.ebContractor).toBeUndefined()
        })

        it('correctly adds document categories to each document', () => {
            const contractRevision = mockContractRevision()

            const domainFormData =
                contractFormDataToDomainModel(contractRevision)

            expect(domainFormData).toEqual(
                expect.objectContaining({
                    supportingDocuments: expect.arrayContaining([
                        expect.objectContaining({
                            name: 'contract supporting doc',
                            s3URL: 's3://bucketname/key/test1',
                            sha256: '2342fwlkdmwvw',
                        }),
                        expect.objectContaining({
                            name: 'contract supporting doc 2',
                            s3URL: 's3://bucketname/key/test1',
                            sha256: '45662342fwlkdmwvw',
                        }),
                    ]),
                    contractDocuments: expect.arrayContaining([
                        expect.objectContaining({
                            name: 'contract doc',
                            s3URL: 's3://bucketname/key/test1',
                            sha256: '8984234fwlkdmwvw',
                        }),
                    ]),
                })
            )
        })

        it('applies the latest matching contract revision override', () => {
            const contractRevisionID = uuidv4()
            const contractRevision = mockContractRevision(undefined, {
                id: contractRevisionID,
                contractType: 'BASE',
                dsnpContract: false,
                revisionOverrides: [
                    {
                        id: uuidv4(),
                        createdAt: new Date(),
                        contractRevisionID,
                        contractType: 'AMENDMENT',
                        contractTypeOp: 'OVERRIDE',
                        dsnpContract: true,
                        dsnpContractOp: 'OVERRIDE',
                        contractDocuments: [],
                        supportingDocuments: [],
                    },
                ],
            })

            const domainFormData =
                contractFormDataToDomainModel(contractRevision)

            expect(domainFormData.contractType).toBe('AMENDMENT')
            expect(domainFormData.dsnpContract).toBe(true)
        })

        const ilosRows = {
            ilosRateDateStart: new Date('2025-01-01'),
            ilosRateDateEnd: new Date('2025-12-31'),
            ilosDocuments: [
                {
                    id: uuidv4(),
                    createdAt: new Date(),
                    updatedAt: new Date(),
                    position: 0,
                    name: 'ilos report',
                    s3URL: 's3://bucketname/key/ilosreport',
                    s3BucketName: 'bucketname',
                    s3Key: 'key/ilosreport',
                    sha256: 'ilosreportsha',
                    dateAdded: null,
                    contractRevisionID: 'rev',
                },
            ],
            ilosExternalRates: [
                {
                    id: uuidv4(),
                    createdAt: new Date(),
                    updatedAt: new Date(),
                    position: 2,
                    rateControlName: 'FL-RATE-001',
                    rateDateStart: new Date('2025-01-01'),
                    rateDateEnd: new Date('2025-12-31'),
                    contractRevisionID: 'rev',
                },
                {
                    id: uuidv4(),
                    createdAt: new Date(),
                    updatedAt: new Date(),
                    position: 3,
                    rateControlName: null,
                    rateDateStart: null,
                    rateDateEnd: null,
                    contractRevisionID: 'rev',
                },
            ],
        }

        it('maps ILOS columns and relations for an ILOS submission', () => {
            const contractRevision = mockContractRevision(
                { contractSubmissionType: 'ILOS' },
                ilosRows
            )

            const domainFormData =
                contractFormDataToDomainModel(contractRevision)

            expect(domainFormData.ilosRateDateStart).toEqual(
                new Date('2025-01-01')
            )
            expect(domainFormData.ilosRateDateEnd).toEqual(
                new Date('2025-12-31')
            )
            expect(domainFormData.ilosDocuments).toEqual([
                expect.objectContaining({
                    name: 'ilos report',
                    s3URL: 's3://bucketname/key/ilosreport',
                    s3BucketName: 'bucketname',
                    s3Key: 'key/ilosreport',
                    sha256: 'ilosreportsha',
                    dateAdded: undefined,
                }),
            ])
            expect(domainFormData.ilosExternalRates).toEqual([
                {
                    id: ilosRows.ilosExternalRates[0].id,
                    rateControlName: 'FL-RATE-001',
                    rateDateStart: new Date('2025-01-01'),
                    rateDateEnd: new Date('2025-12-31'),
                    position: 2,
                },
                {
                    id: ilosRows.ilosExternalRates[1].id,
                    rateControlName: undefined,
                    rateDateStart: undefined,
                    rateDateEnd: undefined,
                    position: 3,
                },
            ])
        })

        it.each(['HEALTH_PLAN', 'EQRO'] as const)(
            'keeps ILOS lists empty on a %s revision even when ILOS rows exist',
            (contractSubmissionType) => {
                const contractRevision = mockContractRevision(
                    { contractSubmissionType },
                    ilosRows
                )

                const domainFormData =
                    contractFormDataToDomainModel(contractRevision)

                expect(domainFormData).not.toHaveProperty('ilosRateDateStart')
                expect(domainFormData).not.toHaveProperty('ilosRateDateEnd')
                expect(domainFormData.ilosDocuments).toEqual([])
                expect(domainFormData.ilosExternalRates).toEqual([])
            }
        )
    })

    describe('rateFormDataToDomainModel', () => {
        it('applies rate Medicaid population revision overrides', () => {
            const rateRevisionID = uuidv4()
            const rateRevision = mockRateRevision(undefined, {
                id: rateRevisionID,
                rateMedicaidPopulations: ['MEDICAID_ONLY'],
                revisionOverrides: [
                    {
                        id: uuidv4(),
                        createdAt: new Date(),
                        rateRevisionID,
                        rateMedicaidPopulations: [
                            'MEDICARE_MEDICAID_WITH_DSNP',
                        ],
                        rateMedicaidPopulationsOp: 'OVERRIDE',
                        rateDocuments: [],
                        supportingDocuments: [],
                    },
                ],
            })

            const domainFormData = rateFormDataToDomainModel(rateRevision)

            expect(domainFormData.rateMedicaidPopulations).toEqual([
                'MEDICARE_MEDICAID_WITH_DSNP',
            ])
        })

        it('clears rate Medicaid population overrides in stripped reads', () => {
            const rateRevisionID = uuidv4()
            const rateRevision = mockRateRevision(undefined, {
                id: rateRevisionID,
                rateMedicaidPopulations: ['MEDICAID_ONLY'],
                revisionOverrides: [
                    {
                        id: uuidv4(),
                        createdAt: new Date('2026-01-01'),
                        rateRevisionID,
                        rateMedicaidPopulations: [
                            'MEDICARE_MEDICAID_WITH_DSNP',
                        ],
                        rateMedicaidPopulationsOp: 'OVERRIDE',
                        rateDocuments: [],
                        supportingDocuments: [],
                    },
                    {
                        id: uuidv4(),
                        createdAt: new Date('2026-01-02'),
                        rateRevisionID,
                        rateMedicaidPopulations: [],
                        rateMedicaidPopulationsOp: 'CLEAR_OVERRIDE',
                        rateDocuments: [],
                        supportingDocuments: [],
                    },
                ],
            })

            const domainRevision =
                strippedRateRevisionToDomainModel(rateRevision)

            expect(domainRevision.formData.rateMedicaidPopulations).toEqual([
                'MEDICAID_ONLY',
            ])
        })
    })

    describe('getContractRateStatus', () => {
        // Using type coercion in these tests rather than creating revisions
        // we just care about unit testing different variations of submitInfo, updateInfo, and createdAt
        const contractWithUnorderedRevs: {
            revision: ContractRevisionTableWithFormData[]
            testDescription: string
            expectedResult: 'SUBMITTED' | 'DRAFT' | 'UNLOCKED' | 'RESUBMITTED'
        }[] = [
            {
                revision: [
                    {
                        createdAt: new Date(21, 3, 1),
                        submitInfo: {
                            id: uuidv4(),
                            updatedAt: new Date(),
                            updatedByID: 'someone',
                            updatedReason: 'submit',
                            updatedBy: {
                                id: 'someone',
                                createdAt: new Date(),
                                updatedAt: new Date(),
                                givenName: 'Bob',
                                familyName: 'Law',
                                email: 'boblaw@example.com',
                                role: 'STATE_USER',
                                divisionAssignment: null,
                                stateCode: 'OH',
                            },
                        },
                    } as ContractRevisionTableWithFormData,
                ],
                testDescription: 'only one revision exists with a submit info',
                expectedResult: 'SUBMITTED',
            },
            {
                revision: [
                    {
                        createdAt: new Date(21, 3, 1),
                    } as ContractRevisionTableWithFormData,
                ],
                testDescription:
                    'only one revision exists with not submit info',
                expectedResult: 'DRAFT',
            },
            {
                revision: [
                    {
                        createdAt: new Date(21, 4, 1),
                        unlockInfo: {
                            id: uuidv4(),
                            updatedAt: new Date(),
                            updatedByID: 'someone',
                            updatedReason: 'second unlock',
                            updatedBy: {
                                id: 'someone',
                                createdAt: new Date(),
                                updatedAt: new Date(),
                                givenName: 'Bob',
                                familyName: 'Law',
                                email: 'boblaw@example.com',
                                role: 'STATE_USER',
                                divisionAssignment: null,
                                stateCode: 'OH',
                            },
                        },
                    } as ContractRevisionTableWithFormData,
                    {
                        createdAt: new Date(21, 3, 1),
                        submitInfo: {
                            id: uuidv4(),
                            updatedAt: new Date(),
                            updatedByID: 'someone',
                            updatedReason: 'first resubmit',
                            updatedBy: {
                                id: 'someone',
                                createdAt: new Date(),
                                updatedAt: new Date(),
                                givenName: 'Bob',
                                familyName: 'Law',
                                email: 'boblaw@example.com',
                                role: 'STATE_USER',
                                divisionAssignment: null,
                                stateCode: 'OH',
                            },
                        },
                        unlockInfo: {
                            id: uuidv4(),
                            updatedAt: new Date(),
                            updatedByID: 'someone',
                            updatedReason: 'first unlock',
                            updatedBy: {
                                id: 'someone',
                                createdAt: new Date(),
                                updatedAt: new Date(),
                                givenName: 'Bob',
                                familyName: 'Law',
                                email: 'boblaw@example.com',
                                role: 'STATE_USER',
                                divisionAssignment: null,
                                stateCode: 'OH',
                            },
                        },
                    } as ContractRevisionTableWithFormData,
                    {
                        createdAt: new Date(21, 1, 1),
                        submitInfo: {
                            id: uuidv4(),
                            updatedAt: new Date(),
                            updatedByID: 'someone',
                            updatedReason: 'initial submit',
                            updatedBy: {
                                id: 'someone',
                                createdAt: new Date(),
                                updatedAt: new Date(),
                                givenName: 'Bob',
                                familyName: 'Law',
                                email: 'boblaw@example.com',
                                role: 'STATE_USER',
                                divisionAssignment: null,
                                stateCode: 'OH',
                            },
                        },
                    } as ContractRevisionTableWithFormData,
                ],
                testDescription:
                    'multiple revisions and latest revision has not been resubmitted',
                expectedResult: 'UNLOCKED',
            },
            {
                revision: [
                    {
                        createdAt: new Date(21, 2, 1),
                        submitInfo: {
                            id: uuidv4(),
                            updatedAt: new Date(),
                            updatedByID: 'someone',
                            updatedReason: 'resubmit submit',
                            updatedBy: {
                                id: 'someone',
                                createdAt: new Date(),
                                updatedAt: new Date(),
                                givenName: 'Bob',
                                familyName: 'Law',
                                email: 'boblaw@example.com',
                                role: 'STATE_USER',
                                divisionAssignment: null,
                                stateCode: 'OH',
                            },
                        },
                        unlockInfo: {
                            id: uuidv4(),
                            updatedAt: new Date(),
                            updatedByID: 'someone',
                            updatedReason: 'first unlock',
                            updatedBy: {
                                id: 'someone',
                                createdAt: new Date(),
                                updatedAt: new Date(),
                                givenName: 'Bob',
                                familyName: 'Law',
                                email: 'boblaw@example.com',
                                role: 'STATE_USER',
                                divisionAssignment: null,
                                stateCode: 'OH',
                            },
                        },
                    } as ContractRevisionTableWithFormData,
                    {
                        createdAt: new Date(21, 3, 1),
                        submitInfo: {
                            id: uuidv4(),
                            updatedAt: new Date(),
                            updatedByID: 'someone',
                            updatedReason: 'second resubmit',
                            updatedBy: {
                                id: 'someone',
                                createdAt: new Date(),
                                updatedAt: new Date(),
                                givenName: 'Bob',
                                familyName: 'Law',
                                email: 'boblaw@example.com',
                                role: 'STATE_USER',
                                divisionAssignment: null,
                                stateCode: 'OH',
                            },
                        },
                        unlockInfo: {
                            id: uuidv4(),
                            updatedAt: new Date(),
                            updatedByID: 'someone',
                            updatedReason: 'second Unlock',
                            updatedBy: {
                                id: 'someone',
                                createdAt: new Date(),
                                updatedAt: new Date(),
                                givenName: 'Bob',
                                familyName: 'Law',
                                email: 'boblaw@example.com',
                                role: 'STATE_USER',
                                divisionAssignment: null,
                                stateCode: 'OH',
                            },
                        },
                    } as ContractRevisionTableWithFormData,
                    {
                        createdAt: new Date(21, 1, 1),
                        submitInfo: {
                            id: uuidv4(),
                            updatedAt: new Date(),
                            updatedByID: 'someone',
                            updatedReason: 'initial submit',
                            updatedBy: {
                                id: 'someone',
                                createdAt: new Date(),
                                updatedAt: new Date(),
                                givenName: 'Bob',
                                familyName: 'Law',
                                email: 'boblaw@example.com',
                                role: 'STATE_USER',
                                divisionAssignment: null,
                                stateCode: 'OH',
                            },
                        },
                    } as ContractRevisionTableWithFormData,
                ],
                testDescription:
                    'multiple revisions and latest revision has been submitted',
                expectedResult: 'RESUBMITTED',
            },
        ]
        test.each(contractWithUnorderedRevs)(
            'correctly gets contract status from unordered revisions: $testDescription',
            ({ revision, expectedResult }) => {
                expect(getContractRateStatus(revision)).toEqual(expectedResult)
            }
        )
    })
})
