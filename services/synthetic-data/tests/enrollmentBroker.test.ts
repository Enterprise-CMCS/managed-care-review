import { describe, expect, it, vi } from 'vitest'
import type { GraphQLClient } from '../src/client/graphqlClient'
import type { UploadClient } from '../src/client/uploadClient'
import {
    SyntheticCreateContractDocument,
    SyntheticFetchEbContractorsDocument,
    SyntheticSubmitContractDocument,
    SyntheticUnlockContractDocument,
    SyntheticUpdateContractDraftRevisionDocument,
} from '../src/gen/gqlClient'
import { Logger } from '../src/logger'
import { runEnrollmentBrokerScenario } from '../src/scenarios/enrollmentBroker'

const contractId = 'contract-1'
const createTimestamp = '2026-11-01T12:00:00.000Z'
const updateTimestamp = '2026-11-01T12:01:00.000Z'
const unlockTimestamp = '2026-11-01T12:02:00.000Z'

function setup() {
    const contract = { id: contractId }
    const execute = vi
        .fn()
        .mockResolvedValueOnce({
            fetchEBContractors: {
                edges: [
                    { node: { id: 'broker-z' } },
                    { node: { id: 'broker-a' } },
                ],
            },
        })
        .mockResolvedValueOnce({
            createContract: {
                contract: {
                    ...contract,
                    draftRevision: { updatedAt: createTimestamp },
                },
            },
        })
        .mockResolvedValueOnce({
            updateContractDraftRevision: {
                contract: {
                    ...contract,
                    draftRevision: { updatedAt: updateTimestamp },
                },
            },
        })
        .mockResolvedValueOnce({ submitContract: { contract } })
    const unlock = vi.fn().mockResolvedValue({
        unlockContract: {
            contract: {
                ...contract,
                draftRevision: { updatedAt: unlockTimestamp },
            },
        },
    })
    const upload = vi.fn().mockImplementation(async ({ name }) => ({
        name,
        s3URL: 's3://synthetic/contract.pdf',
        sha256: 'test-sha',
    }))
    const sink = vi.fn()
    return {
        stateGraphql: { execute } as unknown as GraphQLClient,
        cmsGraphql: { execute: unlock } as unknown as GraphQLClient,
        uploads: { upload } as unknown as UploadClient,
        logger: new Logger({ sink }),
        seed: 'qa-01',
        execute,
        unlock,
        upload,
        sink,
    }
}

describe('runEnrollmentBrokerScenario', () => {
    it('submits one contract-only base package with optional amendment answers unset', async () => {
        const deps = setup()
        const marker = '[SYNTHETIC:enrollment-broker-base-v1:initial:qa-01]'
        await expect(
            runEnrollmentBrokerScenario({
                ...deps,
                variant: 'base',
            })
        ).resolves.toEqual({
            scenarioKey: 'enrollment-broker-base-v1',
            seed: 'qa-01',
            marker,
            contractId,
            ebContractorId: 'broker-a',
            status: 'SUBMITTED',
        })
        expect(deps.execute.mock.calls.map(([doc]) => doc)).toEqual([
            SyntheticFetchEbContractorsDocument,
            SyntheticCreateContractDocument,
            SyntheticUpdateContractDraftRevisionDocument,
            SyntheticSubmitContractDocument,
        ])
        expect(deps.unlock).not.toHaveBeenCalled()
        expect(deps.upload).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                name: 'synthetic-enrollment-broker-base-qa-01.pdf',
                fileType: 'PDF',
                contentType: 'application/pdf',
                bucketName: 'HEALTH_PLAN_DOCS',
            })
        )
        expect(deps.execute).toHaveBeenNthCalledWith(
            2,
            SyntheticCreateContractDocument,
            {
                input: expect.objectContaining({
                    contractSubmissionType: 'ENROLLMENT_BROKER',
                    contractType: 'BASE',
                    submissionType: 'CONTRACT_ONLY',
                    submissionDescription: marker,
                    programIDs: ['3fd36500-bf2c-47bc-80e8-e7aa417184c5'],
                }),
            }
        )
        expect(deps.execute).toHaveBeenNthCalledWith(
            3,
            SyntheticUpdateContractDraftRevisionDocument,
            {
                input: {
                    contractID: contractId,
                    lastSeenUpdatedAt: createTimestamp,
                    formData: expect.objectContaining({
                        contractType: 'BASE',
                        submissionType: 'CONTRACT_ONLY',
                        submissionDescription: marker,
                        ebContractorID: 'broker-a',
                        ebNewContractor: true,
                        ebBaseContractInMCReview: null,
                        ebPreviousAmendmentInMCReview: null,
                        ebAmendmentNumber: null,
                        ebStateContractIdentifier: 'SYNTHETIC-EB-BASE-qa-01',
                        contractDocuments: [
                            {
                                name: 'synthetic-enrollment-broker-base-qa-01.pdf',
                                s3URL: 's3://synthetic/contract.pdf',
                                sha256: 'test-sha',
                            },
                        ],
                    }),
                },
            }
        )
    })

    it('unlocks and resubmits the amendment with a corrected identifier and retains the other answers', async () => {
        const deps = setup()
        deps.execute
            .mockResolvedValueOnce({
                updateContractDraftRevision: {
                    contract: {
                        id: contractId,
                        draftRevision: {
                            updatedAt: '2026-11-01T12:03:00.000Z',
                        },
                    },
                },
            })
            .mockResolvedValueOnce({
                submitContract: { contract: { id: contractId } },
            })
        const initialMarker =
            '[SYNTHETIC:enrollment-broker-amendment-resubmit-v1:initial:qa-01]'
        const resubmittedMarker =
            '[SYNTHETIC:enrollment-broker-amendment-resubmit-v1:resubmitted:qa-01]'

        await expect(
            runEnrollmentBrokerScenario({
                ...deps,
                variant: 'amendment',
            })
        ).resolves.toEqual({
            scenarioKey: 'enrollment-broker-amendment-resubmit-v1',
            seed: 'qa-01',
            initialMarker,
            resubmittedMarker,
            contractId,
            ebContractorId: 'broker-a',
            status: 'RESUBMITTED',
            submissionCount: 2,
        })

        expect(deps.execute.mock.calls.map(([doc]) => doc)).toEqual([
            SyntheticFetchEbContractorsDocument,
            SyntheticCreateContractDocument,
            SyntheticUpdateContractDraftRevisionDocument,
            SyntheticSubmitContractDocument,
            SyntheticUpdateContractDraftRevisionDocument,
            SyntheticSubmitContractDocument,
        ])
        expect(deps.unlock).toHaveBeenCalledExactlyOnceWith(
            SyntheticUnlockContractDocument,
            {
                input: {
                    contractID: contractId,
                    unlockedReason: expect.any(String),
                },
            }
        )
        expect(deps.unlock.mock.invocationCallOrder[0]).toBeGreaterThan(
            deps.execute.mock.invocationCallOrder[3]
        )
        expect(deps.unlock.mock.invocationCallOrder[0]).toBeLessThan(
            deps.execute.mock.invocationCallOrder[4]
        )
        expect(deps.execute.mock.calls[1][1].input).toMatchObject({
            contractSubmissionType: 'ENROLLMENT_BROKER',
            contractType: 'AMENDMENT',
            submissionType: 'CONTRACT_ONLY',
        })
        const initialForm = deps.execute.mock.calls[2][1].input.formData
        expect(initialForm).toMatchObject({
            contractType: 'AMENDMENT',
            submissionDescription: initialMarker,
            ebContractorID: 'broker-a',
            ebNewContractor: false,
            ebBaseContractInMCReview: false,
            ebPreviousAmendmentInMCReview: false,
            ebAmendmentNumber: '2',
            ebStateContractIdentifier: 'SYNTHETIC-EB-AMENDMENT-qa-01',
        })
        expect(deps.execute.mock.calls[4][1].input).toEqual({
            contractID: contractId,
            lastSeenUpdatedAt: unlockTimestamp,
            formData: {
                ...initialForm,
                submissionDescription: resubmittedMarker,
                ebStateContractIdentifier:
                    'SYNTHETIC-EB-AMENDMENT-qa-01-CORRECTED',
            },
        })
        expect(deps.execute.mock.calls[5][1].input).toEqual({
            contractID: contractId,
            submittedReason: expect.any(String),
        })
        expect(deps.upload).toHaveBeenCalledTimes(1)
    })

    it('does not write when there is no active contractor in the target catalog', async () => {
        const deps = setup()
        deps.execute
            .mockReset()
            .mockResolvedValueOnce({ fetchEBContractors: { edges: [] } })

        await expect(
            runEnrollmentBrokerScenario({
                ...deps,
                variant: 'base',
            })
        ).rejects.toThrow('requires an active contractor')
        expect(deps.execute).toHaveBeenCalledExactlyOnceWith(
            SyntheticFetchEbContractorsDocument,
            {}
        )
        expect(deps.upload).not.toHaveBeenCalled()
    })

    it('does not resubmit or log completion when unlock lacks a draft timestamp', async () => {
        const deps = setup()
        deps.unlock.mockResolvedValueOnce({
            unlockContract: {
                contract: { id: contractId, draftRevision: null },
            },
        })
        await expect(
            runEnrollmentBrokerScenario({
                ...deps,
                variant: 'amendment',
            })
        ).rejects.toThrow(
            'Synthetic unlock response did not contain the expected draft'
        )
        expect(deps.execute).toHaveBeenCalledTimes(4)
        expect(
            deps.sink.mock.calls.some(([line]) =>
                line.includes('synthetic.enrollment-broker.completed')
            )
        ).toBe(false)
    })
})
