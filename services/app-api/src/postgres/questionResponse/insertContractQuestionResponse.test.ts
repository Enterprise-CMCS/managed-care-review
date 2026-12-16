import { testStateUser } from '../../testHelpers/userFactories'
import { NotFoundError } from '../postgresErrors'
import type { ExtendedPrismaClient } from '../prismaClient'
import { insertContractQuestionResponse } from './insertContractQuestionResponse'

describe('insertContractQuestionResponse', () => {
    const user = testStateUser({ stateCode: 'FL' })
    const questionID = 'synthetic-question'
    const response = { questionID, documents: [] }

    it.each([
        {
            scenario: 'owned by a different state',
            stateCode: 'MN',
            actions: [],
            expectedError: new NotFoundError(
                'Question was not found to respond to'
            ),
        },
        {
            scenario: 'deleted and owned by the same state',
            stateCode: 'FL',
            actions: [{ action: 'DELETE' }],
            expectedError: new Error(
                `Cannot create response for question with the ID: ${questionID}. Question was deleted.`
            ),
        },
    ])(
        'rejects a question $scenario after locking and before writing',
        async ({ stateCode, actions, expectedError }) => {
            const tx = {
                $queryRaw: vi.fn().mockResolvedValue([{ id: questionID }]),
                contractQuestion: {
                    findFirst: vi.fn().mockResolvedValue({
                        contract: { stateCode },
                        actions,
                    }),
                    update: vi.fn(),
                },
                contractTable: { update: vi.fn() },
            }
            const client = {
                $transaction: (
                    operation: (db: typeof tx) => Promise<unknown>
                ) => operation(tx),
            } as unknown as ExtendedPrismaClient
            const logError = vi
                .spyOn(console, 'error')
                .mockImplementation(() => {})
            try {
                const result = await insertContractQuestionResponse(
                    client,
                    response,
                    user
                )

                expect(result).toBeInstanceOf(expectedError.constructor)
                expect(result).toEqual(expectedError)
                expect(tx.$queryRaw).toHaveBeenCalledWith(
                    expect.objectContaining({
                        text: expect.stringMatching(
                            /"ContractQuestion"[\s\S]*FOR UPDATE/
                        ),
                        values: [questionID],
                    })
                )
                expect(tx.$queryRaw).toHaveBeenCalledBefore(
                    tx.contractQuestion.findFirst
                )
                expect(tx.contractQuestion.update).not.toHaveBeenCalled()
                expect(tx.contractTable.update).not.toHaveBeenCalled()
            } finally {
                logError.mockRestore()
            }
        }
    )
})
