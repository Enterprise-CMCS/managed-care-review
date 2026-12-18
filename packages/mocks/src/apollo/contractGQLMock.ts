import {
    contractResponse,
    strippedContractResponse,
    unlockedContractResponse,
} from './packageResponseFixtures'
import {
    FetchContractQuery,
    Contract,
    UnlockedContract,
    FetchContractDocument,
    FetchContractWithQuestionsDocument,
    FetchContractWithQuestionsQuery,
    UpdateDraftContractRatesDocument,
    UpdateContractDraftRevisionMutation,
    UpdateContractDraftRevisionDocument,
    UpdateDraftContractRatesMutation,
    SubmitContractMutation,
    SubmitContractDocument,
    CreateContractMutation,
    CreateContractDocument,
    IndexContractsForDashboardDocument,
    IndexContractsForDashboardQuery,
    IndexContractsStrippedDocument,
    IndexContractsStrippedQuery,
    UnlockContractMutation,
    UnlockContractDocument,
} from '../gen/gqlClient'
import type { ContractStripped } from '../gen/gqlClient'
import { MockLink } from '@apollo/client/testing'
import {
    mockContractPackageDraft,
    mockContractPackageSubmittedWithQuestions,
    mockContractPackageSubmittedWithRevisions,
    mockContractPackageUnlockedWithUnlockedType,
    mockUpdateContractDraftRevisionInput,
    mockContractStripped,
} from './contractPackageDataMock'
import {
    GRAPHQL_ERROR_CAUSE_MESSAGES,
    GraphQLErrorCauseTypes,
    GraphQLErrorCodeTypes,
} from './apolloErrorCodeMocks'
import { GraphQLError } from 'graphql'

const fetchContractMockSuccess = ({
    contract,
}: {
    contract?: Contract | UnlockedContract
}): MockLink.MockedResponse<FetchContractQuery> => {
    const contractData = contract ?? mockContractPackageDraft()

    return {
        request: {
            query: FetchContractDocument,
            variables: { input: { contractID: contractData.id } },
        },
        result: {
            data: {
                fetchContract: {
                    contract: contractResponse(contractData),
                },
            },
        },
    }
}

const fetchContractMockFail = ({
    id,
    error,
}: {
    id: string
    error?: {
        code: GraphQLErrorCodeTypes
        cause: GraphQLErrorCauseTypes
    }
}): MockLink.MockedResponse<FetchContractQuery | GraphQLError> => {
    const graphQLError = new GraphQLError(
        error
            ? GRAPHQL_ERROR_CAUSE_MESSAGES[error.cause]
            : 'Error attempting to submit.',
        {
            extensions: {
                code: error?.code,
                cause: error?.cause,
            },
        }
    )

    return {
        request: {
            query: FetchContractDocument,
            variables: { input: { contractID: id } },
        },
        result: {
            data: null,
            errors: [graphQLError],
        },
    }
}

const fetchContractWithQuestionsMockSuccess = ({
    contract,
}: {
    contract?: Contract | UnlockedContract
}): MockLink.MockedResponse<FetchContractWithQuestionsQuery> => {
    const contractData = contract ?? mockContractPackageSubmittedWithQuestions()
    return {
        request: {
            query: FetchContractWithQuestionsDocument,
            variables: { input: { contractID: contractData.id } },
        },
        result: {
            data: {
                fetchContract: {
                    contract: contractResponse(contractData),
                },
            },
        },
    }
}

const createContractMockFail = ({
    error,
}: {
    error?: {
        code: GraphQLErrorCodeTypes
        cause: GraphQLErrorCauseTypes
    }
}): MockLink.MockedResponse<CreateContractMutation | GraphQLError> => {
    const graphQLError = new GraphQLError(
        error
            ? GRAPHQL_ERROR_CAUSE_MESSAGES[error.cause]
            : 'Error attempting to submit.',
        {
            extensions: {
                code: error?.code,
                cause: error?.cause,
            },
        }
    )

    return {
        request: {
            query: CreateContractDocument,
            variables: {
                input: {
                    populationCovered: 'MEDICAID',
                    programIDs: ['d95394e5-44d1-45df-8151-1cc1ee66f100'],
                    riskBasedContract: false,
                    submissionType: 'CONTRACT_ONLY',
                    submissionDescription: 'A submitted submission',
                    contractType: 'BASE',
                },
            },
        },
        result: {
            data: null,
            errors: [graphQLError],
        },
    }
}

const fetchContractWithQuestionsMockFail = ({
    id,
    error,
}: {
    id: string
    error?: {
        code: GraphQLErrorCodeTypes
        cause: GraphQLErrorCauseTypes
    }
}): MockLink.MockedResponse<FetchContractWithQuestionsQuery | GraphQLError> => {
    const graphQLError = new GraphQLError(
        error
            ? GRAPHQL_ERROR_CAUSE_MESSAGES[error.cause]
            : 'Error attempting to submit.',
        {
            extensions: {
                code: error?.code,
                cause: error?.cause,
            },
        }
    )

    return {
        request: {
            query: FetchContractWithQuestionsDocument,
            variables: { input: { contractID: id } },
        },
        result: {
            data: null,
            errors: [graphQLError],
        },
    }
}

const createContractMockSuccess = ({
    contract,
}: {
    contract?: Partial<Contract>
}): MockLink.MockedResponse<CreateContractMutation> => {
    const contractData = mockContractPackageDraft(contract)

    return {
        request: {
            query: FetchContractDocument,
            variables: { input: { contractID: contractData.id } },
        },
        result: {
            data: {
                createContract: {
                    contract: contractResponse(contractData),
                },
            },
        },
    }
}

const updateDraftContractRatesMockSuccess = ({
    contract,
}: {
    contract?: Partial<Contract>
}): MockLink.MockedResponse<UpdateDraftContractRatesMutation> => {
    const contractData = mockContractPackageDraft(contract)
    const contractInput = {
        contractID: contractData.id,
        lastSeenUpdatedAt: contractData.draftRevision?.updatedAt,
        updatedRates: [
            {
                formData: {
                    rateType: undefined,
                    rateCapitationType: undefined,
                    rateDocuments: [],
                    supportingDocuments: [],
                    rateDateStart: undefined,
                    rateDateEnd: undefined,
                    rateDateCertified: undefined,
                    amendmentEffectiveDateStart: undefined,
                    amendmentEffectiveDateEnd: undefined,
                    rateProgramIDs: [],
                    deprecatedRateProgramIDs: [],
                    certifyingActuaryContacts: [
                        {
                            name: '',
                            givenName: '',
                            familyName: '',
                            suffix: '',
                            titleRole: '',
                            email: '',
                            actuarialFirm: undefined,
                            actuarialFirmOther: '',
                        },
                    ],
                    addtlActuaryContacts: [],
                    actuaryCommunicationPreference: undefined,
                },
                rateID: undefined,
                type: 'CREATE',
            },
        ],
    }
    return {
        request: {
            query: UpdateDraftContractRatesDocument,
            variables: { input: contractInput },
        },
        result: {
            data: {
                updateDraftContractRates: {
                    contract: contractResponse(contractData),
                },
            },
        },
    }
}

const updateContractDraftRevisionMockSuccess = ({
    contract,
}: {
    contract?: Partial<Contract>
}): MockLink.MockedResponse<UpdateContractDraftRevisionMutation> => {
    const contractData = mockContractPackageDraft(contract)
    const contractInput = {
        contractID: contractData.id,
        lastSeenUpdatedAt: contractData.draftRevision?.updatedAt,
        formData: mockUpdateContractDraftRevisionInput(
            contractData.draftRevision?.formData
        ),
    }
    return {
        request: {
            query: UpdateContractDraftRevisionDocument,
            variables: { input: contractInput },
        },
        result: {
            data: {
                updateContractDraftRevision: {
                    contract: contractResponse(contractData),
                },
            },
        },
    }
}
const updateContractDraftRevisionMockFail = ({
    contract,
    error,
}: {
    contract?: Partial<Contract>
    error?: {
        code: GraphQLErrorCodeTypes
        cause: GraphQLErrorCauseTypes
    }
}): MockLink.MockedResponse<
    UpdateContractDraftRevisionMutation | GraphQLError
> => {
    const contractData = mockContractPackageDraft(contract)
    const contractInput = {
        contractID: contractData.id,
        lastSeenUpdatedAt: contractData.draftRevision?.updatedAt,
        formData: contractData.draftRevision?.formData,
    }

    const graphQLError = new GraphQLError(
        error
            ? GRAPHQL_ERROR_CAUSE_MESSAGES[error.cause]
            : 'Error attempting to update',
        {
            extensions: {
                code: error?.code,
                cause: error?.cause,
            },
        }
    )

    return {
        request: {
            query: UpdateContractDraftRevisionDocument,
            variables: { input: contractInput },
        },
        result: {
            data: null,
            errors: [graphQLError],
        },
    }
}

const submitContractMockSuccess = ({
    id,
    submittedReason,
}: {
    submittedReason?: string
    id: string
}): MockLink.MockedResponse<SubmitContractMutation> => {
    const contractData = mockContractPackageSubmittedWithRevisions({ id })
    return {
        request: {
            query: SubmitContractDocument,
            variables: { input: { contractID: id, submittedReason } },
        },
        result: {
            data: {
                submitContract: { contract: contractResponse(contractData) },
            },
        },
    }
}

const submitContractMockError = ({
    id,
    error,
}: {
    id: string
    error?: {
        code: GraphQLErrorCodeTypes
        cause: GraphQLErrorCauseTypes
    }
}): MockLink.MockedResponse<SubmitContractMutation | GraphQLError> => {
    const graphQLError = new GraphQLError(
        error
            ? GRAPHQL_ERROR_CAUSE_MESSAGES[error.cause]
            : 'Error attempting to submit.',
        {
            extensions: {
                code: error?.code,
                cause: error?.cause,
            },
        }
    )

    return {
        request: {
            query: SubmitContractDocument,
            variables: { input: { contractID: id } },
        },
        result: {
            data: null,
            errors: [graphQLError],
        },
    }
}

const indexContractsMockSuccess = (
    submissions: Contract[] = [
        {
            ...mockContractPackageUnlockedWithUnlockedType(),
            id: 'test-id-123',
            __typename: 'Contract',
        },
        { ...mockContractPackageSubmittedWithRevisions(), id: 'test-id-124' },
    ]
): MockLink.MockedResponse<IndexContractsForDashboardQuery> => {
    const submissionEdges = submissions.map((sub) => {
        return {
            node: contractResponse(sub),
        }
    })
    return {
        request: {
            query: IndexContractsForDashboardDocument,
        },
        result: {
            data: {
                indexContracts: {
                    totalCount: submissionEdges.length,
                    edges: submissionEdges,
                },
            },
        },
    }
}

const indexContractsStrippedMockSuccess = (
    contracts: ContractStripped[] = [
        mockContractStripped({ id: 'test-stripped-id-123' }),
    ]
): MockLink.MockedResponse<IndexContractsStrippedQuery> => {
    const edges = contracts.map((contract) => ({
        node: strippedContractResponse(contract),
    }))
    return {
        request: {
            query: IndexContractsStrippedDocument,
        },
        result: {
            data: {
                indexContractsStripped: {
                    totalCount: edges.length,
                    edges,
                },
            },
        },
    }
}

type unlockContractMockSuccessProps = {
    contract?: Contract | UnlockedContract
    id: string
    reason: string
}

const unlockContractMockSuccess = ({
    contract = mockContractPackageUnlockedWithUnlockedType(),
    id,
    reason,
}: unlockContractMockSuccessProps): MockLink.MockedResponse<UnlockContractMutation> => {
    return {
        request: {
            query: UnlockContractDocument,
            variables: { input: { contractID: id, unlockedReason: reason } },
        },
        result: {
            data: {
                unlockContract: {
                    contract: unlockedContractResponse(contract),
                },
            },
        },
    }
}

const unlockContractMockError = ({
    id,
    reason,
    error,
}: {
    id: string
    reason: string
    error?: {
        code: GraphQLErrorCodeTypes
        cause: GraphQLErrorCauseTypes
    }
}): MockLink.MockedResponse<UnlockContractMutation> => {
    const graphQLError = new GraphQLError(
        error
            ? GRAPHQL_ERROR_CAUSE_MESSAGES[error.cause]
            : 'Error attempting to submit.',
        {
            extensions: {
                code: error?.code,
                cause: error?.cause,
            },
        }
    )

    return {
        request: {
            query: UnlockContractDocument,
            variables: { input: { contractID: id, unlockedReason: reason } },
        },
        result: {
            data: null,
            errors: [graphQLError],
        },
    }
}

export {
    fetchContractMockSuccess,
    fetchContractMockFail,
    fetchContractWithQuestionsMockSuccess,
    fetchContractWithQuestionsMockFail,
    updateDraftContractRatesMockSuccess,
    updateContractDraftRevisionMockFail,
    updateContractDraftRevisionMockSuccess,
    submitContractMockSuccess,
    submitContractMockError,
    createContractMockFail,
    createContractMockSuccess,
    indexContractsMockSuccess,
    indexContractsStrippedMockSuccess,
    unlockContractMockError,
    unlockContractMockSuccess,
}
