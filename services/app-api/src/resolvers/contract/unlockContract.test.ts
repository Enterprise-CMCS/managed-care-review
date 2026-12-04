import type { GraphQLResolveInfo } from 'graphql'
import type { Context } from '../../handlers/apollo_gql'
import {
    constructTestPostgresServer,
    defaultContext,
    defaultFloridaProgram,
    executeGraphQLOperation,
    updateTestStateAssignments,
} from '../../testHelpers/gqlHelpers'
import {
    UnlockContractDocument,
    UpdateDraftContractRatesDocument,
} from '../../gen/gqlClient'
import {
    createAndUpdateTestEQROContract,
    testS3Client,
} from '../../testHelpers'
import { expectToBeDefined } from '../../testHelpers/assertionHelpers'

import {
    createDBUsersWithFullData,
    iterableCmsUsersMockData,
    testCMSUser,
    testStateUser,
} from '../../testHelpers/userHelpers'
import {
    createAndUpdateTestEBContract,
    createAndSubmitTestContractWithRate,
    createAndSubmitTestILOSContract,
    createAndUpdateTestContractWithoutRates,
    createSubmitAndUnlockTestContract,
    fetchTestContract,
    submitTestContract,
    approveTestContract,
    unlockTestContract,
    createAndUpdateTestContractWithRate,
} from '../../testHelpers/gqlContractHelpers'
import {
    addLinkedRateToTestContract,
    addNewRateToTestContract,
    updateRatesInputFromDraftContract,
    updateTestDraftRatesOnContract,
} from '../../testHelpers/gqlRateHelpers'
import { testLDService } from '../../testHelpers/launchDarklyHelpers'
import { testEmailConfig, testEmailer } from '../../testHelpers/emailerHelpers'
import { packageName } from '@mc-review/submissions'
import { NewPostgresStore, NotFoundError, type Store } from '../../postgres'
import { sharedTestPrismaClient } from '../../testHelpers/storeHelpers'
import { unlockContractResolver } from './unlockContract'
import { mockEBContractFormData } from '../../testHelpers/contractDataMocks'

describe('unlockContract', () => {
    const mockS3 = testS3Client()
    afterEach(() => {
        vi.resetAllMocks()
        vi.unstubAllEnvs()
    })

    it('allows a scoped synthetic CMS client in its exact stage', async () => {
        vi.stubEnv('stage', 'synth-review')
        vi.stubEnv('SYNTHETIC_DATA_ENABLED', 'true')
        vi.stubEnv('SYNTHETIC_DATA_ALLOWED_STAGE', 'synth-review')

        const findContractWithHistory = vi
            .fn()
            .mockResolvedValue(new NotFoundError('not found'))
        const resolver = unlockContractResolver(
            { findContractWithHistory } as unknown as Store,
            testEmailer(testEmailConfig()),
            testLDService({})
        )
        if (typeof resolver !== 'function') {
            throw new Error('Expected unlockContract resolver function')
        }
        const context: Context = {
            ...defaultContext(),
            user: testCMSUser(),
            oauthClient: {
                clientId: 'synthetic-data-synth-review-cms',
                grants: ['client_credentials'],
                iss: 'mcreview-synth-review',
                scopes: ['SYNTHETIC_DATA_WRITE'],
                isDelegatedUser: false,
            },
        }

        await expect(
            resolver(
                {},
                {
                    input: {
                        contractID: 'missing-contract',
                        unlockedReason: 'Synthetic lifecycle scenario',
                    },
                },
                context,
                {} as GraphQLResolveInfo
            )
        ).rejects.toThrow(
            'A contract must exist to be unlocked: missing-contract'
        )
        expect(findContractWithHistory).toHaveBeenCalledWith('missing-contract')
    })

    it('rejects withdrawn contracts before calling the store unlock', async () => {
        const unlockContract = vi.fn()
        const resolver = unlockContractResolver(
            {
                findContractWithHistory: vi.fn().mockResolvedValue({
                    id: 'withdrawn-contract',
                    consolidatedStatus: 'WITHDRAWN',
                }),
                unlockContract,
            } as unknown as Store,
            testEmailer(testEmailConfig()),
            testLDService({})
        )
        if (typeof resolver !== 'function') {
            throw new Error('Expected unlockContract resolver function')
        }

        await expect(
            resolver(
                {},
                {
                    input: {
                        contractID: 'withdrawn-contract',
                        unlockedReason: 'Should not unlock',
                    },
                },
                { ...defaultContext(), user: testCMSUser() },
                {} as GraphQLResolveInfo
            )
        ).rejects.toThrow(
            'Attempted to unlock contract with wrong status: WITHDRAWN'
        )
        expect(unlockContract).not.toHaveBeenCalled()
    })

    it('returns an error when unlocking an ILOS submission', async () => {
        const stateServer = await constructTestPostgresServer({
            s3Client: mockS3,
        })
        const cmsServer = await constructTestPostgresServer({
            context: {
                user: testCMSUser(),
            },
            s3Client: mockS3,
        })

        const ilosSubmission =
            await createAndSubmitTestILOSContract(stateServer)

        const unlockResult = await executeGraphQLOperation(cmsServer, {
            query: UnlockContractDocument,
            variables: {
                input: {
                    contractID: ilosSubmission.id,
                    unlockedReason: 'unlock ILOS submission',
                },
            },
        })

        expectToBeDefined(unlockResult.errors)
        expect(unlockResult.errors[0].extensions?.code).toBe('BAD_USER_INPUT')
        expect(unlockResult.errors[0].message).toBe(
            'ILOS submissions cannot be unlocked'
        )

        const fetchedILOS = await fetchTestContract(
            stateServer,
            ilosSubmission.id
        )
        expect(fetchedILOS.consolidatedStatus).toBe('SUBMITTED')
    })

    describe('Health plan contract tests', () => {
        describe.each(iterableCmsUsersMockData)(
            '$userRole unlockContract tests',
            ({ mockUser }) => {
                it('changes contract status to UNLOCKED and creates a new draft revision with unlock info', async () => {
                    const stateServer = await constructTestPostgresServer({
                        s3Client: mockS3,
                    })
                    const cmsServer = await constructTestPostgresServer({
                        context: {
                            user: mockUser(),
                        },
                        s3Client: mockS3,
                    })
                    const draft =
                        await createAndUpdateTestContractWithoutRates(
                            stateServer
                        )
                    const draftWithRates = await addNewRateToTestContract(
                        stateServer,
                        draft
                    )

                    const draftRates = draftWithRates.draftRates

                    expect(draftRates).toHaveLength(1)

                    const contract = await submitTestContract(
                        stateServer,
                        draft.id
                    )
                    const unlockedContract = await unlockTestContract(
                        cmsServer,
                        contract.id,
                        'test unlock'
                    )

                    expect(unlockedContract.draftRevision).toBeDefined()
                    expect(unlockedContract.status).toBe('UNLOCKED')
                    expect(unlockedContract.contractSubmissionType).toBe(
                        'HEALTH_PLAN'
                    )

                    if (!unlockedContract.draftRevision) {
                        throw new Error('no draftrate')
                    }
                    if (!unlockedContract.draftRevision.unlockInfo) {
                        throw new Error('no unlockinfo')
                    }

                    expect(
                        unlockedContract.draftRevision.unlockInfo.updatedReason
                    ).toBe('test unlock')
                })

                it('returns status error if contract is actively being edited in draft', async () => {
                    const stateServer = await constructTestPostgresServer({
                        s3Client: mockS3,
                    })
                    const cmsServer = await constructTestPostgresServer({
                        context: {
                            user: mockUser(),
                        },
                        s3Client: mockS3,
                    })

                    const contract = await createSubmitAndUnlockTestContract(
                        stateServer,
                        cmsServer
                    )

                    // Try to unlock the contract again
                    const unlockResult2 = await executeGraphQLOperation(
                        cmsServer,
                        {
                            query: UnlockContractDocument,
                            variables: {
                                input: {
                                    contractID: contract.id,
                                    unlockedReason: 'Super duper good reason.',
                                },
                            },
                        }
                    )

                    expectToBeDefined(unlockResult2.errors)
                    expect(unlockResult2.errors[0].message).toBe(
                        'Attempted to unlock contract with wrong status: UNLOCKED'
                    )
                })

                it('can unlock resubmit complex contracts to remove child rates', async () => {
                    const ldService = testLDService({})

                    const stateServer = await constructTestPostgresServer({
                        ldService,
                        s3Client: mockS3,
                    })
                    const cmsServer = await constructTestPostgresServer({
                        ldService,
                        context: {
                            user: testCMSUser(),
                        },
                        s3Client: mockS3,
                    })

                    // 1. Submit A0 with Rate1 and Rate2
                    const draftA0 =
                        await createAndUpdateTestContractWithoutRates(
                            stateServer
                        )
                    const AID = draftA0.id
                    await addNewRateToTestContract(stateServer, draftA0)

                    const contractA0 = await submitTestContract(
                        stateServer,
                        AID
                    )
                    const subA0 = contractA0.packageSubmissions[0]
                    const rate10 = subA0.rateRevisions[0]
                    const OneID = rate10.rateID

                    // 2. Submit B0 with Rate1 and Rate3
                    const draftB0 =
                        await createAndUpdateTestContractWithoutRates(
                            stateServer
                        )
                    const draftB010 = await addLinkedRateToTestContract(
                        stateServer,
                        draftB0,
                        OneID
                    )
                    await addNewRateToTestContract(stateServer, draftB010)

                    const contractB0 = await submitTestContract(
                        stateServer,
                        draftB0.id
                    )
                    const subB0 = contractB0.packageSubmissions[0]

                    expect(subB0.rateRevisions[0].rateID).toBe(OneID)

                    // 3. unlock and resubmit B, removing Three
                    await unlockTestContract(
                        cmsServer,
                        contractB0.id,
                        'remove that child rate'
                    )

                    const unlockedB0 = await fetchTestContract(
                        stateServer,
                        contractB0.id
                    )

                    const unlockedBUpdateInput =
                        updateRatesInputFromDraftContract(unlockedB0)
                    unlockedBUpdateInput.updatedRates = [
                        unlockedBUpdateInput.updatedRates[0],
                    ]

                    const updatedUnlockedB0 =
                        await updateTestDraftRatesOnContract(
                            stateServer,
                            unlockedBUpdateInput
                        )

                    expect(updatedUnlockedB0.draftRates).toHaveLength(1)

                    await submitTestContract(
                        stateServer,
                        updatedUnlockedB0.id,
                        'resubmit without child'
                    )

                    // 4. Unlock again, should not error
                    await unlockTestContract(
                        cmsServer,
                        updatedUnlockedB0.id,
                        'dont try and reunlock'
                    )
                    const unlockedB1 = await fetchTestContract(
                        stateServer,
                        updatedUnlockedB0.id
                    )

                    expect(unlockedB1.draftRates).toHaveLength(1)
                })

                it('returns status error if contract has been approved', async () => {
                    const stateServer = await constructTestPostgresServer({
                        s3Client: mockS3,
                    })
                    const cmsServer = await constructTestPostgresServer({
                        context: {
                            user: mockUser(),
                        },
                        s3Client: mockS3,
                    })
                    const draft =
                        await createAndUpdateTestContractWithRate(stateServer)
                    const contract = await submitTestContract(
                        stateServer,
                        draft.id
                    )

                    // approve contract
                    const approvedContract = await approveTestContract(
                        cmsServer,
                        contract.id
                    )

                    // Try to unlock the contract
                    const unlockResult = await executeGraphQLOperation(
                        cmsServer,
                        {
                            query: UnlockContractDocument,
                            variables: {
                                input: {
                                    contractID: approvedContract.id,
                                    unlockedReason: 'Super duper good reason.',
                                },
                            },
                        }
                    )

                    expectToBeDefined(unlockResult.errors)
                    expect(unlockResult.errors[0].message).toBe(
                        'Attempted to unlock contract with wrong status: APPROVED'
                    )
                })
            }
        )

        it('allows delegated OAuth client with submission scope to unlock a contract when external API writes are enabled', async () => {
            const ldService = testLDService({
                'external-api-write-request': true,
            })
            const stateServer = await constructTestPostgresServer({
                ldService,
                s3Client: mockS3,
            })
            const oauthServer = await constructTestPostgresServer({
                context: {
                    user: testCMSUser(),
                    oauthClient: {
                        clientId: 'test-oauth-client',
                        grants: ['client_credentials'],
                        iss: 'mcreview-test',
                        scopes: ['CMS_SUBMISSION_ACTIONS'],
                        isDelegatedUser: true,
                    },
                },
                ldService,
                s3Client: mockS3,
            })

            const contract =
                await createAndSubmitTestContractWithRate(stateServer)

            const unlockResult = await executeGraphQLOperation(oauthServer, {
                query: UnlockContractDocument,
                variables: {
                    input: {
                        contractID: contract.id,
                        unlockedReason: 'Delegated OAuth unlock',
                    },
                },
            })

            expect(unlockResult.errors).toBeUndefined()
            expect(unlockResult.data?.unlockContract.contract).toEqual(
                expect.objectContaining({
                    id: contract.id,
                    consolidatedStatus: 'UNLOCKED',
                })
            )
        })

        it('denies delegated OAuth client with submission scope from unlocking a contract when external API writes are disabled', async () => {
            const stateServer = await constructTestPostgresServer({
                s3Client: mockS3,
            })
            const oauthServer = await constructTestPostgresServer({
                context: {
                    user: testCMSUser(),
                    oauthClient: {
                        clientId: 'test-oauth-client',
                        grants: ['client_credentials'],
                        iss: 'mcreview-test',
                        scopes: ['CMS_SUBMISSION_ACTIONS'],
                        isDelegatedUser: true,
                    },
                },
                ldService: testLDService({
                    'external-api-write-request': false,
                }),
                s3Client: mockS3,
            })

            const contract =
                await createAndSubmitTestContractWithRate(stateServer)

            const unlockResult = await executeGraphQLOperation(oauthServer, {
                query: UnlockContractDocument,
                variables: {
                    input: {
                        contractID: contract.id,
                        unlockedReason: 'Delegated OAuth unlock',
                    },
                },
            })

            expect(unlockResult.errors).toBeDefined()
            expect(unlockResult.errors?.[0].extensions?.code).toBe('FORBIDDEN')
            expect(unlockResult.errors?.[0].extensions?.cause).toBe(
                'INSUFFICIENT_OAUTH_GRANTS'
            )
            expect(unlockResult.errors?.[0].message).toBe(
                'OAuth client does not have write permissions'
            )
        })

        it('updates lastActionDate for unlocked contracts and child rates only', async () => {
            const client = await sharedTestPrismaClient()
            const stateServer = await constructTestPostgresServer({
                s3Client: mockS3,
            })
            const cmsServer = await constructTestPostgresServer({
                context: {
                    user: testCMSUser(),
                },
                s3Client: mockS3,
            })

            const parentDraft =
                await createAndUpdateTestContractWithoutRates(stateServer)
            const parentDraftWithRate = await addNewRateToTestContract(
                stateServer,
                parentDraft
            )
            const parentSubmit = await submitTestContract(
                stateServer,
                parentDraftWithRate.id
            )
            const childRateID =
                parentSubmit.packageSubmissions[0].rateRevisions[0].rateID

            const linkedDraft =
                await createAndUpdateTestContractWithoutRates(stateServer)
            await addLinkedRateToTestContract(
                stateServer,
                linkedDraft,
                childRateID
            )
            const linkedSubmit = await submitTestContract(
                stateServer,
                linkedDraft.id
            )
            const linkedSubmitDate =
                linkedSubmit.packageSubmissions[0].submitInfo.updatedAt

            const linkedUnlock = await unlockTestContract(
                cmsServer,
                linkedSubmit.id,
                'Unlock linked contract'
            )
            const linkedUnlockDate =
                linkedUnlock.draftRevision?.unlockInfo?.updatedAt

            expect(linkedUnlockDate).toBeDefined()

            let linkedContractRow =
                await client.contractTable.findUniqueOrThrow({
                    where: { id: linkedSubmit.id },
                    select: { lastActionDate: true },
                })
            let childRateRow = await client.rateTable.findUniqueOrThrow({
                where: { id: childRateID },
                select: { lastActionDate: true },
            })

            // Unlocking the linked contract moves that contract's action date,
            // but the linked rate was not unlocked by this contract.
            expect(linkedContractRow.lastActionDate).toEqual(linkedUnlockDate)
            expect(childRateRow.lastActionDate).toEqual(linkedSubmitDate)

            const parentUnlock = await unlockTestContract(
                cmsServer,
                parentSubmit.id,
                'Unlock parent contract'
            )
            const parentUnlockDate =
                parentUnlock.draftRevision?.unlockInfo?.updatedAt

            expect(parentUnlockDate).toBeDefined()

            const parentContractRow =
                await client.contractTable.findUniqueOrThrow({
                    where: { id: parentSubmit.id },
                    select: { lastActionDate: true },
                })
            childRateRow = await client.rateTable.findUniqueOrThrow({
                where: { id: childRateID },
                select: { lastActionDate: true },
            })
            linkedContractRow = await client.contractTable.findUniqueOrThrow({
                where: { id: linkedSubmit.id },
                select: { lastActionDate: true },
            })

            // Unlocking the parent contract also unlocks its child rate, so
            // both stored action dates move to the parent unlock event.
            expect(parentContractRow.lastActionDate).toEqual(parentUnlockDate)
            expect(childRateRow.lastActionDate).toEqual(parentUnlockDate)
            expect(linkedContractRow.lastActionDate).toEqual(linkedUnlockDate)
        })

        it('handles unlock and editing rates', async () => {
            const ldService = testLDService({
                'rate-edit-unlock': true,
            })
            const stateServer = await constructTestPostgresServer({
                ldService,
                s3Client: mockS3,
            })

            const cmsServer = await constructTestPostgresServer({
                context: {
                    user: testCMSUser(),
                },
                ldService,
                s3Client: mockS3,
            })

            console.info('1.')
            // 1. Submit A0 with Rate1 and Rate2
            const draftA0 =
                await createAndUpdateTestContractWithoutRates(stateServer)
            const AID = draftA0.id
            const draftA010 = await addNewRateToTestContract(
                stateServer,
                draftA0
            )

            await addNewRateToTestContract(stateServer, draftA010)

            const contractA0 = await submitTestContract(stateServer, AID)
            const subA0 = contractA0.packageSubmissions[0]
            const rate10 = subA0.rateRevisions[0]
            const OneID = rate10.rateID

            console.info('2.')
            // 2. Submit B0 with Rate1 and Rate3
            const draftB0 =
                await createAndUpdateTestContractWithoutRates(stateServer)
            const draftB010 = await addLinkedRateToTestContract(
                stateServer,
                draftB0,
                OneID
            )
            await addNewRateToTestContract(stateServer, draftB010)

            const contractB0 = await submitTestContract(stateServer, draftB0.id)
            const subB0 = contractB0.packageSubmissions[0]

            expect(subB0.rateRevisions[0].rateID).toBe(OneID)

            // unlock B, rate 3 should unlock, rate 1 should not.
            await unlockTestContract(cmsServer, contractB0.id, 'test unlock')

            const unlockedB = await fetchTestContract(
                stateServer,
                contractB0.id
            )
            if (!unlockedB.draftRates) {
                throw new Error('no draft rates')
            }

            expect(unlockedB.draftRates?.length).toBe(2) // this feels like it shouldnt work, probably pulling from the old rev.

            const rate1 = unlockedB.draftRates[0]
            const rate3 = unlockedB.draftRates[1]

            expect(rate1.status).toBe('SUBMITTED')
            expect(rate3.status).toBe('UNLOCKED')

            const rateUpdateInput = updateRatesInputFromDraftContract(unlockedB)
            expect(rateUpdateInput.updatedRates).toHaveLength(2)
            expect(rateUpdateInput.updatedRates[0].type).toBe('LINK')
            expect(rateUpdateInput.updatedRates[1].type).toBe('UPDATE')
            if (!rateUpdateInput.updatedRates[1].formData) {
                throw new Error('should be set')
            }

            rateUpdateInput.updatedRates[1].formData.rateDateCertified =
                '2000-01-22'

            const updatedB = await updateTestDraftRatesOnContract(
                stateServer,
                rateUpdateInput
            )
            expect(
                updatedB.draftRates![1].draftRevision?.formData
                    .rateDateCertified
            ).toBe('2000-01-22')
        })

        it('checks parent rates on update', async () => {
            const ldService = testLDService({
                'rate-edit-unlock': true,
            })
            const stateServer = await constructTestPostgresServer({
                ldService,
                s3Client: mockS3,
            })

            const cmsServer = await constructTestPostgresServer({
                context: {
                    user: testCMSUser(),
                },
                ldService,
                s3Client: mockS3,
            })

            console.info('1.')
            // 1. Submit A0 with Rate1 and Rate2
            const draftA0 =
                await createAndUpdateTestContractWithoutRates(stateServer)
            const AID = draftA0.id
            const draftA010 = await addNewRateToTestContract(
                stateServer,
                draftA0,
                {
                    rateDateStart: '2021-01-01',
                }
            )

            await addNewRateToTestContract(stateServer, draftA010, {
                rateDateStart: '2022-02-02',
            })

            const contractA0 = await submitTestContract(stateServer, AID)
            const subA0 = contractA0.packageSubmissions[0]
            const rate10 = subA0.rateRevisions[0]
            const OneID = rate10.rateID

            console.info('2.')
            // 2. Submit B0 with Rate1 and Rate3
            const draftB0 =
                await createAndUpdateTestContractWithoutRates(stateServer)
            const draftB010 = await addLinkedRateToTestContract(
                stateServer,
                draftB0,
                OneID
            )
            await addNewRateToTestContract(stateServer, draftB010, {
                rateDateStart: '2023-03-03',
            })

            const contractB0 = await submitTestContract(stateServer, draftB0.id)
            const subB0 = contractB0.packageSubmissions[0]

            expect(subB0.rateRevisions[0].rateID).toBe(OneID)

            // rate1 then rate3
            expect(
                subB0.rateRevisions.map((r) => r.formData.rateDateStart)
            ).toEqual(['2021-01-01', '2023-03-03'])

            // unlock A
            await unlockTestContract(cmsServer, contractA0.id, 'unlock a')
            // unlock B, rate 3 should unlock, rate 1 should not.
            await unlockTestContract(cmsServer, contractB0.id, 'test unlock')
            const unlockedB = await fetchTestContract(
                stateServer,
                contractB0.id
            )
            if (!unlockedB.draftRates) {
                throw new Error('no draft rates')
            }

            expect(unlockedB.draftRates?.length).toBe(2)
            expect(
                unlockedB.draftRates.map(
                    (r) => r.draftRevision!.formData.rateDateStart
                )
            ).toEqual(['2021-01-01', '2023-03-03'])

            const rate1 = unlockedB.draftRates[0]
            const rate3 = unlockedB.draftRates[1]

            expect(rate1.status).toBe('UNLOCKED')
            expect(rate3.status).toBe('UNLOCKED')

            const rateUpdateInput = updateRatesInputFromDraftContract(unlockedB)
            expect(rateUpdateInput.updatedRates).toHaveLength(2)
            expect(rateUpdateInput.updatedRates[0].type).toBe('LINK')
            expect(rateUpdateInput.updatedRates[1].type).toBe('UPDATE')
            if (!rateUpdateInput.updatedRates[1].formData) {
                throw new Error('should be set')
            }

            // attempt to update a link
            rateUpdateInput.updatedRates[0].type = 'UPDATE'
            rateUpdateInput.updatedRates[0].formData =
                rateUpdateInput.updatedRates[1].formData

            rateUpdateInput.updatedRates[1].formData.rateDateCertified =
                '2000-01-22'

            const updateResult = await executeGraphQLOperation(stateServer, {
                query: UpdateDraftContractRatesDocument,
                variables: {
                    input: rateUpdateInput,
                },
            })

            expect(updateResult.errors).toBeDefined()
            if (!updateResult.errors) {
                throw new Error('must be defined')
            }

            expect(updateResult.errors[0].message).toMatch(
                /^Attempted to update a rate that is not a child of this contract/
            )
        })

        it('can remove a child unlocked rate', async () => {
            const ldService = testLDService({
                'rate-edit-unlock': true,
            })
            const stateServer = await constructTestPostgresServer({
                ldService,
                s3Client: mockS3,
            })

            const cmsServer = await constructTestPostgresServer({
                context: {
                    user: testCMSUser(),
                },
                ldService,
                s3Client: mockS3,
            })

            console.info('1.')
            // 1. Submit A0 with Rate1 and Rate2
            const draftA0 =
                await createAndUpdateTestContractWithoutRates(stateServer)
            const AID = draftA0.id
            const draftA010 = await addNewRateToTestContract(
                stateServer,
                draftA0,
                {
                    rateDateStart: '2021-01-01',
                }
            )

            await addNewRateToTestContract(stateServer, draftA010, {
                rateDateStart: '2022-02-02',
            })

            const contractA0 = await submitTestContract(stateServer, AID)
            const subA0 = contractA0.packageSubmissions[0]
            const rate10 = subA0.rateRevisions[0]
            const OneID = rate10.rateID

            console.info('2.')
            // 2. Submit B0 with Rate1 and Rate3
            const draftB0 =
                await createAndUpdateTestContractWithoutRates(stateServer)
            const draftB010 = await addLinkedRateToTestContract(
                stateServer,
                draftB0,
                OneID
            )
            await addNewRateToTestContract(stateServer, draftB010, {
                rateDateStart: '2023-03-03',
            })

            const contractB0 = await submitTestContract(stateServer, draftB0.id)
            const subB0 = contractB0.packageSubmissions[0]

            expect(subB0.rateRevisions[0].rateID).toBe(OneID)

            // rate1 then rate3
            expect(
                subB0.rateRevisions.map((r) => r.formData.rateDateStart)
            ).toEqual(['2021-01-01', '2023-03-03'])

            // unlock A
            await unlockTestContract(cmsServer, contractA0.id, 'unlock a')
            // unlock B, rate 3 should unlock, rate 1 should not.
            await unlockTestContract(cmsServer, contractB0.id, 'test unlock')

            const unlockedB = await fetchTestContract(
                stateServer,
                contractB0.id
            )
            if (!unlockedB.draftRates) {
                throw new Error('no draft rates')
            }

            expect(unlockedB.draftRates?.length).toBe(2)
            expect(
                unlockedB.draftRates.map(
                    (r) => r.draftRevision!.formData.rateDateStart
                )
            ).toEqual(['2021-01-01', '2023-03-03'])

            const rate1 = unlockedB.draftRates[0]
            const rate3 = unlockedB.draftRates[1]

            expect(rate1.status).toBe('UNLOCKED')
            expect(rate3.status).toBe('UNLOCKED')

            const rateUpdateInput = updateRatesInputFromDraftContract(unlockedB)
            expect(rateUpdateInput.updatedRates).toHaveLength(2)
            expect(rateUpdateInput.updatedRates[0].type).toBe('LINK')
            expect(rateUpdateInput.updatedRates[1].type).toBe('UPDATE')
            if (!rateUpdateInput.updatedRates[1].formData) {
                throw new Error('should be set')
            }

            // attempt to update a link
            rateUpdateInput.updatedRates[0].type = 'UPDATE'
            rateUpdateInput.updatedRates[0].formData =
                rateUpdateInput.updatedRates[1].formData

            rateUpdateInput.updatedRates[1].formData.rateDateCertified =
                '2000-01-22'

            const updateResult = await executeGraphQLOperation(stateServer, {
                query: UpdateDraftContractRatesDocument,
                variables: {
                    input: rateUpdateInput,
                },
            })

            expect(updateResult.errors).toBeDefined()
            if (!updateResult.errors) {
                throw new Error('must be defined')
            }

            expect(updateResult.errors[0].message).toMatch(
                /^Attempted to update a rate that is not a child of this contract/
            )
        })

        it('returns unauthorized error for state user', async () => {
            const stateServer = await constructTestPostgresServer({
                s3Client: mockS3,
            })

            const contract =
                await createAndSubmitTestContractWithRate(stateServer)

            const unlockResult = await executeGraphQLOperation(stateServer, {
                query: UnlockContractDocument,
                variables: {
                    input: {
                        contractID: contract.id,
                        unlockedReason: 'Super duper good reason.',
                    },
                },
            })

            expectToBeDefined(unlockResult.errors)
            expect(unlockResult.errors[0].message).toBe(
                'user not authorized to unlock contract'
            )
        })

        it('send email to CMS when unlocking submission succeeds', async () => {
            const config = testEmailConfig()
            const mockEmailer = testEmailer(config)
            const prismaClient = await sharedTestPrismaClient()
            const postgresStore = NewPostgresStore(prismaClient)

            //mock invoke email submit lambda
            const stateServer = await constructTestPostgresServer({
                store: postgresStore,
            })
            const cmsServer = await constructTestPostgresServer({
                context: {
                    user: testCMSUser(),
                },
                emailer: mockEmailer,
                store: postgresStore,
            })

            // add some users to the db, assign them to the state
            const assignedUsers = [
                testCMSUser({
                    givenName: 'Roku',
                    email: 'roku@example.com',
                }),
                testCMSUser({
                    givenName: 'Izumi',
                    email: 'izumi@example.com',
                }),
            ]

            await createDBUsersWithFullData(assignedUsers)

            const assignedUserIDs = assignedUsers.map((u) => u.id)
            const assignedUserEmails = assignedUsers.map((u) => u.email)

            await updateTestStateAssignments(cmsServer, 'FL', assignedUserIDs)

            // First, create a new submitted submission
            const stateSubmission = await createAndSubmitTestContractWithRate(
                stateServer,
                'FL',
                {
                    riskBasedContract: true,
                }
            )
            // Unlock
            const unlockResult = await unlockTestContract(
                cmsServer,
                stateSubmission.id,
                'Super duper good reason.'
            )

            const currentRevision = unlockResult.draftRevision

            const programs = [defaultFloridaProgram()]
            const name = packageName(
                unlockResult.stateCode,
                unlockResult.stateNumber,
                currentRevision.formData.programIDs,
                programs
            )

            const firstRateFormData =
                unlockResult.draftRates[0].draftRevision?.formData
            if (!firstRateFormData) {
                throw new Error('should have a first rate with form data')
            }

            const rateName = firstRateFormData.rateCertificationName

            if (!rateName) {
                throw new Error('should have a rate name')
            }

            const cmsEmails = [
                ...config.devReviewTeamEmails,
                ...assignedUserEmails,
                ...config.dmcoEmails,
                ...config.oactEmails,
            ]

            // email subject line is correct for CMS email
            expect(mockEmailer.sendEmail).toHaveBeenNthCalledWith(
                1,
                expect.objectContaining({
                    subject: expect.stringContaining(`${name} was unlocked`),
                    sourceEmail: config.emailSource,
                    toAddresses: expect.arrayContaining(Array.from(cmsEmails)),
                    bodyHTML: expect.stringContaining(rateName),
                })
            )
        })

        it('send email to State when unlocking submission succeeds', async () => {
            const config = testEmailConfig()
            const mockEmailer = testEmailer(config)
            //mock invoke email submit lambda
            const stateServer = await constructTestPostgresServer()
            const stateServerTwo = await constructTestPostgresServer({
                context: {
                    user: testStateUser({
                        email: 'notspiderman@example.com',
                    }),
                },
            })
            const cmsServer = await constructTestPostgresServer({
                context: {
                    user: testCMSUser(),
                },
                emailer: mockEmailer,
            })

            // First, create a new submitted submission
            const stateSubmission = await createAndSubmitTestContractWithRate(
                stateServer,
                'FL',
                {
                    riskBasedContract: true,
                }
            )
            // Unlock
            const unlockResult = await unlockTestContract(
                cmsServer,
                stateSubmission.id,
                'Super duper good reason.'
            )

            await submitTestContract(
                stateServerTwo,
                unlockResult.id,
                'resubmitting from different user'
            )

            await unlockTestContract(
                cmsServer,
                stateSubmission.id,
                'For a second time.'
            )

            const currentRevision = unlockResult.draftRevision

            const programs = [defaultFloridaProgram()]
            const name = packageName(
                unlockResult.stateCode,
                unlockResult.stateNumber,
                currentRevision.formData.programIDs,
                programs
            )

            const firstRateFormData =
                unlockResult.draftRates[0].draftRevision?.formData
            if (!firstRateFormData) {
                throw new Error('should have a first rate with form data')
            }

            const rateName = firstRateFormData.rateCertificationName

            if (!rateName) {
                throw new Error('should have a rate name')
            }

            const stateReceiverEmails = [
                'james@example.com',
                'notspiderman@example.com',
                ...currentRevision.formData.stateContacts.map(
                    (contact) => contact.email
                ),
            ]
            // email subject line is correct for State email
            expect(mockEmailer.sendEmail).toHaveBeenNthCalledWith(
                4,
                expect.objectContaining({
                    subject: expect.stringContaining(
                        `${name} was unlocked by CMS`
                    ),
                    sourceEmail: config.emailSource,
                    toAddresses: expect.arrayContaining(
                        Array.from(stateReceiverEmails)
                    ),
                    bodyHTML: expect.stringContaining(rateName),
                })
            )
        })
    })

    describe('Enrollment Broker contract tests', () => {
        describe.each(iterableCmsUsersMockData)(
            '$userRole unlockContract tests',
            ({ mockUser }) => {
                it('retains EB fields on a new revision after unlocking', async () => {
                    const stateServer = await constructTestPostgresServer({
                        s3Client: mockS3,
                    })
                    const cmsServer = await constructTestPostgresServer({
                        context: { user: mockUser() },
                        s3Client: mockS3,
                    })
                    const { ebContractorID, ...ebAnswers } =
                        mockEBContractFormData()
                    const expectedEBFields = {
                        ...ebAnswers,
                        ebContractor: expect.objectContaining({
                            id: ebContractorID,
                        }),
                    }
                    const draft = await createAndUpdateTestEBContract(
                        stateServer,
                        'FL',
                        mockEBContractFormData()
                    )
                    const submitted = await submitTestContract(
                        stateServer,
                        draft.id
                    )
                    const submittedRevision =
                        submitted.packageSubmissions[0].contractRevision
                    expect(submittedRevision.formData).toEqual(
                        expect.objectContaining(expectedEBFields)
                    )
                    const unlocked = await unlockTestContract(
                        cmsServer,
                        submitted.id,
                        'Correct Enrollment Broker submission'
                    )
                    expect(unlocked.contractSubmissionType).toBe(
                        'ENROLLMENT_BROKER'
                    )
                    expect(unlocked.status).toBe('UNLOCKED')
                    expectToBeDefined(unlocked.draftRevision)
                    expect(unlocked.draftRevision.id).not.toBe(
                        submittedRevision.id
                    )
                    expect(
                        unlocked.draftRevision.unlockInfo?.updatedReason
                    ).toBe('Correct Enrollment Broker submission')
                    expect(unlocked.draftRevision.formData).toEqual(
                        expect.objectContaining(expectedEBFields)
                    )
                    // Unlock preserves the historical submitted revision as well.
                    expect(
                        unlocked.packageSubmissions[0].contractRevision.id
                    ).toBe(submittedRevision.id)
                    expect(
                        unlocked.packageSubmissions[0].contractRevision.formData
                    ).toEqual(expect.objectContaining(expectedEBFields))
                    const fetched = await fetchTestContract(
                        stateServer,
                        submitted.id
                    )
                    expect(fetched.draftRevision?.formData).toEqual(
                        expect.objectContaining(expectedEBFields)
                    )
                    expect(
                        fetched.packageSubmissions[0].contractRevision.id
                    ).toBe(submittedRevision.id)
                    expect(
                        fetched.packageSubmissions[0].contractRevision.formData
                    ).toEqual(expect.objectContaining(expectedEBFields))
                })
            }
        )
    })

    describe('EQRO contract tests', () => {
        describe.each(iterableCmsUsersMockData)(
            '$userRole unlockContract tests',
            ({ mockUser }) => {
                it('unlocks a EQRO contract and retains EQRO fields', async () => {
                    const stateServer = await constructTestPostgresServer({
                        s3Client: mockS3,
                    })
                    const cmsServer = await constructTestPostgresServer({
                        context: {
                            user: mockUser(),
                        },
                        s3Client: mockS3,
                    })

                    const updateResult =
                        await createAndUpdateTestEQROContract(stateServer)

                    const contract = await submitTestContract(
                        stateServer,
                        updateResult.id
                    )

                    const unlockedContract = await unlockTestContract(
                        cmsServer,
                        contract.id,
                        'test unlock'
                    )

                    expect(unlockedContract.draftRevision).toBeDefined()
                    expect(unlockedContract.status).toBe('UNLOCKED')
                    expect(unlockedContract.contractSubmissionType).toBe('EQRO')

                    if (!unlockedContract.draftRevision) {
                        throw new Error('Unexpected error: No draftRevision')
                    }
                    if (!unlockedContract.draftRevision.unlockInfo) {
                        throw new Error('Unexpected error: No unlockinfo')
                    }

                    expect(
                        unlockedContract.draftRevision.unlockInfo.updatedReason
                    ).toBe('test unlock')

                    // check EQRO fields
                    const unlockedFormData =
                        unlockedContract.draftRevision.formData

                    expect(unlockedFormData).toEqual(
                        expect.objectContaining({
                            eqroNewContractor: true,
                            eqroProvisionMcoNewOptionalActivity: true,
                            eqroProvisionNewMcoEqrRelatedActivities: true,
                            eqroProvisionChipEqrRelatedActivities: true,
                            eqroProvisionMcoEqrOrRelatedActivities: true,
                        })
                    )
                })
            }
        )
    })
})
