import { s3DlUrl } from './documentDataMock'
import { IndexContractQuestionsPayload } from '../gen/gqlClient'
import { mockValidCMSUser, mockValidUser } from './userGQLMock'

function mockQuestionsPayload(
    contractID: string
): IndexContractQuestionsPayload {
    return {
        DMCOQuestions: {
            totalCount: 2,
            edges: [
                {
                    __typename: 'ContractQuestionEdge' as const,
                    node: {
                        __typename: 'ContractQuestion' as const,
                        id: 'dmco-question-1-id',
                        contractID,
                        createdAt: '2022-12-15T00:00:00.000Z',
                        addedBy: mockValidCMSUser({
                            divisionAssignment: undefined,
                        }),
                        documents: [
                            {
                                id: 'dmco-question-1-document-1',
                                s3URL: 's3://bucketname/key/dmco-question-1-document-1',
                                name: 'dmco-question-1-document-1',
                                downloadURL: s3DlUrl,
                            },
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
                                    {
                                        id: 'response-to-dmco-1-document-1',
                                        s3URL: 's3://bucketname/key/response-to-dmco-1-document-1',
                                        name: 'response-to-dmco-1-document-1',
                                        downloadURL: s3DlUrl,
                                    },
                                ],
                            },
                        ],
                    },
                },
                {
                    __typename: 'ContractQuestionEdge' as const,
                    node: {
                        __typename: 'ContractQuestion' as const,
                        id: 'dmco-question-2-id',
                        contractID,
                        createdAt: '2022-12-18T00:00:00.000Z',
                        addedBy: mockValidCMSUser(),
                        round: 1,
                        documents: [
                            {
                                id: 'dmco-question-2-document-1',
                                s3URL: 's3://bucketname/key/dmco-question-2-document-1',
                                name: 'dmco-question-2-document-1',
                                downloadURL: s3DlUrl,
                            },
                            {
                                id: 'dmco-question-2-document-2',
                                s3URL: 's3://bucketname/key/question-2-document-2',
                                name: 'dmco-question-2-document-2',
                                downloadURL: s3DlUrl,
                            },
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
                                    {
                                        id: 'response-to-dmco-2-document-1',
                                        s3URL: 's3://bucketname/key/response-to-dmco-2-document-1',
                                        name: 'response-to-dmco-2-document-1',
                                        downloadURL: s3DlUrl,
                                    },
                                ],
                            },
                        ],
                    },
                },
            ],
        },
        DMCPQuestions: {
            totalCount: 1,
            edges: [
                {
                    __typename: 'ContractQuestionEdge' as const,
                    node: {
                        __typename: 'ContractQuestion' as const,
                        id: 'dmcp-question-1-id',
                        contractID,
                        createdAt: '2022-12-15T00:00:00.000Z',
                        addedBy: mockValidCMSUser({
                            divisionAssignment: 'DMCP',
                        }),
                        documents: [
                            {
                                id: 'dmcp-question-1-document-1',
                                s3URL: 's3://bucketname/key/dmcp-question-1-document-1',
                                name: 'dmcp-question-1-document-1',
                                downloadURL: s3DlUrl,
                            },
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
                                    {
                                        id: 'response-to-dmcp-1-document-1',
                                        s3URL: 's3://bucketname/key/response-to-dmcp-1-document-1',
                                        name: 'response-to-dmcp-1-document-1',
                                        downloadURL: s3DlUrl,
                                    },
                                ],
                            },
                        ],
                    },
                },
            ],
        },
        OACTQuestions: {
            totalCount: 1,
            edges: [
                {
                    __typename: 'ContractQuestionEdge' as const,
                    node: {
                        __typename: 'ContractQuestion' as const,
                        id: 'oact-question-1-id',
                        contractID,
                        createdAt: '2022-12-15T00:00:00.000Z',
                        addedBy: mockValidCMSUser({
                            divisionAssignment: 'OACT',
                        }),
                        round: 1,
                        documents: [
                            {
                                id: 'oact-question-1-document-1',
                                s3URL: 's3://bucketname/key/oact-question-1-document-1',
                                name: 'oact-question-1-document-1',
                                downloadURL: s3DlUrl,
                            },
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
                                    {
                                        id: 'response-to-oact-1-document-1',
                                        s3URL: 's3://bucketname/key/response-to-oact-1-document-1',
                                        name: 'response-to-oact-1-document-1',
                                        downloadURL: s3DlUrl,
                                    },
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
