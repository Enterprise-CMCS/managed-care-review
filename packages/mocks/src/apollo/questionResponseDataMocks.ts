import type { QuestionResponseFragmentFragment } from '../gen/gqlClient'
import { mockQuestionDocument } from './documentDataMock'
import type { ContractQuestions } from './contractPackageDataMock'
import { mockValidCMSUser, mockValidUser } from './userGQLMock'

export function mockDmcoResponse(
    round: number,
    createdAt: string
): QuestionResponseFragmentFragment {
    const documentID = `response-to-dmco-${round}-document-1`
    return {
        __typename: 'QuestionResponse',
        id: `response-to-dmco-${round}-id`,
        questionID: `dmco-question-${round}-id`,
        addedBy: mockValidUser(),
        createdAt,
        documents: [
            {
                ...mockQuestionDocument(documentID),
                downloadURL: `https://example.com/${documentID}`,
            },
        ],
    }
}

function mockQuestionsPayload(contractID: string): ContractQuestions {
    return {
        __typename: 'IndexContractQuestionsPayload',
        DMCOQuestions: {
            __typename: 'ContractQuestionList',
            totalCount: 2,
            edges: [
                {
                    __typename: 'ContractQuestionEdge' as const,
                    node: {
                        actions: [],
                        __typename: 'ContractQuestion' as const,
                        id: 'dmco-question-1-id',
                        contractID,
                        createdAt: '2022-12-15T00:00:00.000Z',
                        addedBy: mockValidCMSUser({
                            divisionAssignment: null,
                        }),
                        documents: [
                            mockQuestionDocument('dmco-question-1-document-1'),
                        ],
                        round: 1,
                        division: 'DMCO',
                        responses: [
                            {
                                __typename: 'QuestionResponse' as const,
                                id: 'response-to-dmco-1-id',
                                questionID: 'dmco-question-1-id',
                                addedBy: mockValidUser(),
                                createdAt: '2022-12-16T00:00:00.000Z',
                                documents: [
                                    mockQuestionDocument(
                                        'response-to-dmco-1-document-1'
                                    ),
                                ],
                            },
                        ],
                    },
                },
                {
                    __typename: 'ContractQuestionEdge' as const,
                    node: {
                        actions: [],
                        __typename: 'ContractQuestion' as const,
                        id: 'dmco-question-2-id',
                        contractID,
                        createdAt: '2022-12-18T00:00:00.000Z',
                        addedBy: mockValidCMSUser(),
                        round: 1,
                        documents: [
                            mockQuestionDocument('dmco-question-2-document-1'),
                            mockQuestionDocument(
                                'dmco-question-2-document-2',
                                's3://bucketname/key/question-2-document-2'
                            ),
                        ],
                        division: 'DMCO',
                        responses: [
                            {
                                __typename: 'QuestionResponse' as const,
                                id: 'response-to-dmco-2-id',
                                questionID: 'dmco-question-2-id',
                                addedBy: mockValidUser(),
                                createdAt: '2022-12-20T00:00:00.000Z',
                                documents: [
                                    mockQuestionDocument(
                                        'response-to-dmco-2-document-1'
                                    ),
                                ],
                            },
                        ],
                    },
                },
            ],
        },
        DMCPQuestions: {
            __typename: 'ContractQuestionList',
            totalCount: 1,
            edges: [
                {
                    __typename: 'ContractQuestionEdge' as const,
                    node: {
                        actions: [],
                        __typename: 'ContractQuestion' as const,
                        id: 'dmcp-question-1-id',
                        contractID,
                        createdAt: '2022-12-15T00:00:00.000Z',
                        addedBy: mockValidCMSUser({
                            divisionAssignment: 'DMCP',
                        }),
                        documents: [
                            mockQuestionDocument('dmcp-question-1-document-1'),
                        ],
                        division: 'DMCP',
                        round: 1,
                        responses: [
                            {
                                __typename: 'QuestionResponse' as const,
                                id: 'response-to-dmcp-1-id',
                                questionID: 'dmcp-question-1-id',
                                addedBy: mockValidUser(),
                                createdAt: '2022-12-16T00:00:00.000Z',
                                documents: [
                                    mockQuestionDocument(
                                        'response-to-dmcp-1-document-1'
                                    ),
                                ],
                            },
                        ],
                    },
                },
            ],
        },
        OACTQuestions: {
            __typename: 'ContractQuestionList',
            totalCount: 1,
            edges: [
                {
                    __typename: 'ContractQuestionEdge' as const,
                    node: {
                        actions: [],
                        __typename: 'ContractQuestion' as const,
                        id: 'oact-question-1-id',
                        contractID,
                        createdAt: '2022-12-15T00:00:00.000Z',
                        addedBy: mockValidCMSUser({
                            divisionAssignment: 'OACT',
                        }),
                        round: 1,
                        documents: [
                            mockQuestionDocument('oact-question-1-document-1'),
                        ],
                        division: 'OACT',
                        responses: [
                            {
                                __typename: 'QuestionResponse' as const,
                                id: 'response-to-oact-1-id',
                                questionID: 'oact-question-1-id',
                                addedBy: mockValidUser(),
                                createdAt: '2022-12-16T00:00:00.000Z',
                                documents: [
                                    mockQuestionDocument(
                                        'response-to-oact-1-document-1'
                                    ),
                                ],
                            },
                        ],
                    },
                },
            ],
        },
    }
}

export { mockQuestionsPayload }
