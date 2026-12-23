import { mockDmcoResponse } from './questionResponseDataMocks'
import { updateInfoMock, mockUpdatedBy } from './updateInfoMocks'
import {
    mockContract,
    mockActuaryContact,
    mockAmendmentForm,
    mockRateForm,
} from './submissionDataMock'
import { s3DlUrl, mockDocument, mockQuestionDocument } from './documentDataMock'
import type {
    UpdateInformationFieldsFragment,
    ContractRevisionFragmentFragment as ContractRevision,
    FetchRateQuery,
    FetchRateWithQuestionsQuery,
    IndexRatesStrippedWithRelatedContractsQuery,
    PackageSubmissionsFragmentFragment as ContractPackageSubmission,
    RatePackageSubmissionsFragmentFragment as RatePackageSubmission,
    RateRevisionFragmentFragment as RateRevision,
} from '../gen/gqlClient'
import { mockMNState } from './stateMock'
import { v4 as uuidv4 } from 'uuid'
import {
    type ContractWithQuestions,
    mockContractRevision,
} from './contractPackageDataMock'
import { mockValidCMSUser, mockValidUser } from './userGQLMock'

export type Rate = FetchRateQuery['fetchRate']['rate']
export type RateWithQuestions = FetchRateWithQuestionsQuery['fetchRate']['rate']
export type RateStripped =
    IndexRatesStrippedWithRelatedContractsQuery['indexRatesStripped']['edges'][number]['node']

const rateRevisionDataMock = (data?: Partial<RateRevision>): RateRevision => {
    return {
        id: data?.id ?? uuidv4(),
        rateID: '456',
        createdAt: '2023-10-16T19:01:21.389Z',
        updatedAt: '2023-10-16T19:02:26.767Z',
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
        submitInfo: updateInfoMock({
            updatedAt: '2023-10-16T19:02:26.766Z',
            updatedBy: mockUpdatedBy({
                email: 'aang@example.com',
                familyName: 'Airman',
                givenName: 'Aang',
            }),
            updatedReason: 'Initial submission',
        }),
        formData: mockRateForm({
            rateDateStart: '2023-02-01',
            rateDateEnd: '2025-03-01',
            rateDateCertified: '2024-03-01',
            amendmentEffectiveDateStart: '2024-03-01',
            amendmentEffectiveDateEnd: '2025-03-01',
            rateCertificationName:
                'MCR-MN-0003-PMAP-RATE-20240301-20250301-AMENDMENT-20240301',
            rateDocuments: [
                mockDocument({
                    id: 'rate-document.pdf',
                    name: 'rate-document.pdf',
                    s3URL: 's3://bucketname/key/rate-document',
                    sha256: 'fakeSha',
                    dateAdded: new Date().toISOString(),
                    downloadURL: s3DlUrl,
                }),
            ],
            supportingDocuments: [
                mockDocument({
                    id: 'rate-supporting-document.pdf',
                    name: 'rate-supporting-document.pdf',
                    s3URL: 's3://bucketname/key/rate-supporting-document',
                    sha256: 'fakeSha',
                    dateAdded: '2023-10-01T00:00:00.000Z',
                    downloadURL: s3DlUrl,
                }),
            ],
            rateProgramIDs: ['d95394e5-44d1-45df-8151-1cc1ee66f100'],
            consolidatedRateProgramIDs: [
                'd95394e5-44d1-45df-8151-1cc1ee66f100',
            ],
            certifyingActuaryContacts: [
                mockActuaryContact({
                    id: '123-cert-actuary',
                    suffix: 'Person',
                    titleRole: 'Actuary Contact Title',
                    email: 'actuarycontact@example.com',
                    actuarialFirm: 'MERCER',
                    actuarialFirmOther: '',
                }),
            ],
            addtlActuaryContacts: [
                mockActuaryContact({
                    id: '123-additional-actuary',
                    name: 'Additional actuary',
                    givenName: 'Additional',
                    familyName: 'actuary',
                    suffix: 'name',
                    titleRole: 'Additional actuary title',
                    email: 'additonalactuary@example.com',
                    actuarialFirm: 'MILLIMAN',
                    actuarialFirmOther: '',
                }),
            ],
            packagesWithSharedRateCerts: [
                {
                    __typename: 'PackageWithSameRate',
                    packageName: 'MCR-MN-0001-PMAP',
                    packageId: 'f3306599-a1c9-411a-87ac-fa3541c3e723',
                    packageStatus: 'DRAFT',
                },
                {
                    __typename: 'PackageWithSameRate',
                    packageName: 'MCR-MN-0002-PMAP',
                    packageId: '1bf66cff-512b-4a30-bea8-5e27d1764810',
                    packageStatus: 'SUBMITTED',
                },
            ],
        }),
        __typename: 'RateRevision',
        ratePosition: null,
        ...data,
    }
}

const draftRateDataMock = (
    rate?: Partial<Rate>,
    draftRevision?: Partial<RateRevision>
): Rate => {
    const rateID = rate?.id ?? uuidv4()
    return {
        rateOverrides: null,
        packageSubmissions: null,
        __typename: 'Rate',
        ratePosition: null,
        createdAt: '2023-10-16T19:01:21.389Z',
        updatedAt: '2023-10-16T19:01:21.389Z',
        stateCode: 'MN',
        stateNumber: 10,
        parentContractID: 'foo-bar',
        webURL: 'https://testmcreview.example/rateID',
        state: mockMNState(),
        status: 'DRAFT',
        reviewStatus: 'UNDER_REVIEW',
        consolidatedStatus: 'DRAFT',
        reviewStatusActions: [],
        initiallySubmittedAt: '2023-10-16T00:00:00.000Z',
        draftRevision: {
            ...rateRevisionDataMock({ submitInfo: null, ...draftRevision }),
        },
        revisions: [],
        withdrawnFromContracts: [],
        ...rate,
        id: rateID,
    }
}

function rateSubmissionPackageMock(
    submitInfo: UpdateInformationFieldsFragment,
    rateRev: RateRevision,
    contractRevs: ContractRevision[]
): RatePackageSubmission {
    return {
        __typename: 'RatePackageSubmission',
        cause: 'CONTRACT_SUBMISSION',
        submitInfo: submitInfo,
        submittedRevisions: [rateRev, ...contractRevs],
        rateRevision: rateRev,
        contractRevisions: contractRevs,
    }
}

function contractSubmissionPackageMock(
    submitInfo: UpdateInformationFieldsFragment,
    contractRev: ContractRevision,
    rateRevs: RateRevision[]
): ContractPackageSubmission {
    return {
        __typename: 'ContractPackageSubmission',
        cause: 'CONTRACT_SUBMISSION',
        submitInfo: submitInfo,
        submittedRevisions: [contractRev, ...rateRevs],
        contractRevision: contractRev,
        rateRevisions: rateRevs,
    }
}

const rateDataMock = (
    revision?: Partial<RateRevision>,
    rate?: Partial<Rate>
): Rate => {
    const rateID = rate?.id ?? uuidv4()

    const { r1 } = submittedLinkedRatesScenarioMock()
    const latestSub = r1.packageSubmissions?.[0]
    if (!latestSub) {
        throw new Error('Bad package submission')
    }

    const latestRev = latestSub.rateRevision
    const modifiedRev: RateRevision = {
        ...latestRev,
        ...revision,
    }

    const finalRate: Rate = {
        ...r1,
        __typename: 'Rate',
        createdAt: '2023-10-16T19:01:21.389Z',
        updatedAt: '2023-10-16T19:01:21.389Z',
        stateCode: 'MN',
        stateNumber: 10,
        state: mockMNState(),
        status: 'RESUBMITTED',
        initiallySubmittedAt: '2023-10-16T00:00:00.000Z',
        draftRevision: null,
        parentContractID: 'foo-bar',
        id: rateID,
        withdrawnFromContracts: [],
        ...rate,
    }

    finalRate.revisions[0] = modifiedRev
    latestSub.rateRevision = modifiedRev

    return finalRate
}

const strippedRateDataMock = (
    revision?: Partial<RateRevision>,
    rate?: Partial<Rate>
): RateStripped => {
    const fullRate = rateDataMock({ id: uuidv4(), ...revision }, rate)

    const strippedRate: RateStripped = {
        relatedContracts: null,
        ...fullRate,
        draftRevision: {
            ...fullRate.revisions[0],
            __typename: 'RateRevisionStripped',
            formData: {
                ...fullRate.revisions[0].formData,
                __typename: 'RateFormDataStripped',
            },
        },
        latestSubmittedRevision: {
            ...fullRate.revisions[0],
            __typename: 'RateRevisionStripped',
            formData: {
                ...fullRate.revisions[0].formData,
                __typename: 'RateFormDataStripped',
            },
        },
        __typename: 'RateStripped',
    }

    return strippedRate
}

function rateUnlockedWithHistoryMock(): Rate {
    return rateWithHistoryMock({
        status: 'UNLOCKED',
        consolidatedStatus: 'UNLOCKED',
        draftRevision: rateRevisionDataMock({ id: 'rr-03', submitInfo: null }),
    })
}

function rateWithHistoryMock(overrides?: Partial<Rate>): Rate {
    const { r1 } = submittedLinkedRatesScenarioMock()
    return { ...r1, ...overrides }
}

function submittedLinkedRatesScenarioMock(): {
    r1: Rate
    c1: ContractWithQuestions
    c2: ContractWithQuestions
} {
    const submitter = mockUpdatedBy({ givenName: 'Aang', familyName: 'Hotman' })
    const c1r1sub1 = updateInfoMock({
        updatedAt: new Date(2024, 1, 1).toISOString(),
        updatedReason: 'Initial Submission',
        updatedBy: submitter,
    })
    const r1r01 = rateRevisionDataMock({
        id: 'rr-01',
        submitInfo: c1r1sub1,
    })
    const c1r01 = mockContractRevision('1', {
        contractID: 'c-01',
        submitInfo: c1r1sub1,
        contractName: 'MCR-MN-0005-SNBC',
    })

    const r1r1pkg = rateSubmissionPackageMock(c1r1sub1, r1r01, [c1r01])
    const c1r1pkg = contractSubmissionPackageMock(c1r1sub1, c1r01, [r1r01])

    const c2r1sub1 = updateInfoMock({
        updatedAt: new Date(2024, 1, 2).toISOString(),
        updatedReason: 'Initial Submission',
        updatedBy: submitter,
    })
    const c2r1 = mockContractRevision('2', {
        contractID: 'c-02',
        submitInfo: c2r1sub1,
        contractName: 'MCR-MN-0006-SNBC',
    })

    const r1r1c2pkg = rateSubmissionPackageMock(c2r1sub1, r1r01, [c1r01, c2r1])
    const c2r1r1pkg = contractSubmissionPackageMock(c2r1sub1, c2r1, [r1r01])

    const r1c2sub = updateInfoMock({
        updatedAt: new Date(2024, 1, 3).toISOString(),
        updatedReason: 'Rate Submission',
        updatedBy: submitter,
    })
    const r1r2 = rateRevisionDataMock({
        id: 'rr-02',
        submitInfo: r1c2sub,
    })

    const r1r2c1c2pkg = rateSubmissionPackageMock(r1c2sub, r1r2, [c1r01, c2r1])
    const c1r1r2pkg = contractSubmissionPackageMock(r1c2sub, c1r01, [r1r2])
    const c2r1r2pkg = contractSubmissionPackageMock(r1c2sub, c2r1, [r1r2])

    const c1: ContractWithQuestions = mockContract({
        createdAt: '2024-02-01T00:00:00.000Z',
        webURL: 'https://testmcreview.example/submission/c-01',
        id: 'c-01',
        packageSubmissions: [c1r1r2pkg, c1r1pkg],
    })

    const c2: ContractWithQuestions = mockContract({
        createdAt: '2024-02-01T00:00:00.000Z',
        webURL: 'https://testmcreview.example/submission/c-02',
        id: 'c-02',
        packageSubmissions: [c2r1r2pkg, c2r1r1pkg],
    })

    const r1: Rate = {
        rateOverrides: null,
        __typename: 'Rate',
        ratePosition: null,
        createdAt: '2023-10-16T19:01:21.389Z',
        updatedAt: '2023-10-16T19:01:21.389Z',
        stateCode: 'MN',
        stateNumber: 10,
        state: mockMNState(),
        status: 'RESUBMITTED',
        reviewStatus: 'UNDER_REVIEW',
        consolidatedStatus: 'RESUBMITTED',
        reviewStatusActions: [],
        initiallySubmittedAt: '2023-10-16T00:00:00.000Z',
        webURL: 'https://testmcreview.example/rate/r-01',
        draftRevision: null,
        parentContractID: 'c-01',
        id: 'r-01',
        revisions: [r1r2, r1r01],
        withdrawnFromContracts: [],
        packageSubmissions: [r1r2c1c2pkg, r1r1c2pkg, r1r1pkg],
    }

    return {
        r1,
        c1,
        c2,
    }
}

// intended for use with related GQL Moc file.
export function mockEmptyRateQuestions(): NonNullable<
    RateWithQuestions['questions']
> {
    return {
        __typename: 'IndexRateQuestionsPayload',
        DMCOQuestions: {
            __typename: 'RateQuestionList',
            totalCount: 0,
            edges: [],
        },
        DMCPQuestions: {
            __typename: 'RateQuestionList',
            totalCount: 0,
            edges: [],
        },
        OACTQuestions: {
            __typename: 'RateQuestionList',
            totalCount: 0,
            edges: [],
        },
    }
}

export function mockRateQuestions(
    rateID: string,
    { allAnswered = false } = {}
): NonNullable<RateWithQuestions['questions']> {
    return {
        __typename: 'IndexRateQuestionsPayload',
        DMCOQuestions: {
            __typename: 'RateQuestionList',
            totalCount: 2,
            edges: [
                {
                    __typename: 'RateQuestionEdge',
                    node: {
                        __typename: 'RateQuestion',
                        id: 'dmco-question-2-id',
                        rateID,
                        createdAt: '2022-12-18T00:00:00.000Z',
                        addedBy: mockValidCMSUser(),
                        documents: [
                            mockQuestionDocument('dmco-question-2-document-1'),
                            mockQuestionDocument(
                                'dmco-question-2-document-2',
                                's3://bucketname/key/question-2-document-2'
                            ),
                        ],
                        division: 'DMCO',
                        round: 2,
                        responses: [
                            {
                                __typename: 'QuestionResponse',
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
                {
                    __typename: 'RateQuestionEdge',
                    node: {
                        __typename: 'RateQuestion',
                        id: 'dmco-question-1-id',
                        rateID,
                        createdAt: '2022-12-15T00:00:00.000Z',
                        addedBy: mockValidCMSUser(),
                        documents: [
                            mockQuestionDocument('dmco-question-1-document-1'),
                        ],
                        round: 1,
                        division: 'DMCO',
                        responses: allAnswered
                            ? [mockDmcoResponse(1, '2022-12-16T00:00:00.000Z')]
                            : [],
                    },
                },
            ],
        },
        DMCPQuestions: {
            __typename: 'RateQuestionList',
            totalCount: 1,
            edges: [
                {
                    __typename: 'RateQuestionEdge',
                    node: {
                        __typename: 'RateQuestion',
                        id: 'dmcp-question-1-id',
                        rateID,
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
            __typename: 'RateQuestionList',
            totalCount: 1,
            edges: [
                {
                    __typename: 'RateQuestionEdge',
                    node: {
                        __typename: 'RateQuestion',
                        id: 'oact-question-2-id',
                        rateID,
                        createdAt: '2022-12-17T00:00:00.000Z',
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
                        round: 2,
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
                {
                    __typename: 'RateQuestionEdge',
                    node: {
                        __typename: 'RateQuestion',
                        id: 'oact-question-1-id',
                        rateID,
                        createdAt: '2022-12-16T00:00:00.000Z',
                        addedBy: mockValidCMSUser({
                            divisionAssignment: 'OACT',
                        }),
                        documents: [
                            mockQuestionDocument('oact-question-1-document-1'),
                        ],
                        division: 'OACT',

                        round: 1,
                        responses: [
                            {
                                __typename: 'QuestionResponse',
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

function mockRateSubmittedWithQuestions(
    rate: Partial<RateWithQuestions> & { id: string },
    partial?: Partial<RateRevision>
): RateWithQuestions {
    const rateID = rate.id
    const rateRev = (): RateRevision => {
        return {
            documentZipPackages: null,
            id: `${rateID}-revision`,
            rateID: rateID,
            createdAt: '2023-01-01T00:00:00.000Z',
            updatedAt: '2023-01-01T00:00:00.000Z',
            __typename: 'RateRevision',
            ratePosition: null,
            unlockInfo: null,
            submitInfo: updateInfoMock({
                updatedAt: '2024-12-18T16:54:39.173Z',
                updatedReason: 'contract submit',
            }),
            formData: mockRateForm({
                rateCertificationName: 'rate cert',
                supportingDocuments: [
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
                ],
                certifyingActuaryContacts: [
                    mockActuaryContact({ id: 'uuid1' }),
                ],
                addtlActuaryContacts: [mockActuaryContact({ id: 'uuid2' })],
            }),
            ...partial,
        }
    }

    return {
        status: rate.status ?? 'SUBMITTED',
        __typename: 'Rate',
        ratePosition: null,
        reviewStatus: 'UNDER_REVIEW',
        consolidatedStatus: 'SUBMITTED',
        reviewStatusActions: [],
        createdAt: rate.createdAt ?? new Date().toISOString(),
        updatedAt: rate.updatedAt ?? new Date().toISOString(),
        webURL: `https://testmcreview.example/rate/${rateID}`,
        stateCode: rate.stateCode ?? 'MN',
        state: rate.state ?? mockMNState(),
        stateNumber: rate.stateNumber ?? 5,
        parentContractID: rate.parentContractID ?? 'parent-contract-id',
        initiallySubmittedAt:
            rate.initiallySubmittedAt ?? '2024-12-18T16:54:39.173Z',
        revisions: [rateRev()],
        draftRevision: null,
        withdrawnFromContracts: [],
        packageSubmissions: [
            {
                cause: 'RATE_SUBMISSION',
                __typename: 'RatePackageSubmission',
                submitInfo: updateInfoMock({
                    updatedAt: '2024-12-18T16:54:39.173Z',
                    updatedReason: 'contract submit',
                }),
                submittedRevisions: [],
                contractRevisions: [
                    {
                        documentZipPackages: null,
                        __typename: 'ContractRevision',
                        contractName: 'MCR-MN-0005-SNBC',
                        createdAt: '2024-01-01T00:00:00.000Z',
                        updatedAt: '2024-12-18T16:54:39.173Z',
                        id: `${rateID}-contract-revision`,
                        contractID: 'test-abc-123',
                        submitInfo: updateInfoMock({
                            updatedAt: new Date().toISOString(),
                            updatedReason: 'contract submit',
                        }),
                        unlockInfo: null,
                        formData: mockAmendmentForm({
                            dsnpContract: null,
                            supportingDocuments: [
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
                            ],
                        }),
                    },
                ],
                rateRevision: rateRev(),
            },
        ],
        questions: mockRateQuestions(rateID),
        ...rate,
    }
}

export {
    rateDataMock,
    rateRevisionDataMock,
    draftRateDataMock,
    rateWithHistoryMock,
    rateUnlockedWithHistoryMock,
    submittedLinkedRatesScenarioMock,
    mockRateSubmittedWithQuestions,
    strippedRateDataMock,
}
