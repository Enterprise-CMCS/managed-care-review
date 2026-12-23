import {
    type RateFieldsFragmentFragment,
    WithdrawRateDocument,
    UndoWithdrawnRateDocument,
    WithdrawRateMutation,
    UndoWithdrawnRateMutation,
} from '../gen/gqlClient'

import { MockLink } from '@apollo/client/testing'
import { GraphQLError } from 'graphql/index'
import { mockRateSubmittedWithQuestions } from './rateDataMock'

const withdrawRateMockSuccess = (
    params: {
        rateID?: string
        rateData?: Partial<RateFieldsFragmentFragment>
        updatedReason?: string
    } = {}
): MockLink.MockedResponse<WithdrawRateMutation> => {
    const {
        rateID = 'test-abc-123',
        rateData,
        updatedReason = 'a valid note',
    } = params
    const rate = mockRateSubmittedWithQuestions({
        __typename: 'Rate',
        id: rateData?.id || rateID,
        parentContractID: rateData?.parentContractID || 'parent-contract-id',
        reviewStatus: 'WITHDRAWN',
        consolidatedStatus: 'WITHDRAWN',
        reviewStatusActions: [
            {
                __typename: 'RateReviewStatusActions',
                actionType: 'WITHDRAW',
                rateID: rateID,
                updatedReason,
                updatedAt: new Date().toISOString(),
                updatedBy: {
                    __typename: 'UpdatedBy',
                    email: 'cmsapprover@example.com',
                    familyName: 'Smith',
                    givenName: 'John',
                    role: 'CMS_APPROVER_USER',
                },
            },
        ],
    })

    return {
        request: {
            query: WithdrawRateDocument,
            variables: {
                input: {
                    rateID: rateData?.id || rateID,
                    updatedReason,
                },
            },
        },
        result: {
            data: {
                withdrawRate: {
                    __typename: 'WithdrawRatePayload',
                    rate,
                },
            },
        },
    }
}

const undoWithdrawRateMockSuccess = (
    params: {
        rateID?: string
        rateData?: Partial<RateFieldsFragmentFragment>
        updatedReason?: string
    } = {}
): MockLink.MockedResponse<UndoWithdrawnRateMutation> => {
    const {
        rateID = 'test-abc-123',
        rateData,
        updatedReason = 'Undo rate withdraw',
    } = params
    const rate = mockRateSubmittedWithQuestions({
        __typename: 'Rate',
        id: rateData?.id || rateID,
        parentContractID: rateData?.parentContractID || 'parent-contract-id',
        reviewStatus: 'UNDER_REVIEW',
        consolidatedStatus: 'RESUBMITTED',
        reviewStatusActions: [
            {
                __typename: 'RateReviewStatusActions',
                actionType: 'UNDER_REVIEW',
                rateID: rateID,
                updatedReason,
                updatedAt: '2024-05-02T00:00:00.000Z',
                updatedBy: {
                    __typename: 'UpdatedBy',
                    email: 'cmsapprover@example.com',
                    familyName: 'Smith',
                    givenName: 'John',
                    role: 'CMS_APPROVER_USER',
                },
            },
            {
                __typename: 'RateReviewStatusActions',
                actionType: 'WITHDRAW',
                rateID: rateID,
                updatedReason: 'Withdrawing invalid rate',
                updatedAt: '2024-05-01T00:00:00.000Z',
                updatedBy: {
                    __typename: 'UpdatedBy',
                    email: 'cmsapprover@example.com',
                    familyName: 'Smith',
                    givenName: 'John',
                    role: 'CMS_APPROVER_USER',
                },
            },
        ],
    })

    return {
        request: {
            query: UndoWithdrawnRateDocument,
            variables: {
                input: {
                    rateID: rateData?.id || rateID,
                    updatedReason,
                },
            },
        },
        result: {
            data: {
                undoWithdrawRate: {
                    __typename: 'UndoWithdrawRatePayload',
                    rate,
                },
            },
        },
    }
}

const undoWithdrawRateMockFailure =
    (): MockLink.MockedResponse<UndoWithdrawnRateMutation> => {
        const graphQLError = new GraphQLError(
            'Issue undoing a withdrawn rate',
            {
                extensions: {
                    code: 'NOT_FOUND',
                    cause: 'DB_ERROR',
                },
            }
        )

        return {
            request: {
                query: UndoWithdrawnRateDocument,
                variables: {
                    input: {
                        rateID: 'test-abc-123',
                        updatedReason: 'Undo withdraw rate',
                    },
                },
            },
            result: {
                data: null,
                errors: [graphQLError],
            },
        }
    }

const withdrawRateMockFailure =
    (): MockLink.MockedResponse<WithdrawRateMutation> => {
        const graphQLError = new GraphQLError('Issue withdrawing rate', {
            extensions: {
                code: 'NOT_FOUND',
                cause: 'DB_ERROR',
            },
        })

        return {
            request: {
                query: WithdrawRateDocument,
                variables: {
                    input: {
                        rateID: 'test-abc-123',
                        updatedReason: 'withdraw rate',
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
    withdrawRateMockFailure,
    withdrawRateMockSuccess,
    undoWithdrawRateMockSuccess,
    undoWithdrawRateMockFailure,
}
