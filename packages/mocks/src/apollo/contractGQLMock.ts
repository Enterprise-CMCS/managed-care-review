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
    IndexIlosSubmissionsStrippedDocument,
    IndexIlosSubmissionsStrippedQuery,
    UnlockContractMutation,
    UnlockContractDocument,
} from '../gen/gqlClient'
import type {
    ContractStripped,
    UpdateContractRateInput,
} from '../gen/gqlClient'
import { MockLink } from '@apollo/client/testing'
import {
    mockContractPackageDraft,
    mockContractPackageSubmittedWithQuestions,
    mockContractPackageSubmittedWithRevisions,
    mockContractPackageUnlockedWithUnlockedType,
    mockUpdateContractDraftRevisionInput,
    mockContractStripped,
    mockEQROContractStripped,
    mockILOSContractStripped,
    mockUnlockedContractStripped,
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
    let newContract: Contract | undefined
    // contract can be an unlockedContract type
    // however this API returns a contract type
    // check which type contract is and if it's UnlockedContract type
    // to pass the correct mocked type from the API
    if (contract && contract.__typename === 'UnlockedContract') {
        newContract = {
            ...contract,
            __typename: 'Contract',
        }
    } else if (contract && contract.__typename === 'Contract') {
        newContract = contract
    } else {
        newContract = undefined
    }

    const contractData = newContract ? newContract : mockContractPackageDraft()

    return {
        request: {
            query: FetchContractDocument,
            variables: { input: { contractID: contractData.id } },
        },
        result: {
            data: {
                fetchContract: {
                    contract: {
                        ...contractData,
                    },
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
    let newContract: Contract | undefined
    // contract can be an unlockedContract type
    // however this API returns a contract type
    // check which type contract is and if it's UnlockedContract type
    // to pass the correct mocked type from the API
    if (contract && contract.__typename === 'UnlockedContract') {
        newContract = {
            ...contract,
            __typename: 'Contract',
        }
    } else if (contract && contract.__typename === 'Contract') {
        newContract = contract
    } else {
        newContract = undefined
    }

    const contractData = newContract
        ? newContract
        : mockContractPackageSubmittedWithQuestions()
    return {
        request: {
            query: FetchContractWithQuestionsDocument,
            variables: { input: { contractID: contractData.id } },
        },
        result: {
            data: {
                fetchContract: {
                    contract: {
                        ...contractData,
                    },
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
                    contract: {
                        ...contractData,
                    },
                },
            },
        },
    }
}

/**
 * Mocks a successful updateDraftContractRates mutation.
 *
 * @param contract - Overrides for the draft contract the mutation is sent for and returns.
 * @param updatedRates - Rates the request must send to match this mock. Defaults to one empty new rate.
 */
const updateDraftContractRatesMockSuccess = ({
    contract,
    updatedRates,
}: {
    contract?: Partial<Contract>
    updatedRates?: UpdateContractRateInput[]
}): MockLink.MockedResponse<UpdateDraftContractRatesMutation> => {
    const contractData = mockContractPackageDraft(contract)
    const contractInput = {
        contractID: contractData.id,
        lastSeenUpdatedAt: contractData.draftRevision?.updatedAt,
        updatedRates: updatedRates ?? [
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
                    contract: {
                        ...contractData,
                    },
                },
            },
        },
    }
}

/**
 * Mocks an updateDraftContractRates mutation that the API answers with an error.
 *
 * @param contract - Overrides for the draft contract the mutation is sent for.
 * @param updatedRates - Rates the request must send to match this mock.
 */
const updateDraftContractRatesMockFail = ({
    contract,
    updatedRates,
}: {
    contract?: Partial<Contract>
    updatedRates: UpdateContractRateInput[]
}): MockLink.MockedResponse<
    UpdateDraftContractRatesMutation | GraphQLError
> => {
    const contractData = mockContractPackageDraft(contract)
    const contractInput = {
        contractID: contractData.id,
        lastSeenUpdatedAt: contractData.draftRevision?.updatedAt,
        updatedRates,
    }

    return {
        request: {
            query: UpdateDraftContractRatesDocument,
            variables: { input: contractInput },
        },
        result: {
            data: null,
            errors: [new GraphQLError('Error attempting to update rates')],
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
                    contract: {
                        ...contractData,
                    },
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
}): MockLink.MockedResponse<UpdateContractDraftRevisionMutation | GraphQLError> => {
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
        result: { data: { submitContract: { contract: { ...contractData } } } },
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
            node: sub,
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
        node: contract,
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

const indexIlosSubmissionsStrippedMockSuccess = (
    ilosSubmissions: ContractStripped[] = [mockILOSContractStripped()]
): MockLink.MockedResponse<IndexIlosSubmissionsStrippedQuery> => {
    const edges = ilosSubmissions.map((ilosSubmission) => ({
        node: ilosSubmission,
    }))
    return {
        request: {
            query: IndexIlosSubmissionsStrippedDocument,
        },
        result: {
            data: {
                indexIlosSubmissionsStripped: {
                    totalCount: edges.length,
                    edges,
                },
            },
        },
    }
}

type unlockContractMockSuccessProps = {
    contract?: Contract
    id: string
    reason: string
}

const transformUnlockedContractToContract = (
    contract: UnlockedContract
): Contract => {
    return {
        ...contract,
        __typename: 'Contract',
    }
}
const unlockContractMockSuccess = ({
    contract = transformUnlockedContractToContract(
        mockContractPackageUnlockedWithUnlockedType()
    ),
    id,
    reason,
}: unlockContractMockSuccessProps): MockLink.MockedResponse<UnlockContractMutation> => {
    // HACK, for some reason tests started failing with getting the types just right
    // As we get those types everywhere we can revisit this.
    const unlockedContract = contract as UnlockedContract

    return {
        request: {
            query: UnlockContractDocument,
            variables: { input: { contractID: id, unlockedReason: reason } },
        },
        result: { data: { unlockContract: { contract: unlockedContract } } },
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
    updateDraftContractRatesMockFail,
    updateContractDraftRevisionMockFail,
    updateContractDraftRevisionMockSuccess,
    submitContractMockSuccess,
    submitContractMockError,
    createContractMockFail,
    createContractMockSuccess,
    indexContractsMockSuccess,
    indexContractsStrippedMockSuccess,
    indexIlosSubmissionsStrippedMockSuccess,
    unlockContractMockError,
    unlockContractMockSuccess,
}
