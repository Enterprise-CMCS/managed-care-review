import { MockLink } from '@apollo/client/testing'
import {
    UndoWithdrawContractDocument,
    UndoWithdrawContractMutation,
    WithdrawContractDocument,
    WithdrawContractMutation,
} from '../gen/gqlClient'

import {
    type ContractWithQuestions,
    mockContractPackageSubmittedWithQuestions,
} from './contractPackageDataMock'
import { GraphQLError } from 'graphql/error'

const withdrawContractMockSuccess = (
    params: {
        contractID?: string
        contractData?: Partial<ContractWithQuestions>
        updatedReason?: string
    } = {}
): MockLink.MockedResponse<WithdrawContractMutation> => {
    const {
        contractID = 'test-abc-123',
        contractData,
        updatedReason = 'a valid note',
    } = params
    const contract = mockContractPackageSubmittedWithQuestions(
        contractData?.id || contractID,
        {
            __typename: 'Contract',
            reviewStatus: 'WITHDRAWN',
            consolidatedStatus: 'WITHDRAWN',
            status: 'RESUBMITTED',
        }
    )

    return {
        request: {
            query: WithdrawContractDocument,
            variables: {
                input: {
                    contractID,
                    updatedReason,
                },
            },
        },
        result: {
            data: {
                withdrawContract: {
                    __typename: 'WithdrawContractPayload',
                    contract,
                },
            },
        },
    }
}

const withdrawContractMockFailure =
    (): MockLink.MockedResponse<WithdrawContractMutation> => {
        const graphQLError = new GraphQLError('Issue withdrawing submission', {
            extensions: {
                code: 'NOT_FOUND',
                cause: 'DB_ERROR',
            },
        })

        return {
            request: {
                query: WithdrawContractDocument,
                variables: {
                    input: {
                        contractID: 'test-abc-123',
                        updatedReason: 'withdraw reason',
                    },
                },
            },
            result: {
                data: null,
                errors: [graphQLError],
            },
        }
    }

const undoWithdrawContractMockSuccess = (
    params: {
        contractID?: string
        contractData?: Partial<ContractWithQuestions>
        updatedReason?: string
    } = {}
): MockLink.MockedResponse<UndoWithdrawContractMutation> => {
    const {
        contractID = 'test-abc-123',
        contractData,
        updatedReason = 'Undo submission withdraw',
    } = params

    const contract = mockContractPackageSubmittedWithQuestions(
        contractData?.id || contractID,
        {
            __typename: 'Contract',
            reviewStatus: 'UNDER_REVIEW',
            consolidatedStatus: 'RESUBMITTED',
            status: 'RESUBMITTED',
        }
    )

    return {
        request: {
            query: UndoWithdrawContractDocument,
            variables: {
                input: {
                    contractID,
                    updatedReason,
                },
            },
        },
        result: {
            data: {
                undoWithdrawContract: {
                    __typename: 'UndoWithdrawContractPayload',
                    contract,
                },
            },
        },
    }
}

const undoWithdrawContractMockFailure =
    (): MockLink.MockedResponse<UndoWithdrawContractMutation> => {
        const graphQLError = new GraphQLError(
            'Issue undoing submission withdraw',
            {
                extensions: {
                    code: 'NOT_FOUND',
                    cause: 'DB_ERROR',
                },
            }
        )

        return {
            request: {
                query: UndoWithdrawContractDocument,
                variables: {
                    input: {
                        contractID: 'test-abc-123',
                        updatedReason: 'undo reason',
                    },
                },
            },
            result: {
                data: null,
                errors: [graphQLError],
            },
        }
    }

export {
    withdrawContractMockSuccess,
    withdrawContractMockFailure,
    undoWithdrawContractMockSuccess,
    undoWithdrawContractMockFailure,
}
