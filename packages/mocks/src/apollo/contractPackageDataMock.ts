import { mockDmcoResponse } from './questionResponseDataMocks'
import { updateInfoMock, mockUpdatedBy } from './updateInfoMocks'
import {
    type ContractFormData,
    type ContractWithQuestions,
    mockContract,
    mockActuaryContact,
    mockStateContact,
    mockAmendmentForm,
    mockEqroForm,
    mockChipForm,
    mockRateForm,
    mockBaseContractForm,
} from './submissionDataMock'
import {
    mockEqroDocument,
    s3DlUrl,
    mockDocument,
    mockQuestionDocument,
} from './documentDataMock'
import type {
    ContractRevisionFragmentFragment as ContractRevision,
    UpdateInformationFieldsFragment,
    IndexContractsStrippedQuery,
    IndexIlosSubmissionsStrippedQuery,
    RateRevisionFragmentFragment as RateRevision,
    UnlockContractMutation,
    ContractDraftRevisionFormDataInput,
    GenericDocumentInput,
    StateContactInput,
} from '../gen/gqlClient'
import { mockMNState } from './stateMock'

import { mockValidCMSUser, mockValidUser } from './userGQLMock'

export type { ContractWithQuestions } from './submissionDataMock'
export type UnlockedContract =
    UnlockContractMutation['unlockContract']['contract']
export type ContractStripped =
    IndexContractsStrippedQuery['indexContractsStripped']['edges'][number]['node']

export type ILOSContractStripped =
    IndexIlosSubmissionsStrippedQuery['indexIlosSubmissionsStripped']['edges'][number]['node']

export type ContractQuestions = NonNullable<ContractWithQuestions['questions']>

export function mockEmptyContractQuestions(): ContractQuestions {
    return {
        __typename: 'IndexContractQuestionsPayload',
        DMCOQuestions: {
            __typename: 'ContractQuestionList',
            totalCount: 0,
            edges: [],
        },
        OACTQuestions: {
            __typename: 'ContractQuestionList',
            totalCount: 0,
            edges: [],
        },
        DMCPQuestions: {
            __typename: 'ContractQuestionList',
            totalCount: 0,
            edges: [],
        },
    }
}

export function mockContractQuestions(
    contractID: string,
    { allAnswered = false } = {}
): ContractQuestions {
    return {
        __typename: 'IndexContractQuestionsPayload',
        DMCOQuestions: {
            __typename: 'ContractQuestionList',
            totalCount: 2,
            edges: [
                {
                    __typename: 'ContractQuestionEdge',
                    node: {
                        actions: null,
                        __typename: 'ContractQuestion',
                        id: 'dmco-question-1-id',
                        contractID,
                        createdAt: '2022-12-16T00:00:00.000Z',
                        addedBy: mockValidCMSUser({
                            divisionAssignment: null,
                        }),
                        round: 1,
                        documents: [
                            mockQuestionDocument('dmco-question-1-document-1'),
                        ],
                        division: 'DMCO',
                        responses: [
                            {
                                __typename: 'QuestionResponse',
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
                    __typename: 'ContractQuestionEdge',
                    node: {
                        actions: null,
                        __typename: 'ContractQuestion',
                        id: 'dmco-question-2-id',
                        contractID,
                        createdAt: '2022-12-18T00:00:00.000Z',
                        addedBy: mockValidCMSUser(),
                        round: 2,
                        documents: [
                            mockQuestionDocument('dmco-question-2-document-1'),
                            mockQuestionDocument(
                                'dmco-question-2-document-2',
                                's3://bucketname/key/question-2-document-2'
                            ),
                        ],
                        division: 'DMCO',
                        responses: allAnswered
                            ? [mockDmcoResponse(2, '2022-12-20T00:00:00.000Z')]
                            : [],
                    },
                },
            ],
        },
        DMCPQuestions: {
            __typename: 'ContractQuestionList',
            totalCount: 1,
            edges: [
                {
                    __typename: 'ContractQuestionEdge',
                    node: {
                        actions: null,
                        __typename: 'ContractQuestion',
                        id: 'dmcp-question-1-id',
                        contractID,
                        createdAt: '2022-12-15T00:00:00.000Z',
                        round: 1,
                        addedBy: mockValidCMSUser({
                            divisionAssignment: 'DMCP',
                        }),
                        documents: [
                            mockQuestionDocument('dmcp-question-1-document-1'),
                        ],
                        division: 'DMCP',
                        responses: [
                            {
                                __typename: 'QuestionResponse',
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
            totalCount: 2,
            edges: [
                {
                    __typename: 'ContractQuestionEdge',
                    node: {
                        actions: null,
                        __typename: 'ContractQuestion',
                        id: 'oact-question-1-id',
                        contractID,
                        createdAt: '2022-12-14T00:00:00.000Z',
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
                                __typename: 'QuestionResponse',
                                id: 'response-to-oact-1-id',
                                questionID: 'oact-question-1-id',
                                addedBy: mockValidUser(),
                                createdAt: '2022-12-17T00:00:00.000Z',
                                documents: [
                                    mockQuestionDocument(
                                        'response-to-oact-1-document-1'
                                    ),
                                ],
                            },
                        ],
                    },
                },
                {
                    __typename: 'ContractQuestionEdge',
                    node: {
                        actions: null,
                        __typename: 'ContractQuestion',
                        id: 'oact-question-2-id',
                        contractID: 'test-abc-123',
                        createdAt: '2022-12-17T00:00:00.000Z',
                        round: 2,
                        addedBy: mockValidCMSUser({
                            divisionAssignment: 'OACT',
                        }),
                        documents: [
                            mockQuestionDocument(
                                'oact-question-2-document-1',
                                's3://bucketname/key/oact-question-1-document-1'
                            ),
                        ],
                        division: 'OACT',
                        responses: [
                            {
                                __typename: 'QuestionResponse',
                                id: 'response-to-oact-2-id',
                                questionID: 'oact-question-2-id',
                                addedBy: mockValidUser(),
                                createdAt: '2022-12-16T00:00:00.000Z',
                                documents: [
                                    mockQuestionDocument(
                                        'response-to-oact-2-document-1',
                                        's3://bucketname/key/response-to-oact-1-document-1'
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

function mockContractSupportingDocuments() {
    return [
        mockDocument({
            id: 'contractSupporting1',
            s3URL: 's3://bucketname/key/contractsupporting1',
            name: 'contractSupporting1',
            dateAdded: '2024-01-15T00:00:00.000Z',
            downloadURL: s3DlUrl,
        }),
        mockDocument({
            id: 'contractSupporting2',
            s3URL: 's3://bucketname/key/contractSupporting2',
            name: 'contractSupporting2',
            dateAdded: '2024-01-13T00:00:00.000Z',
            downloadURL: s3DlUrl,
        }),
    ]
}

function mockRateSupportingDocuments() {
    return [
        mockDocument({
            id: 'rate supporting 1',
            s3URL: 's3://bucketname/key/rateSupporting1',
            name: 'rate supporting 1',
            dateAdded: '2023-01-15T00:00:00.000Z',
            downloadURL: s3DlUrl,
        }),
        mockDocument({
            id: 'rate supporting 2',
            s3URL: 's3://bucketname/key/rateSupporting1',
            name: 'rate supporting 2',
            dateAdded: '2023-01-15T00:00:00.000Z',
            downloadURL: s3DlUrl,
        }),
    ]
}

function mockContractRevision(
    name?: string,
    partial?: Partial<ContractRevision>
): ContractRevision {
    name = name || '1'
    return {
        documentZipPackages: null,
        __typename: 'ContractRevision',
        contractName: 'MCR-MN-0005-SNBC',
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-12-31T00:00:00.000Z',
        id: `123${name}`,
        contractID: `contract-123-${name}`,
        submitInfo: updateInfoMock({
            updatedAt: `2024-02-17T03:2${name}:00.000Z`,
            updatedReason: 'contract submit',
        }),
        unlockInfo: null,
        formData: mockAmendmentForm({
            submissionDescription: `Submission ${name}`,
            supportingDocuments: [
                mockDocument({
                    id: `contractSupporting${name}1`,
                    s3URL: `s3://bucketname/key/contractsupporting${name}1`,
                    name: `contractSupporting${name}1`,
                    dateAdded: '2024-01-15T00:00:00.000Z',
                    downloadURL: s3DlUrl,
                }),
                mockDocument({
                    id: `s3://bucketname/key/contractsupporting${name}2`,
                    s3URL: `s3://bucketname/key/contractsupporting${name}2`,
                    name: `contractSupporting${name}2`,
                    dateAdded: '2024-01-13T00:00:00.000Z',
                    downloadURL: s3DlUrl,
                }),
            ],
            contractDocuments: [
                mockDocument({
                    id: `contract${name}`,
                    s3URL: `s3://bucketname/key/contract${name}`,
                    name: `contract${name}`,
                    dateAdded: '2024-02-17T00:00:00.000Z',
                    downloadURL: s3DlUrl,
                }),
            ],
        }),
        ...partial,
    }
}

function mockRateRevision(
    name?: string,
    partial?: Partial<RateRevision>
): RateRevision {
    name = name || '1'
    return {
        documentZipPackages: null,
        __typename: 'RateRevision',
        ratePosition: null,
        id: `1234${name}`,
        rateID: '123',
        createdAt: '2023-01-01T00:00:00.000Z',
        updatedAt: '2023-01-01T00:00:00.000Z',
        submitInfo: updateInfoMock({
            updatedAt: '2023-01-01T16:54:39.173Z',
            updatedReason: 'contract submit',
        }),
        unlockInfo: updateInfoMock({
            updatedAt: '2023-01-01T18:54:39.173Z',
            updatedBy: mockUpdatedBy({
                email: 'example@cms.com',
                role: 'CMS_USER',
                givenName: 'Bob',
            }),
            updatedReason: 'contract unlock',
        }),
        formData: mockRateForm({
            rateCertificationName: 'fooname',
            rateDocuments: [
                mockDocument({
                    id: `rate${name} doc`,
                    s3URL: 's3://bucketname/key/rate',
                    name: `rate${name} doc`,
                    dateAdded: '2023-01-01T00:00:00.000Z',
                }),
            ],
            supportingDocuments: [
                mockDocument({
                    id: `rate supporting ${name}1`,
                    s3URL: 's3://bucketname/key/rateSupporting1',
                    name: `rate supporting ${name}1`,
                    dateAdded: '2023-01-15T00:00:00.000Z',
                }),
                mockDocument({
                    id: `rate supporting ${name}2`,
                    s3URL: 's3://bucketname/key/rateSupporting1',
                    name: `rate supporting ${name}2`,
                    dateAdded: '2023-01-15T00:00:00.000Z',
                }),
            ],
            certifyingActuaryContacts: [
                mockActuaryContact({
                    name: `Actuary Contact ${name}`,
                    familyName: `Contact ${name}`,
                    suffix: '',
                    titleRole: `Test Actuary Contact ${name}`,
                }),
            ],
            addtlActuaryContacts: [
                mockActuaryContact({
                    name: `Additional Actuary Contact ${name}`,
                    givenName: 'Additional',
                    familyName: `Actuary Contact ${name}`,
                    suffix: '',
                }),
            ],
        }),
        ...partial,
    }
}

type DraftContractOverrides = Partial<ContractWithQuestions> & {
    formData?: Partial<ContractFormData>
}

function mockContractPackageDraft({
    formData,
    ...partial
}: DraftContractOverrides = {}): ContractWithQuestions {
    return mockContract({
        draftRevision: {
            __typename: 'ContractRevision',
            submitInfo: null,
            unlockInfo: null,
            id: '123',
            contractID: partial.id ?? 'test-abc-123',
            createdAt: '2023-01-01T00:00:00.000Z',
            updatedAt: '2023-11-01T00:00:00.000Z',
            contractName: 'MCR-0005-alvhalfhdsalfee',
            documentZipPackages: [],
            formData: mockContractFormData(formData),
        },
        draftRates: partial.draftRates ?? [
            {
                __typename: 'Rate',
                ratePosition: null,
                initiallySubmittedAt: null,
                id: '123',
                webURL: 'https://testmcreview.example/rate/123',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                reviewStatus: 'UNDER_REVIEW',
                consolidatedStatus: 'DRAFT',
                reviewStatusActions: [],
                status: 'DRAFT',
                stateCode: 'MN',
                revisions: [],
                state: mockMNState(),
                stateNumber: 5,
                parentContractID: partial.id ?? 'test-abc-123',
                draftRevision: {
                    unlockInfo: null,
                    submitInfo: null,
                    documentZipPackages: null,
                    __typename: 'RateRevision',
                    ratePosition: null,
                    id: '123',
                    rateID: '456',
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                    formData: mockRateForm({
                        rateDocuments: [
                            mockDocument({
                                s3URL: 's3://bucketname/key/rate',
                                name: 'rate certification',
                                dateAdded: '2024-01-13T00:00:00.000Z',
                            }),
                        ],
                        supportingDocuments: [
                            mockDocument({
                                s3URL: 's3://bucketname/key/ratesupporting1',
                                name: 'rateSupporting1',
                                dateAdded: '2024-01-15T00:00:00.000Z',
                            }),
                            mockDocument({
                                s3URL: 's3://bucketname/key/rateSupporting2',
                                name: 'rateSupporting2',
                                dateAdded: '2024-01-13T00:00:00.000Z',
                            }),
                        ],
                    }),
                },
            },
        ],
        withdrawnRates: [],
        status: 'DRAFT',
        consolidatedStatus: 'DRAFT',
        webURL: 'https://testmcreview.example/submissions/123',
        createdAt: '2024-01-01T00:00:00.000Z',
        id: partial.id ?? 'test-abc-123',
        ...partial,
    })
}
function mockContractPackageSubmittedWithQuestions(
    contractId?: string,
    partial?: Partial<ContractWithQuestions>
): ContractWithQuestions {
    const contractID = contractId || 'test-abc-123'
    return mockContract({
        initiallySubmittedAt: '2024-12-18T16:54:39.173Z',
        draftRates: [],
        withdrawnRates: [],
        questions: mockContractQuestions(contractID),
        packageSubmissions: [
            {
                cause: 'CONTRACT_SUBMISSION',
                __typename: 'ContractPackageSubmission',
                submitInfo: updateInfoMock({
                    updatedAt: '2024-12-18T16:54:39.173Z',
                    updatedReason: 'contract submit',
                }),
                submittedRevisions: [],
                contractRevision: {
                    documentZipPackages: null,
                    __typename: 'ContractRevision',
                    contractName: 'MCR-MN-0005-SNBC',
                    createdAt: '2024-01-01T00:00:00.000Z',
                    updatedAt: '2024-12-18T16:54:39.173Z',
                    id: '123',
                    contractID: 'test-abc-123',
                    submitInfo: updateInfoMock({
                        updatedAt: new Date().toISOString(),
                        updatedReason: 'contract submit',
                    }),
                    unlockInfo: null,
                    formData: mockAmendmentForm({
                        supportingDocuments: mockContractSupportingDocuments(),
                    }),
                },
                rateRevisions: [
                    {
                        unlockInfo: null,
                        submitInfo: null,
                        documentZipPackages: null,
                        __typename: 'RateRevision',
                        ratePosition: null,
                        id: '1234',
                        rateID: '123',
                        createdAt: '2023-01-01T00:00:00.000Z',
                        updatedAt: '2023-01-01T00:00:00.000Z',
                        formData: mockRateForm({
                            rateCertificationName: 'rate cert',
                            supportingDocuments: mockRateSupportingDocuments(),
                            addtlActuaryContacts: [mockActuaryContact()],
                        }),
                    },
                ],
            },
        ],
        ...partial,
    })
}

function mockContractWithLinkedRateDraft({
    submittedRateForm,
    ...partial
}: Partial<ContractWithQuestions> & {
    submittedRateForm?: Partial<RateRevision['formData']>
} = {}): ContractWithQuestions {
    return mockContract({
        draftRevision: {
            documentZipPackages: null,
            __typename: 'ContractRevision',
            submitInfo: null,
            unlockInfo: null,
            id: '123',
            contractID: 'test-abc-123',
            createdAt: '2023-01-01T00:00:00.000Z',
            updatedAt: '2023-11-01T00:00:00.000Z',
            contractName: 'MCR-0005-alvhalfhdsalfss',
            formData: mockAmendmentForm({
                contractDateStart: '2023-01-01',
                contractDateEnd: '2023-12-31',
                stateContacts: [mockStateContact()],
                contractDocuments: [
                    mockDocument({
                        s3URL: 's3://bucketname/one-two/one-two.png',
                        name: 'one two',
                        dateAdded: new Date().toISOString(),
                    }),
                ],
            }),
        },
        draftRates: [
            // a linked, unlocked, rate.
            {
                __typename: 'Rate',
                ratePosition: null,
                initiallySubmittedAt: null,
                id: 'rate-123',
                webURL: 'https://testmcreview.example/rates/rate-123',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                status: 'UNLOCKED',
                stateCode: 'MN',
                state: mockMNState(),
                stateNumber: 5,
                parentContractID: 'some-other-contract-id',
                reviewStatus: 'UNDER_REVIEW',
                consolidatedStatus: 'UNLOCKED',
                reviewStatusActions: [],
                draftRevision: {
                    documentZipPackages: null,
                    __typename: 'RateRevision',
                    ratePosition: null,
                    id: '123',
                    rateID: 'rate-123',
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                    submitInfo: updateInfoMock({
                        updatedAt: '2023-12-18T00:00:00.000Z',
                        updatedReason: 'contract submit',
                    }),
                    unlockInfo: updateInfoMock({
                        updatedAt: '2023-12-19T00:00:00.000Z',
                        updatedBy: mockUpdatedBy({
                            email: 'example@cms.com',
                            role: 'CMS_USER',
                            givenName: 'Bob',
                        }),
                        updatedReason: 'rate unlock maybe',
                    }),
                    formData: mockRateForm({
                        rateDateStart: '2020-02-02',
                        rateDateEnd: '2021-02-02',
                        rateDocuments: [
                            mockDocument({
                                s3URL: 's3://bucketname/key/rate',
                                name: 'rate',
                                dateAdded: new Date().toISOString(),
                            }),
                        ],
                    }),
                },
                revisions: [
                    {
                        documentZipPackages: null,
                        __typename: 'RateRevision',
                        ratePosition: null,
                        id: '456',
                        rateID: 'rate-123',
                        createdAt: new Date().toISOString(),
                        updatedAt: new Date().toISOString(),
                        submitInfo: null,
                        unlockInfo: null,
                        formData: mockRateForm({
                            rateDateStart: '2020-01-01',
                            rateDateEnd: '2021-01-01',
                            rateDocuments: [
                                mockDocument({
                                    s3URL: 's3://bucketname/key/rate',
                                    name: 'rate',
                                    dateAdded: new Date().toISOString(),
                                }),
                            ],
                            ...submittedRateForm,
                        }),
                    },
                ],
            },
        ],
        withdrawnRates: [],
        status: 'DRAFT',
        consolidatedStatus: 'DRAFT',
        ...partial,
    })
}

function mockContractWithLinkedRateSubmitted(
    partial?: Partial<ContractWithQuestions>
): ContractWithQuestions {
    const contractID = partial?.id ?? 'test-abc-123'
    return mockContract({
        initiallySubmittedAt: '2023-12-18T00:00:00.000Z',
        withdrawnRates: [],
        questions: mockContractQuestions(contractID),
        createdAt: '2023-12-10T00:00:00.000Z',
        updatedAt: '2023-12-17T00:00:00.000Z',
        lastUpdatedForDisplay: '2023-12-17T00:00:00.000Z',
        id: contractID,
        packageSubmissions: [
            {
                cause: 'CONTRACT_SUBMISSION',
                __typename: 'ContractPackageSubmission',
                submitInfo: updateInfoMock({
                    updatedAt: '2023-12-18T00:00:00.000Z',
                    updatedReason: 'contract submit',
                }),
                submittedRevisions: [],
                contractRevision: {
                    documentZipPackages: null,
                    __typename: 'ContractRevision',
                    contractName: 'MCR-MN-0005-SNBC',
                    createdAt: '2024-01-01T00:00:00.000Z',
                    updatedAt: '2024-12-31T00:00:00.000Z',
                    id: '123',
                    contractID: contractID,
                    submitInfo: updateInfoMock({
                        updatedAt: new Date().toISOString(),
                        updatedReason: 'contract submit',
                    }),
                    unlockInfo: null,
                    formData: mockAmendmentForm({
                        supportingDocuments: [
                            mockDocument({
                                id: 'contractSupporting1',
                                s3URL: 's3://bucketname/key/contractsupporting1',
                                name: 'contractSupporting1',
                                dateAdded: '2024-01-15T00:00:00.000Z',
                            }),
                            mockDocument({
                                id: 'contractSupporting2',
                                s3URL: 's3://bucketname/key/contractSupporting2',
                                name: 'contractSupporting2',
                                dateAdded: '2024-01-13T00:00:00.000Z',
                            }),
                        ],
                        contractDocuments: [
                            mockDocument({
                                id: 'contract',
                                s3URL: 's3://bucketname/key/contract',
                                name: 'contract',
                                dateAdded: '2024-01-01T00:00:00.000Z',
                            }),
                        ],
                    }),
                },
                rateRevisions: [
                    {
                        unlockInfo: null,
                        submitInfo: null,
                        documentZipPackages: null,
                        __typename: 'RateRevision',
                        ratePosition: null,
                        id: '123',
                        rateID: 'rate-123',
                        createdAt: '2023-12-18T00:00:00.000Z',
                        updatedAt: '2023-12-18T00:00:00.000Z',
                        formData: mockRateForm({
                            rateDateStart: '2020-02-02',
                            rateDateEnd: '2021-02-02',
                            rateDocuments: [
                                mockDocument({
                                    id: 'rate',
                                    s3URL: 's3://bucketname/key/rate',
                                    name: 'rate',
                                    dateAdded: new Date().toISOString(),
                                }),
                            ],
                        }),
                    },
                ],
            },
        ],
        ...partial,
    })
}

function mockContractPackageSubmitted(
    partial?: Partial<ContractWithQuestions>
): ContractWithQuestions {
    const contractID = partial?.id ?? 'test-abc-123'
    return mockContract({
        initiallySubmittedAt: '2024-11-27T00:00:00.000Z',
        dateContractDocsExecuted: new Date().toISOString(),
        draftRates: [],
        reviewStatusActions: [],
        withdrawnRates: [],
        questions: mockContractQuestions(contractID),
        id: contractID,
        packageSubmissions: [
            {
                cause: 'CONTRACT_SUBMISSION',
                __typename: 'ContractPackageSubmission',
                submitInfo: updateInfoMock({
                    updatedAt: '2024-12-18T16:54:39.173Z',
                    updatedReason: 'contract submit',
                }),
                submittedRevisions: [],
                contractRevision: {
                    __typename: 'ContractRevision',
                    contractName: 'MCR-MN-0005-SNBC',
                    createdAt: '2024-01-01T00:00:00.000Z',
                    updatedAt: '2024-12-18T16:54:39.173Z',
                    id: '123',
                    contractID: contractID,
                    documentZipPackages: [
                        {
                            __typename: 'DocumentZipPackage',
                            s3BucketName: null,
                            s3Key: null,
                            id: 'zip-package-123',
                            s3URL: 's3://bucket-name/zips/contracts/key/contract-documents.zip',
                            sha256: 'sha123',
                            documentType: 'CONTRACT_DOCUMENTS',
                            createdAt: '2024-01-15T00:00:00.000Z',
                            downloadUrl: s3DlUrl,
                        },
                    ],
                    submitInfo: updateInfoMock({
                        updatedAt: new Date().toISOString(),
                        updatedReason: 'contract submit',
                    }),
                    unlockInfo: null,
                    formData: mockAmendmentForm({
                        supportingDocuments: mockContractSupportingDocuments(),
                    }),
                },
                rateRevisions: [
                    {
                        __typename: 'RateRevision',
                        ratePosition: null,
                        id: '1234',
                        rateID: '123',
                        createdAt: '2023-01-01T00:00:00.000Z',
                        updatedAt: '2023-01-01T00:00:00.000Z',
                        submitInfo: updateInfoMock({
                            updatedAt: new Date().toISOString(),
                            updatedReason: 'contract submit',
                        }),
                        unlockInfo: null,
                        documentZipPackages: [
                            {
                                __typename: 'DocumentZipPackage',
                                s3BucketName: null,
                                s3Key: null,
                                id: 'zip-package-321',
                                s3URL: 's3://bucket-name/zips/rates/key/rate-documents.zip',
                                sha256: 'sha123',
                                documentType: 'RATE_DOCUMENTS',
                                createdAt: '2024-01-15T00:00:00.000Z',
                                downloadUrl: s3DlUrl,
                            },
                        ],
                        formData: mockRateForm({
                            rateCertificationName:
                                'MCR-MN-0003-PMAP-RATE-20240301-20250301-AMENDMENT-20240301',
                            supportingDocuments: mockRateSupportingDocuments(),
                            certifyingActuaryContacts: [
                                mockActuaryContact({
                                    id: 'certifyingActuaryContacts1',
                                }),
                            ],
                            addtlActuaryContacts: [
                                mockActuaryContact({
                                    id: 'addtlActuaryContacts1',
                                }),
                            ],
                        }),
                    },
                ],
            },
        ],
        ...partial,
    })
}

function mockContractPackageWithdrawn(
    contract: ContractWithQuestions
): ContractWithQuestions {
    return {
        ...contract,
        reviewStatus: 'WITHDRAWN',
        consolidatedStatus: 'WITHDRAWN',
        status: 'RESUBMITTED',
        reviewStatusActions: [
            {
                __typename: 'ContractReviewStatusActions',
                dateApprovalReleasedToState: null,
                contractID: contract.id,
                updatedAt: new Date().toISOString(),
                updatedBy: {
                    __typename: 'UpdatedBy',
                    role: 'CMS_USER',
                    givenName: 'bob',
                    familyName: 'ddmas',
                    email: 'bob@dmas.mn.gov',
                },
                actionType: 'WITHDRAW',
                updatedReason: 'a valid note',
            },
        ],
    }
}

function mockContractPackageApproved(
    partial?: Partial<ContractWithQuestions>,
    contractId?: string
): ContractWithQuestions {
    const contractID = contractId || 'test-abc-123'
    return mockContract({
        initiallySubmittedAt: '2024-11-27T00:00:00.000Z',
        draftRates: [],
        reviewStatusActions: [
            {
                dateApprovalReleasedToState: null,
                updatedAt: '2100-01-01T00:00:00.000Z',
                updatedBy: mockUpdatedBy({
                    email: 'zuko@example.com',
                    role: 'CMS_USER',
                    familyName: 'Hotman',
                    givenName: 'Zuko',
                }),
                updatedReason: 'all required documents sent',
                contractID,
                actionType: 'MARK_AS_APPROVED',
                __typename: 'ContractReviewStatusActions',
            },
        ],
        withdrawnRates: [],
        questions: mockContractQuestions(contractID),
        reviewStatus: 'APPROVED',
        consolidatedStatus: 'APPROVED',
        id: contractID,
        packageSubmissions: [
            {
                cause: 'CONTRACT_SUBMISSION',
                __typename: 'ContractPackageSubmission',
                submitInfo: updateInfoMock({
                    updatedAt: '2024-12-18T16:54:39.173Z',
                    updatedReason: 'contract submit',
                }),
                submittedRevisions: [],
                contractRevision: {
                    documentZipPackages: null,
                    __typename: 'ContractRevision',
                    contractName: 'MCR-MN-0005-SNBC',
                    createdAt: '2024-01-01T00:00:00.000Z',
                    updatedAt: '2024-12-18T16:54:39.173Z',
                    id: '123',
                    contractID,
                    submitInfo: updateInfoMock({
                        updatedAt: new Date().toISOString(),
                        updatedReason: 'contract submit',
                    }),
                    unlockInfo: null,
                    formData: mockAmendmentForm({
                        supportingDocuments: mockContractSupportingDocuments(),
                    }),
                },
                rateRevisions: [
                    {
                        unlockInfo: null,
                        submitInfo: null,
                        documentZipPackages: null,
                        __typename: 'RateRevision',
                        ratePosition: null,
                        id: '1234',
                        rateID: '123',
                        createdAt: '2023-01-01T00:00:00.000Z',
                        updatedAt: '2023-01-01T00:00:00.000Z',
                        formData: mockRateForm({
                            rateCertificationName: 'rate cert',
                            supportingDocuments: mockRateSupportingDocuments(),
                            addtlActuaryContacts: [mockActuaryContact()],
                        }),
                    },
                ],
            },
        ],
        ...partial,
    })
}

function mockContractPackageApprovedWithQuestions(
    partial?: Partial<ContractWithQuestions>,
    contractId?: string
): ContractWithQuestions {
    const contractID = contractId || 'test-abc-123'

    return {
        ...mockContractPackageApproved(),
        questions: mockContractQuestions(contractID),
        ...partial,
    }
}

function mockContractPackageSubmittedWithRevisions(
    partial?: Partial<ContractWithQuestions>
): ContractWithQuestions {
    const contractID = partial?.id || 'test-abc-123'
    return mockContract({
        initiallySubmittedAt: '2024-01-01T00:00:00.000Z',
        withdrawnRates: [],
        questions: mockContractQuestions(contractID),
        id: contractID,
        packageSubmissions: [
            {
                __typename: 'ContractPackageSubmission',
                cause: 'CONTRACT_SUBMISSION',
                submitInfo: updateInfoMock({
                    updatedAt: '2024-03-03T16:54:39.173Z',
                    updatedReason: 'submit 3',
                }),
                submittedRevisions: [mockContractRevision('3', { contractID })],
                contractRevision: mockContractRevision('3', {
                    contractID,
                    unlockInfo: updateInfoMock({
                        updatedAt: '2024-03-01T17:54:39.173Z',
                        updatedBy: mockUpdatedBy({
                            email: 'zuko@example.com',
                            role: 'CMS_USER',
                            givenName: 'Zuko',
                            familyName: 'Hotman',
                        }),
                        updatedReason: 'prepare to add documents',
                    }),
                }),
                rateRevisions: [mockRateRevision('3')],
            },
            {
                __typename: 'ContractPackageSubmission',
                cause: 'CONTRACT_SUBMISSION',
                submitInfo: updateInfoMock({
                    updatedAt: '2024-02-02T17:45:39.173Z',
                    updatedReason: 'submit 2',
                }),
                submittedRevisions: [mockContractRevision('2', { contractID })],
                contractRevision: mockContractRevision('2', {
                    contractID,
                    unlockInfo: updateInfoMock({
                        updatedAt: '2024-01-25T21:13:56.174Z',
                        updatedBy: mockUpdatedBy({
                            email: 'zuko@example.com',
                            role: 'CMS_USER',
                            givenName: 'Zuko',
                            familyName: 'Hotman',
                        }),
                        updatedReason: 'test',
                    }),
                }),
                rateRevisions: [mockRateRevision('2')],
            },
            {
                __typename: 'ContractPackageSubmission',
                cause: 'CONTRACT_SUBMISSION',
                submitInfo: updateInfoMock({
                    updatedAt: '2024-01-01T11:14:39.173Z',
                    updatedReason: 'submit 1',
                }),
                submittedRevisions: [mockContractRevision('1', { contractID })],
                contractRevision: mockContractRevision('1', { contractID }),
                rateRevisions: [mockRateRevision('1')],
            },
        ],
        ...partial,
    })
}

// this package has val-like data - different versions have different descriptions and programs and package names
function mockContractPackageWithDifferentProgramsInRevisions(): ContractWithQuestions {
    return mockContract({
        initiallySubmittedAt: '2024-05-07T00:00:00Z',
        withdrawnRates: [],
        questions: mockEmptyContractQuestions(),
        id: 'e670adsfdfadsfc',
        status: 'RESUBMITTED',
        consolidatedStatus: 'RESUBMITTED',
        createdAt: '2024-05-07T19:44:53.732Z',
        updatedAt: '2024-05-07T19:44:53.732Z',
        lastUpdatedForDisplay: '2024-05-07T19:44:53.732Z',
        webURL: 'https://testmcreview.example/submissions/e670adsfdfadsfc',
        stateCode: 'FL',
        state: {
            code: 'FL',
            name: 'Florida',
            programs: [
                {
                    deprecatedByProgramId: null,
                    id: '712277fb-f43f-4eb5-98c5-6c6a97509201',
                    name: 'NEMT',
                    fullName: 'Non-Emergency Medical Transportation',
                    isRateProgram: false,
                    isDeprecated: false,
                    __typename: 'Program',
                },
                {
                    deprecatedByProgramId: null,
                    id: '037af66b-81eb-4472-8b80-01edf17d12d9',
                    name: 'PCCMe',
                    fullName: 'Healthy Start MomCare Network, Inc.',
                    isRateProgram: false,
                    isDeprecated: false,
                    __typename: 'Program',
                },
                {
                    deprecatedByProgramId: null,
                    id: '5c10fe9f-bec9-416f-a20c-718b152ad633',
                    name: 'MMA',
                    fullName: 'Managed Medical Assistance Program',
                    isRateProgram: false,
                    isDeprecated: false,
                    __typename: 'Program',
                },
                {
                    deprecatedByProgramId: null,
                    id: '3b8d8fa1-1fa6-4504-9c5b-ef522877fe1e',
                    name: 'LTC',
                    fullName: 'Long-term Care Program',
                    isRateProgram: false,
                    isDeprecated: false,
                    __typename: 'Program',
                },
                {
                    deprecatedByProgramId: null,
                    id: '08d114c2-0c01-4a1a-b8ff-e2b79336672d',
                    name: 'Dental',
                    fullName: 'Prepaid Dental Health Program',
                    isRateProgram: false,
                    isDeprecated: false,
                    __typename: 'Program',
                },
            ],
            __typename: 'State',
        },
        stateNumber: 221,
        packageSubmissions: [
            {
                cause: 'CONTRACT_SUBMISSION',
                submitInfo: updateInfoMock({
                    updatedAt: '2024-05-08T17:42:52.696Z',
                    updatedBy: mockUpdatedBy({
                        email: 'mc-review-team@truss.works',
                    }),
                    updatedReason: 'testing 4100',
                }),
                submittedRevisions: [
                    {
                        id: 'a334b516-f219-47ac-aedf-97c93b18d7d6',
                        createdAt: '2024-05-07T19:49:36.173Z',
                        updatedAt: '2024-05-08T17:42:52.696Z',
                        contractName: 'MCR-FL-0221-DENTAL',
                        contractID: 'e670adsfdfadsfc',
                        submitInfo: updateInfoMock({
                            updatedAt: '2024-05-08T17:42:52.696Z',
                            updatedBy: mockUpdatedBy({
                                email: 'team@example.com',
                            }),
                            updatedReason: 'testing 4100',
                        }),
                        unlockInfo: updateInfoMock({
                            updatedAt: '2024-05-07T19:49:36.175Z',
                            updatedBy: mockUpdatedBy({
                                email: 'team@example.com',
                                role: 'CMS_USER',
                                givenName: 'Zuko',
                                familyName: 'Hotman',
                            }),
                            updatedReason: 'test',
                        }),
                        formData: mockChipForm({
                            supportingDocuments: [
                                mockDocument({
                                    id: 'State User Manual - MC-Review - January 2024.pdf',
                                    name: 'State User Manual - MC-Review - January 2024.pdf',
                                    s3URL: 's3://uploads-val-uploads-798659716464/b88e8dd1-f4f1-4d39-8591-645b64a15e27.pdf/State User Manual - MC-Review - January 2024.pdf',
                                    sha256: 'fakeSha',
                                    dateAdded: '2024-05-08T00:00:00.000Z',
                                }),
                            ],
                            contractDocuments: [
                                mockDocument({
                                    id: 'Test document.pdf',
                                    name: 'Test document.pdf',
                                    s3URL: 's3://uploads-val-uploads-798659716464/63f44255-e82a-4156-996c-876a1ca86768.pdf/Test document.pdf',
                                    sha256: 'fakeSha',
                                    dateAdded: '2024-05-08T00:00:00.000Z',
                                }),
                            ],
                        }),
                        __typename: 'ContractRevision',
                    },
                ],
                contractRevision: {
                    documentZipPackages: null,
                    id: 'a334b516-f219-47ac-aedf-97c93b18d7d6',
                    createdAt: '2024-05-07T19:49:36.173Z',
                    updatedAt: '2024-05-08T17:42:52.696Z',
                    contractName: 'MCR-FL-0221-DENTAL',
                    contractID: 'e670adsfdfadsfc',
                    submitInfo: updateInfoMock({
                        updatedAt: '2024-05-08T17:42:52.696Z',
                        updatedBy: mockUpdatedBy({ email: 'team@example.com' }),
                        updatedReason: 'testing 4100',
                    }),
                    unlockInfo: updateInfoMock({
                        updatedAt: '2024-05-07T19:49:36.175Z',
                        updatedBy: mockUpdatedBy({
                            email: 'team@example.com',
                            role: 'CMS_USER',
                            givenName: 'Zuko',
                            familyName: 'Hotman',
                        }),
                        updatedReason: 'test',
                    }),
                    formData: mockChipForm({
                        supportingDocuments: [
                            mockDocument({
                                id: 'State User Manual - MC-Review - January 2024.pdf',
                                name: 'State User Manual - MC-Review - January 2024.pdf',
                                s3URL: 's3://uploads-val-uploads-798659716464/b88e8dd1-f4f1-4d39-8591-645b64a15e27.pdf/State User Manual - MC-Review - January 2024.pdf',
                                sha256: 'fakeSha',
                                dateAdded: '2024-05-08T00:00:00.000Z',
                            }),
                        ],
                    }),
                    __typename: 'ContractRevision',
                },
                rateRevisions: [],
                __typename: 'ContractPackageSubmission',
            },
            {
                cause: 'CONTRACT_SUBMISSION',
                submitInfo: updateInfoMock({
                    updatedAt: '2024-05-07T19:46:19.376Z',
                    updatedBy: mockUpdatedBy({ email: 'team@example.com' }),
                    updatedReason: 'Initial submission',
                }),
                submittedRevisions: [
                    {
                        id: '5e124160-8ac5-4d6f-9733-c5e8723c5af6',
                        createdAt: '2024-05-07T19:44:53.732Z',
                        updatedAt: '2024-05-07T19:46:19.377Z',
                        contractName: 'MCR-FL-0221-PCCME',
                        contractID: 'e670adsfdfadsfc',
                        submitInfo: updateInfoMock({
                            updatedAt: '2024-05-07T19:46:19.376Z',
                            updatedBy: mockUpdatedBy({
                                email: 'team@example.com',
                            }),
                            updatedReason: 'Initial submission',
                        }),
                        unlockInfo: null,
                        formData: mockChipForm({
                            programIDs: [
                                '037af66b-81eb-4472-8b80-01edf17d12d9',
                            ],
                            submissionDescription: 'test',
                        }),
                        __typename: 'ContractRevision',
                    },
                ],
                contractRevision: {
                    documentZipPackages: null,
                    id: '5e124160-8ac5-4d6f-9733-c5e8723c5af6',
                    createdAt: '2024-05-07T19:44:53.732Z',
                    updatedAt: '2024-05-07T19:46:19.377Z',
                    contractName: 'MCR-FL-0221-PCCME',
                    contractID: 'e670adsfdfadsfc',
                    submitInfo: updateInfoMock({
                        updatedAt: '2024-05-07T19:46:19.376Z',
                        updatedBy: mockUpdatedBy({ email: 'team@example.com' }),
                        updatedReason: 'Initial submission',
                    }),
                    unlockInfo: null,
                    formData: mockChipForm({
                        programIDs: ['037af66b-81eb-4472-8b80-01edf17d12d9'],
                        submissionDescription: 'test',
                    }),
                    __typename: 'ContractRevision',
                },
                rateRevisions: [],
                __typename: 'ContractPackageSubmission',
            },
        ],
    })
}

function mockContractPackageUnlockedWithUnlockedType({
    formData,
    ...partial
}: Partial<UnlockedContract> & {
    formData?: Partial<ContractFormData>
} = {}): UnlockedContract {
    const contractID = partial.id ?? 'test-abc-123'
    return {
        dateContractDocsExecuted: null,
        reviewStatusActions: null,
        status: 'UNLOCKED',
        reviewStatus: 'UNDER_REVIEW',
        consolidatedStatus: 'UNLOCKED',
        __typename: 'UnlockedContract',
        createdAt: '2023-01-01T16:54:39.173Z',
        updatedAt: '2024-12-01T16:54:39.173Z',
        lastUpdatedForDisplay: '2024-12-01T16:54:39.173Z',
        initiallySubmittedAt: '2023-01-01T00:00:00.000Z',
        id: contractID,
        webURL: 'https://testmcreview.example/submissions/test-abc-123',
        stateCode: 'MN',
        state: mockMNState(),
        stateNumber: 5,
        contractSubmissionType: 'HEALTH_PLAN',
        mccrsID: '1234',
        draftRevision: {
            documentZipPackages: null,
            __typename: 'ContractRevision',
            contractID,
            submitInfo: null,
            unlockInfo: updateInfoMock({
                updatedAt: '2023-01-05T16:54:39.173Z',
                updatedBy: mockUpdatedBy({ email: 'cms@example.com' }),
                updatedReason: 'unlocked for a test',
            }),
            id: 'unlocked-123',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            contractName: 'MCR-MN-0005-SNBC',
            formData: mockAmendmentForm({
                contractDateStart: '2023-02-02',
                contractDateEnd: '2024-02-02',
                submissionDescription: 'An updated submission',
                stateContacts: [mockStateContact()],
                contractDocuments: [
                    mockDocument({
                        id: 'one two',
                        s3URL: 's3://bucketname/one-two/one-two.png',
                        name: 'one two',
                        dateAdded: '2023-02-02T00:00:00.000Z',
                    }),
                ],
                ...formData,
            }),
        },

        draftRates: [
            {
                __typename: 'Rate',
                ratePosition: null,
                initiallySubmittedAt: null,
                id: 'unlocked-rate-123',
                webURL: 'https://testmcreview.example/rates/unlocked-rate-123',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                status: 'SUBMITTED',
                reviewStatus: 'UNDER_REVIEW',
                consolidatedStatus: 'SUBMITTED',
                reviewStatusActions: [],
                stateCode: 'MN',
                revisions: [],
                state: mockMNState(),
                stateNumber: 5,
                parentContractID: contractID,
                draftRevision: {
                    submitInfo: null,
                    documentZipPackages: null,
                    __typename: 'RateRevision',
                    ratePosition: null,
                    id: 'unlocked-rr-123',
                    rateID: '456',
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                    unlockInfo: updateInfoMock({
                        updatedAt: new Date().toISOString(),
                        updatedBy: mockUpdatedBy({ email: 'cms@example.com' }),
                        updatedReason: 'unlocked for a test',
                    }),
                    formData: mockRateForm({
                        rateDateStart: '2020-02-02',
                        rateDateEnd: '2021-02-02',
                        rateDocuments: [
                            mockDocument({
                                s3URL: 's3://bucketname/key/rate',
                                name: 'rate',
                                dateAdded: '2023-03-02T00:00:00.000Z',
                            }),
                        ],
                        deprecatedRateProgramIDs: [
                            'd95394e5-44d1-45df-8151-1cc1ee66f10',
                        ],
                    }),
                },
            },
        ],
        withdrawnRates: [],
        packageSubmissions: [
            {
                __typename: 'ContractPackageSubmission',
                cause: 'CONTRACT_SUBMISSION',
                submitInfo: updateInfoMock({
                    updatedAt: '2023-01-01T16:54:39.173Z',
                    updatedReason: 'initial submission',
                }),
                submittedRevisions: [
                    {
                        __typename: 'ContractRevision',
                        contractName: 'MCR-MN-0005-SNBC',
                        createdAt: '2024-01-01T00:00:00.000Z',
                        updatedAt: '2023-01-01T16:54:39.173Z',
                        contractID,
                        submitInfo: updateInfoMock({
                            updatedAt: '2023-01-01T16:54:39.173Z',
                            updatedReason: 'initial submission',
                        }),
                        unlockInfo: null,
                        id: 'unlocked-2234',
                        formData: mockAmendmentForm({
                            contractDateStart: '2023-01-01',
                            contractDateEnd: '2024-01-01',
                            submissionDescription: 'An initial submission',
                            contractDocuments: [
                                mockDocument({
                                    id: 'contract',
                                    s3URL: 's3://bucketname/key/contract',
                                    name: 'contract',
                                    dateAdded: new Date().toISOString(),
                                }),
                            ],
                        }),
                    },
                ],
                contractRevision: {
                    documentZipPackages: null,
                    __typename: 'ContractRevision',
                    contractID,
                    contractName: 'MCR-MN-0005-SNBC',
                    createdAt: '2024-01-01T00:00:00.000Z',
                    updatedAt: '2024-01-01T18:54:39.173Z',
                    submitInfo: updateInfoMock({
                        updatedAt: '2024-01-01T18:54:39.173Z',
                        updatedReason: 'initial submission',
                    }),
                    unlockInfo: null,
                    id: 'unlocked-2234',
                    formData: mockAmendmentForm({
                        contractDateStart: '2023-01-01',
                        contractDateEnd: '2024-01-01',
                        submissionDescription: 'An initial submission',
                        contractDocuments: [
                            mockDocument({
                                id: 'contract',
                                s3URL: 's3://bucketname/key/contract',
                                name: 'contract',
                                dateAdded: new Date().toISOString(),
                            }),
                        ],
                    }),
                },
                rateRevisions: [
                    {
                        unlockInfo: null,
                        documentZipPackages: null,
                        __typename: 'RateRevision',
                        ratePosition: null,
                        id: 'unlocked-rr-1234',
                        rateID: '456',
                        createdAt: '2023-01-01T00:00:00.000Z',
                        updatedAt: '2023-01-01T00:00:00.000Z',
                        submitInfo: updateInfoMock({
                            updatedAt: '2024-01-01T00:00:00.000Z',
                            updatedReason: 'initial submission',
                        }),
                        formData: mockRateForm({
                            rateDateStart: '2020-01-01',
                            rateDateEnd: '2021-01-01',
                            rateDocuments: [
                                mockDocument({
                                    id: 'rate',
                                    s3URL: 's3://bucketname/key/rate',
                                    name: 'rate',
                                    dateAdded: new Date().toISOString(),
                                }),
                            ],
                            deprecatedRateProgramIDs: [
                                'ea16a6c0-5fc6-4df8-adac-c627e76660ab',
                            ],
                            addtlActuaryContacts: [mockActuaryContact()],
                            packagesWithSharedRateCerts: [
                                {
                                    __typename: 'PackageWithSameRate',
                                    packageStatus: null,
                                    packageName: 'testABC1',
                                    packageId: 'test-abc-1',
                                },
                            ],
                        }),
                    },
                ],
            },
        ],
        ...partial,
    }
}

function mockContractFormData(
    partial?: Partial<ContractFormData>
): ContractFormData {
    return mockAmendmentForm({
        contractDateStart: '2023-01-01',
        contractDateEnd: '2023-12-31',
        supportingDocuments: mockContractSupportingDocuments(),
        stateContacts: [mockStateContact()],
        contractDocuments: [
            mockDocument({
                id: 'contract document',
                s3URL: 's3://bucketname/one-two/one-two.png',
                name: 'contract document',
                dateAdded: '2024-01-01T00:00:00.000Z',
                downloadURL: s3DlUrl,
            }),
        ],
        ...partial,
    })
}

function mockEQRODraftFormData(
    overrides?: Partial<ContractFormData>
): ContractFormData {
    return mockEqroForm({
        populationCovered: 'MEDICAID_AND_CHIP',
        managedCareEntities: ['MCO'],
        eqroProvisionNewMcoEqrRelatedActivities: false,
        ...overrides,
    })
}

function mockEQROContractPackageDraft({
    formData,
    ...partial
}: DraftContractOverrides = {}): ContractWithQuestions {
    return mockContractPackageDraft({
        contractSubmissionType: 'EQRO',
        draftRates: [],
        draftRevision: mockContractRevision(undefined, {
            submitInfo: null,
            unlockInfo: null,
            contractID: partial.id ?? 'test-abc-123',
            formData: mockEQRODraftFormData({
                eqroProvisionChipEqrRelatedActivities: true,
                ...formData,
            }),
        }),
        ...partial,
    })
}

function mockEBContractPackageDraft(
    partial?: Partial<ContractWithQuestions>
): ContractWithQuestions {
    return mockContractPackageDraft({
        contractSubmissionType: 'ENROLLMENT_BROKER',
        draftRates: [],
        draftRevision: mockContractRevision(undefined, {
            submitInfo: null,
            unlockInfo: null,
            contractID: partial?.id ?? 'test-abc-123',
            formData: mockContractFormData({
                contractType: 'AMENDMENT',
                submissionType: 'CONTRACT_ONLY',
                ebNewContractor: true,
                ebBaseContractInMCReview: false,
                ebPreviousAmendmentInMCReview: true,
                ebAmendmentNumber: 'Amendment 2',
                ebStateContractIdentifier: 'EB-2026-001',
                ebContractor: {
                    __typename: 'EBContractor',
                    id: '161a7110-e8fc-43d3-b859-8c75f4680a3b',
                    name: 'ALIGHT SOLUTIONS CARIBE Inc.',
                    isDeprecated: false,
                },
            }),
        }),
        ...partial,
    })
}

function mockUpdateContractDraftRevisionInput(
    partial?: Partial<
        ContractDraftRevisionFormDataInput &
            Pick<
                ContractFormData,
                'ebContractor' | 'ilosExternalRates' | '__typename'
            >
    >
): ContractDraftRevisionFormDataInput {
    const {
        __typename, // strip out __typename. arguments could contain them, but input type errors when present
        ...formData
    } = partial ?? {}
    if (
        formData.ebContractorID === undefined &&
        formData.ebContractor !== undefined
    ) {
        formData.ebContractorID = formData.ebContractor?.id ?? null
    }
    delete formData.ebContractor
    delete formData.ilosExternalRates

    const contractDocuments: GenericDocumentInput[] = partial?.contractDocuments
        ? partial?.contractDocuments.map((doc) => ({
              name: doc.name,
              s3URL: doc.s3URL,
              sha256: doc.sha256,
              downloadURL: doc.downloadURL,
          }))
        : [
              {
                  s3URL: 's3://bucketname/one-two/one-two.png',
                  sha256: 'fakesha',
                  name: 'contract document',
                  downloadURL: s3DlUrl,
              },
          ]

    const supportingDocuments: GenericDocumentInput[] =
        partial?.supportingDocuments
            ? partial?.supportingDocuments.map((doc) => ({
                  name: doc.name,
                  s3URL: doc.s3URL,
                  sha256: doc.sha256,
                  downloadURL: doc.downloadURL,
              }))
            : [
                  {
                      s3URL: 's3://bucketname/key/contractsupporting1',
                      sha256: 'fakesha',
                      name: 'contractSupporting1',
                      downloadURL: s3DlUrl,
                  },
                  {
                      s3URL: 's3://bucketname/key/contractSupporting2',
                      sha256: 'fakesha',
                      name: 'contractSupporting2',
                      downloadURL: s3DlUrl,
                  },
              ]

    const stateContacts: StateContactInput[] = partial?.stateContacts
        ? partial.stateContacts.map((contact) => ({
              name: contact.name,
              familyName: contact.familyName,
              givenName: contact.givenName,
              suffix: contact.suffix,
              titleRole: contact.titleRole,
              email: contact.email,
          }))
        : [
              {
                  name: 'State Contact',
                  givenName: 'State',
                  familyName: 'Contact',
                  suffix: '1',
                  titleRole: 'Test State Contact 1',
                  email: 'actuarycontact1@test.com',
              },
          ]

    return {
        programIDs: ['abbdf9b0-c49e-4c4c-bb6f-040cb7b51cce'],
        populationCovered: 'MEDICAID',
        submissionType: 'CONTRACT_AND_RATES',
        riskBasedContract: true,
        dsnpContract: true,
        submissionDescription: 'A real submission',
        contractType: 'AMENDMENT',
        contractExecutionStatus: 'EXECUTED',
        contractDateStart: '2023-01-01',
        contractDateEnd: '2023-12-31',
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
            'everything meets regulatory attestation',
        ...formData,
        contractDocuments,
        supportingDocuments,
        stateContacts,
    }
}

const mockEmptyDraftContractAndRate = (): ContractWithQuestions =>
    mockContractPackageDraft({
        draftRevision: {
            documentZipPackages: null,
            __typename: 'ContractRevision',
            submitInfo: null,
            unlockInfo: null,
            id: '123',
            contractID: 'test-abc-123',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            contractName: 'MCR-0005-alvhalfhdsalfee',
            formData: mockBaseContractForm({
                populationCovered: null,
                contractType: null,
                contractExecutionStatus: null,
                statutoryRegulatoryAttestation: false,
                programIDs: [],
                submissionType: 'CONTRACT_AND_RATES',
                supportingDocuments: mockContractSupportingDocuments(),
                contractDocuments: [
                    mockDocument({
                        id: 'contract document',
                        s3URL: 's3://bucketname/one-two/one-two.png',
                        name: 'contract document',
                        dateAdded: '2024-01-01T00:00:00.000Z',
                        downloadURL: s3DlUrl,
                    }),
                ],
                managedCareEntities: [],
                federalAuthorities: [],
            }),
        },
        draftRates: [
            {
                __typename: 'Rate',
                ratePosition: null,
                initiallySubmittedAt: null,
                id: '123',
                webURL: 'https://testmcreview.example/rates/123',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                status: 'DRAFT',
                reviewStatus: 'UNDER_REVIEW',
                consolidatedStatus: 'DRAFT',
                reviewStatusActions: [],
                stateCode: 'MN',
                revisions: [],
                state: mockMNState(),
                stateNumber: 5,
                parentContractID: 'test-abc-123',
                draftRevision: {
                    unlockInfo: null,
                    submitInfo: null,
                    documentZipPackages: null,
                    __typename: 'RateRevision',
                    ratePosition: null,
                    id: '123',
                    rateID: '123',
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                    formData: mockRateForm({
                        rateType: null,
                        rateCapitationType: null,
                        rateDateStart: null,
                        rateDateEnd: null,
                        rateDateCertified: null,
                        amendmentEffectiveDateStart: null,
                        amendmentEffectiveDateEnd: null,
                        actuaryCommunicationPreference: null,
                        rateDocuments: [
                            mockDocument({
                                id: 'rate certification',
                                s3URL: 's3://bucketname/key/rate',
                                name: 'rate certification',
                                dateAdded: '2024-01-13T00:00:00.000Z',
                                downloadURL: s3DlUrl,
                            }),
                        ],
                        supportingDocuments: [
                            mockDocument({
                                id: 'rateSupporting1',
                                s3URL: 's3://bucketname/key/ratesupporting1',
                                name: 'rateSupporting1',
                                dateAdded: '2024-01-15T00:00:00.000Z',
                                downloadURL: s3DlUrl,
                            }),
                            mockDocument({
                                id: 'rateSupporting2',
                                s3URL: 's3://bucketname/key/rateSupporting2',
                                name: 'rateSupporting2',
                                dateAdded: '2024-01-13T00:00:00.000Z',
                                downloadURL: s3DlUrl,
                            }),
                        ],
                        rateProgramIDs: [],
                        consolidatedRateProgramIDs: [],
                        certifyingActuaryContacts: [
                            mockActuaryContact({
                                actuarialFirm: null,
                                name: '',
                                givenName: '',
                                familyName: '',
                                suffix: '',
                                titleRole: '',
                                email: '',
                            }),
                        ],
                        addtlActuaryContacts: [
                            mockActuaryContact({
                                actuarialFirm: null,
                                name: '',
                                givenName: '',
                                familyName: '',
                                suffix: '',
                                titleRole: '',
                                email: '',
                            }),
                        ],
                    }),
                },
            },
        ],
        withdrawnRates: [],
    })

const mockWithdrawnRates = (
    parentContractID?: string
): NonNullable<ContractWithQuestions['withdrawnRates']> => {
    return [
        {
            initiallySubmittedAt: null,
            reviewStatusActions: null,
            __typename: 'Rate',
            ratePosition: null,
            id: '1234',
            webURL: 'https://testmcreview.example/rates/1234',
            createdAt: '2021-01-01T00:00:00.000Z',
            updatedAt: '2021-01-01T00:00:00.000Z',
            status: 'SUBMITTED',
            reviewStatus: 'WITHDRAWN',
            consolidatedStatus: 'WITHDRAWN',
            state: mockMNState(),
            stateCode: 'MN',
            stateNumber: 5,
            parentContractID: parentContractID ?? 'test-abc-123',
            revisions: [],
            packageSubmissions: [
                {
                    __typename: 'RatePackageSubmission',
                    cause: 'CONTRACT_SUBMISSION',
                    submitInfo: updateInfoMock({
                        updatedAt: '2021-01-01T00:00:00.000Z',
                        updatedBy: mockUpdatedBy({
                            email: 'testCMS@example.com',
                            familyName: 'Hotman',
                            givenName: 'Zuko',
                            role: 'CMS_USER',
                        }),
                        updatedReason: 'Withdrawn rate reason',
                    }),
                    contractRevisions: [],
                    rateRevision: {
                        unlockInfo: null,
                        submitInfo: null,
                        documentZipPackages: null,
                        __typename: 'RateRevision',
                        ratePosition: null,
                        id: 'test-rate-revision-id',
                        rateID: '1234',
                        createdAt: '2021-01-01T00:00:00.000Z',
                        updatedAt: '2021-01-01T00:00:00.000Z',
                        formData: {
                            ...mockRateRevision().formData,
                            rateCertificationName: 'WITHDRAWN-RATE-1-NAME',
                        },
                    },
                    submittedRevisions: [],
                },
            ],
        },
        {
            initiallySubmittedAt: null,
            reviewStatusActions: null,
            __typename: 'Rate',
            ratePosition: null,
            id: '5678',
            webURL: 'https://testmcreview.example/rates/5678',
            createdAt: '2021-01-01T00:00:00.000Z',
            updatedAt: '2021-01-01T00:00:00.000Z',
            status: 'SUBMITTED',
            reviewStatus: 'WITHDRAWN',
            consolidatedStatus: 'WITHDRAWN',
            state: mockMNState(),
            stateCode: 'MN',
            stateNumber: 5,
            parentContractID: parentContractID ?? 'test-abc-123',
            revisions: [],
            packageSubmissions: [
                {
                    __typename: 'RatePackageSubmission',
                    cause: 'CONTRACT_SUBMISSION',
                    submitInfo: updateInfoMock({
                        updatedAt: '2021-01-01T00:00:00.000Z',
                        updatedBy: mockUpdatedBy({
                            email: 'testCMS@example.com',
                            familyName: 'Hotman',
                            givenName: 'Zuko',
                            role: 'CMS_USER',
                        }),
                        updatedReason: 'Withdrawn rate reason',
                    }),
                    contractRevisions: [],
                    rateRevision: {
                        unlockInfo: null,
                        submitInfo: null,
                        documentZipPackages: null,
                        __typename: 'RateRevision',
                        ratePosition: null,
                        id: 'test-rate-revision-5678',
                        rateID: '5678',
                        createdAt: '2021-01-01T00:00:00.000Z',
                        updatedAt: '2021-01-01T00:00:00.000Z',
                        formData: {
                            ...mockRateRevision().formData,
                            rateCertificationName: 'WITHDRAWN-RATE-2-NAME',
                        },
                    },
                    submittedRevisions: [],
                },
            ],
        },
    ]
}

function mockEqroSubmission(
    contractRevision: ContractRevision & {
        submitInfo: UpdateInformationFieldsFragment
    }
): ContractWithQuestions['packageSubmissions'][number] {
    // Only the full revision selects documentZipPackages.
    const { documentZipPackages, ...submittedRevision } = contractRevision
    return {
        __typename: 'ContractPackageSubmission',
        cause: 'CONTRACT_SUBMISSION',
        submitInfo: contractRevision.submitInfo,
        submittedRevisions: [submittedRevision],
        contractRevision: { ...submittedRevision, documentZipPackages },
        rateRevisions: [],
    }
}

function mockEqroContractSubmittedUnderReview(
    partial?: Partial<ContractWithQuestions>
): ContractWithQuestions {
    const contractID = partial?.id ?? 'ad66b22d-3323-45f9-8129-4afd4f1da7da'

    return mockContract({
        initiallySubmittedAt: '2026-03-23T16:35:27.729Z',
        reviewStatusActions: [
            {
                __typename: 'ContractReviewStatusActions',
                updatedAt: '2026-03-23T16:35:27.793Z',
                updatedBy: null,
                dateApprovalReleasedToState: null,
                updatedReason: null,
                contractID,
                actionType: 'UNDER_REVIEW',
            },
        ],
        withdrawnRates: [],
        questions: mockContractQuestions(contractID),
        id: contractID,
        createdAt: '2026-03-23T16:34:52.864Z',
        updatedAt: '2026-03-23T16:34:52.864Z',
        webURL: `http://localhost:3000/submissions/eqro/${contractID}`,
        lastUpdatedForDisplay: '2026-03-23T16:35:27.793Z',
        contractSubmissionType: 'EQRO',
        stateNumber: 3,
        packageSubmissions: [
            mockEqroSubmission({
                __typename: 'ContractRevision',
                id: '0dbdd00b-a196-4ca0-a812-2526bf6a757b',
                createdAt: '2026-03-23T16:34:52.864Z',
                updatedAt: '2026-03-23T16:35:27.733Z',
                contractID,
                contractName: 'MCR-MN-0003-SNBC',
                submitInfo: updateInfoMock({
                    updatedAt: '2026-03-23T16:35:27.729Z',
                    updatedBy: mockUpdatedBy({
                        email: 'aang@example.com',
                        familyName: 'Avatar',
                        givenName: 'Aang',
                    }),
                    updatedReason: 'Initial submission',
                }),
                unlockInfo: null,
                formData: mockEqroForm({
                    populationCovered: 'MEDICAID_AND_CHIP',
                    eqroProvisionChipEqrRelatedActivities: true,
                    submissionDescription: 'Subject To Review submission',
                    contractDocuments: [
                        mockEqroDocument(
                            'cb794cb3-fc1c-45f8-80e8-da8e4cb7148c',
                            '2026-03-23T16:35:27.729Z'
                        ),
                    ],
                    managedCareEntities: ['MCO', 'PIHP'],
                }),
                documentZipPackages: [
                    {
                        s3BucketName: null,
                        s3Key: null,
                        __typename: 'DocumentZipPackage',
                        id: '0a80bdef-c80a-4e1f-af77-f2cb8afcd3e0',
                        s3URL: 's3://local-uploads/zips/contracts/0dbdd00b-a196-4ca0-a812-2526bf6a757b/contract-documents.zip',
                        sha256: '27dec167a1764d7bdcad465f9b04e61c3a7253b879472332d3f92878d57c643b', // pragma: allowlist secret
                        documentType: 'CONTRACT_DOCUMENTS',
                        createdAt: '2026-03-23T16:35:27.853Z',
                        downloadUrl:
                            'http://localhost:4566/fake-zip-download-url',
                    },
                ],
            }),
        ],
        ...partial,
    })
}

function mockEqroContractSubmittedNotSubjectToReview(
    partial?: Partial<ContractWithQuestions>
): ContractWithQuestions {
    const contractID = partial?.id ?? 'ef95d436-36ed-474b-831d-95887e5aafbf'

    return mockContract({
        initiallySubmittedAt: '2026-03-23T17:01:31.902Z',
        reviewStatusActions: [
            {
                __typename: 'ContractReviewStatusActions',
                updatedAt: '2026-03-23T17:01:31.968Z',
                updatedBy: null,
                dateApprovalReleasedToState: null,
                updatedReason: null,
                contractID,
                actionType: 'NOT_SUBJECT_TO_REVIEW',
            },
        ],
        withdrawnRates: [],
        questions: mockContractQuestions(contractID),
        id: contractID,
        reviewStatus: 'NOT_SUBJECT_TO_REVIEW',
        consolidatedStatus: 'NOT_SUBJECT_TO_REVIEW',
        createdAt: '2026-03-23T17:01:08.048Z',
        updatedAt: '2026-03-23T17:01:08.048Z',
        webURL: `http://localhost:3000/submissions/eqro/${contractID}`,
        lastUpdatedForDisplay: '2026-03-23T17:01:31.968Z',
        contractSubmissionType: 'EQRO',
        stateNumber: 1,
        packageSubmissions: [
            mockEqroSubmission({
                __typename: 'ContractRevision',
                id: 'ceec98af-7808-4956-9e23-59a76314a308',
                createdAt: '2026-03-23T17:01:08.048Z',
                updatedAt: '2026-03-23T17:01:31.905Z',
                contractID,
                contractName: 'MCR-MN-0001-SNBC',
                submitInfo: updateInfoMock({
                    updatedAt: '2026-03-23T17:01:31.902Z',
                    updatedBy: mockUpdatedBy({
                        email: 'aang@example.com',
                        familyName: 'Avatar',
                        givenName: 'Aang',
                    }),
                    updatedReason: 'Initial submission',
                }),
                unlockInfo: null,
                formData: mockEqroForm({
                    eqroNewContractor: null,
                    eqroProvisionMcoNewOptionalActivity: null,
                    eqroProvisionNewMcoEqrRelatedActivities: null,
                }),
                documentZipPackages: [
                    {
                        s3BucketName: null,
                        s3Key: null,
                        __typename: 'DocumentZipPackage',
                        id: '67f89e06-0c48-41d0-933f-6568cc5fbdcf',
                        s3URL: 's3://local-uploads/zips/contracts/ceec98af-7808-4956-9e23-59a76314a308/contract-documents.zip',
                        sha256: '35cbb48907a7949c17342746913a63290431355b4dde8bd6be3171e8ea2d99be', // pragma: allowlist secret
                        documentType: 'CONTRACT_DOCUMENTS',
                        createdAt: '2026-03-23T17:01:32.033Z',
                        downloadUrl:
                            'http://localhost:4566/fake-zip-download-url',
                    },
                ],
            }),
        ],
        ...partial,
    })
}

function mockEqroContractResubmittedWithReviewStatusChange(
    partial?: Partial<ContractWithQuestions>
): ContractWithQuestions {
    const contractID = partial?.id ?? 'ef95d436-36ed-474b-831d-95887e5aafbf'

    return mockContract({
        initiallySubmittedAt: '2026-03-23T17:01:31.902Z',
        reviewStatusActions: [
            {
                __typename: 'ContractReviewStatusActions',
                updatedAt: '2026-03-23T17:10:31.209Z',
                updatedBy: null,
                dateApprovalReleasedToState: null,
                updatedReason: null,
                contractID,
                actionType: 'UNDER_REVIEW',
            },
            {
                __typename: 'ContractReviewStatusActions',
                updatedAt: '2026-03-23T17:01:31.968Z',
                updatedBy: null,
                dateApprovalReleasedToState: null,
                updatedReason: null,
                contractID,
                actionType: 'NOT_SUBJECT_TO_REVIEW',
            },
        ],
        withdrawnRates: [],
        questions: mockContractQuestions(contractID),
        id: contractID,
        status: 'RESUBMITTED',
        consolidatedStatus: 'RESUBMITTED',
        createdAt: '2026-03-23T17:01:08.048Z',
        updatedAt: '2026-03-23T17:01:08.048Z',
        webURL: `http://localhost:3000/submissions/eqro/${contractID}`,
        lastUpdatedForDisplay: '2026-03-23T17:10:31.209Z',
        contractSubmissionType: 'EQRO',
        stateNumber: 1,
        packageSubmissions: [
            mockEqroSubmission({
                __typename: 'ContractRevision',
                id: '3b09d953-1256-4fb5-8406-20d0e007be17',
                createdAt: '2026-03-23T17:09:40.003Z',
                updatedAt: '2026-03-23T17:10:31.155Z',
                contractID,
                contractName: 'MCR-MN-0001-SNBC',
                submitInfo: updateInfoMock({
                    updatedAt: '2026-03-23T17:10:31.154Z',
                    updatedBy: mockUpdatedBy({
                        email: 'aang@example.com',
                        familyName: 'Avatar',
                        givenName: 'Aang',
                    }),
                    updatedReason:
                        'Resubmitting to test that the contract is now subject to review',
                }),
                unlockInfo: updateInfoMock({
                    updatedAt: '2026-03-23T17:09:40.003Z',
                    updatedBy: mockUpdatedBy({
                        email: 'zuko@example.com',
                        role: 'CMS_USER',
                        familyName: 'Hotman',
                        givenName: 'Zuko',
                    }),
                    updatedReason:
                        'Unlocking submission to make it subject to review',
                }),
                formData: mockEqroForm({
                    contractDocuments: [
                        mockEqroDocument(
                            '8da9610f-d5e7-446c-a8ee-4fe2897783ff',
                            '2026-03-23T17:01:31.902Z'
                        ),
                    ],
                    managedCareEntities: ['PAHP', 'MCO'],
                }),
                documentZipPackages: [
                    {
                        s3BucketName: null,
                        s3Key: null,
                        __typename: 'DocumentZipPackage',
                        id: 'afcf886c-260d-42b3-a289-e8086a3d6daf',
                        s3URL: 's3://local-uploads/zips/contracts/3b09d953-1256-4fb5-8406-20d0e007be17/contract-documents.zip',
                        sha256: '6210ed5430be21218af24cc2d9b808e2db52c7e65194adab766c44aab6499b53', // pragma: allowlist secret
                        documentType: 'CONTRACT_DOCUMENTS',
                        createdAt: '2026-03-23T17:10:31.269Z',
                        downloadUrl:
                            'http://localhost:4566/fake-zip-download-url',
                    },
                ],
            }),
            mockEqroSubmission({
                __typename: 'ContractRevision',
                id: 'ceec98af-7808-4956-9e23-59a76314a308',
                createdAt: '2026-03-23T17:01:08.048Z',
                updatedAt: '2026-03-23T17:01:31.905Z',
                contractID,
                contractName: 'MCR-MN-0001-SNBC',
                submitInfo: updateInfoMock({
                    updatedAt: '2026-03-23T17:01:31.902Z',
                    updatedBy: mockUpdatedBy({
                        email: 'aang@example.com',
                        familyName: 'Avatar',
                        givenName: 'Aang',
                    }),
                    updatedReason: 'Initial submission',
                }),
                unlockInfo: null,
                formData: mockEqroForm({
                    eqroNewContractor: null,
                    eqroProvisionMcoNewOptionalActivity: null,
                    eqroProvisionNewMcoEqrRelatedActivities: null,
                }),
                documentZipPackages: [
                    {
                        s3BucketName: null,
                        s3Key: null,
                        __typename: 'DocumentZipPackage',
                        id: '67f89e06-0c48-41d0-933f-6568cc5fbdcf',
                        s3URL: 's3://local-uploads/zips/contracts/ceec98af-7808-4956-9e23-59a76314a308/contract-documents.zip',
                        sha256: '35cbb48907a7949c17342746913a63290431355b4dde8bd6be3171e8ea2d99be', // pragma: allowlist secret
                        documentType: 'CONTRACT_DOCUMENTS',
                        createdAt: '2026-03-23T17:01:32.033Z',
                        downloadUrl:
                            'http://localhost:4566/fake-zip-download-url',
                    },
                ],
            }),
        ],
        ...partial,
    })
}

const mockContractStripped = (
    partial?: Partial<ContractStripped>
): ContractStripped => ({
    __typename: 'ContractStripped',
    id: 'test-stripped-contract-123',
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-03-01T00:00:00.000Z',
    status: 'SUBMITTED',
    reviewStatus: 'UNDER_REVIEW',
    consolidatedStatus: 'SUBMITTED',
    initiallySubmittedAt: '2024-01-15T00:00:00.000Z',
    lastUpdatedForDisplay: '2024-03-01T00:00:00.000Z',
    stateCode: 'MN',
    state: mockMNState(),
    stateNumber: 5,
    contractSubmissionType: 'HEALTH_PLAN',
    reviewStatusActions: [],
    draftRevision: null,
    latestSubmittedRevision: {
        __typename: 'ContractRevisionStripped',
        id: 'test-stripped-revision-123',
        contractID: 'test-stripped-contract-123',
        createdAt: '2024-01-15T00:00:00.000Z',
        updatedAt: '2024-01-15T00:00:00.000Z',
        contractName: 'MCR-MN-0005-SNBC',
        submitInfo: updateInfoMock({
            updatedAt: '2024-01-15T00:00:00.000Z',
            updatedReason: 'Initial submission',
        }),
        unlockInfo: null,
        formData: {
            __typename: 'ContractFormDataStripped',
            programIDs: ['d95394e5-44d1-45df-8151-1cc1ee66f100'],
            populationCovered: 'MEDICAID',
            submissionType: 'CONTRACT_AND_RATES',
            contractType: 'BASE',
            managedCareEntities: ['MCO'],
        },
    },
    ...partial,
})

const mockEQROContractStripped = (
    partial?: Partial<ContractStripped>
): ContractStripped =>
    mockContractStripped({
        id: 'test-stripped-eqro-123',
        contractSubmissionType: 'EQRO',
        latestSubmittedRevision: {
            __typename: 'ContractRevisionStripped',
            id: 'test-stripped-eqro-revision-123',
            contractID: 'test-stripped-eqro-123',
            createdAt: '2024-01-15T00:00:00.000Z',
            updatedAt: '2024-01-15T00:00:00.000Z',
            contractName: 'MCR-MN-0005-SNBC',
            submitInfo: updateInfoMock({
                updatedAt: '2024-01-15T00:00:00.000Z',
                updatedReason: 'Initial EQRO submission',
            }),
            unlockInfo: null,
            formData: {
                __typename: 'ContractFormDataStripped',
                programIDs: ['d95394e5-44d1-45df-8151-1cc1ee66f100'],
                populationCovered: 'MEDICAID_AND_CHIP',
                submissionType: 'CONTRACT_ONLY',
                contractType: 'BASE',
                managedCareEntities: ['MCO'],
            },
        },
        ...partial,
    })

// A submitted ILOS submission as returned by indexIlosSubmissionsStripped.
const mockILOSContractStripped = (
    partial?: Partial<ILOSContractStripped>
): ILOSContractStripped => ({
    ...mockContractStripped(),
    draftRevision: null,
    id: 'test-stripped-ilos-123',
    contractSubmissionType: 'ILOS',
    latestSubmittedRevision: {
        __typename: 'ContractRevisionStripped',
        id: 'test-stripped-ilos-revision-123',
        contractID: 'test-stripped-ilos-123',
        createdAt: '2024-01-15T00:00:00.000Z',
        updatedAt: '2024-01-15T00:00:00.000Z',
        contractName: 'MCR-ILOS-MN-0005',
        submitInfo: updateInfoMock({
            updatedAt: '2024-01-15T00:00:00.000Z',
            updatedReason: 'Initial ILOS submission',
        }),
        unlockInfo: null,
        formData: {
            __typename: 'ContractFormDataStripped',
            programIDs: ['d95394e5-44d1-45df-8151-1cc1ee66f100'],
            ilosRateDateStart: '2023-07-01T00:00:00.000Z',
            ilosRateDateEnd: '2024-06-30T00:00:00.000Z',
        },
    },
    ...partial,
})

const mockUnlockedContractStripped = (
    partial?: Partial<ContractStripped>
): ContractStripped =>
    mockContractStripped({
        id: 'test-stripped-unlocked-123',
        status: 'UNLOCKED',
        stateNumber: 1,
        consolidatedStatus: 'UNLOCKED',
        draftRevision: {
            __typename: 'ContractRevisionStripped',
            id: 'test-stripped-draft-revision-123',
            contractID: 'test-stripped-unlocked-123',
            createdAt: '2024-02-01T00:00:00.000Z',
            updatedAt: '2024-02-01T00:00:00.000Z',
            contractName: 'MCR-MN-0005-SNBC',
            submitInfo: null,
            unlockInfo: updateInfoMock({
                updatedAt: '2024-02-01T00:00:00.000Z',
                updatedBy: mockUpdatedBy({
                    email: 'cms@example.com',
                    role: 'CMS_USER',
                    givenName: 'Jane',
                    familyName: 'CMS',
                }),
                updatedReason: 'Unlocked for corrections',
            }),
            formData: {
                __typename: 'ContractFormDataStripped',
                programIDs: ['d95394e5-44d1-45df-8151-1cc1ee66f100'],
                populationCovered: 'MEDICAID',
                submissionType: 'CONTRACT_AND_RATES',
                contractType: 'BASE',
                managedCareEntities: ['MCO'],
            },
        },
        ...partial,
    })

export {
    mockContractRevision,
    mockContractPackageDraft,
    mockEQRODraftFormData,
    mockEQROContractPackageDraft,
    mockEBContractPackageDraft,
    mockContractPackageSubmitted,
    mockContractWithLinkedRateSubmitted,
    mockContractWithLinkedRateDraft,
    mockContractFormData,
    mockContractPackageSubmittedWithRevisions,
    mockContractPackageWithDifferentProgramsInRevisions,
    mockEmptyDraftContractAndRate,
    mockContractPackageUnlockedWithUnlockedType,
    mockRateRevision,
    mockContractPackageSubmittedWithQuestions,
    mockContractPackageWithdrawn,
    mockContractPackageApproved,
    mockContractPackageApprovedWithQuestions,
    mockWithdrawnRates,
    mockUpdateContractDraftRevisionInput,
    mockEqroContractSubmittedUnderReview,
    mockEqroContractSubmittedNotSubjectToReview,
    mockEqroContractResubmittedWithReviewStatusChange,
    mockContractStripped,
    mockEQROContractStripped,
    mockILOSContractStripped,
    mockUnlockedContractStripped,
}
