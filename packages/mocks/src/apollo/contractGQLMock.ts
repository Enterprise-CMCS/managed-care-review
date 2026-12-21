import {
    FetchContractQuery,
    FetchContractDocument,
    FetchContractWithQuestionsDocument,
    FetchContractWithQuestionsQuery,
    UpdateDraftContractRatesDocument,
    type UpdateDraftContractRatesMutationVariables,
    type UpdateContractRateInput,
    UpdateContractDraftRevisionMutation,
    UpdateContractDraftRevisionDocument,
    UpdateDraftContractRatesMutation,
    SubmitContractMutation,
    SubmitContractDocument,
    CreateContractMutation,
    CreateContractMutationVariables,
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

import { MockLink } from '@apollo/client/testing'
import {
    type ContractWithQuestions,
    type ContractStripped,
    type ILOSContractStripped,
    type UnlockedContract,
    mockContractPackageDraft,
    mockContractPackageSubmittedWithQuestions,
    mockContractPackageSubmittedWithRevisions,
    mockContractPackageUnlockedWithUnlockedType,
    mockUpdateContractDraftRevisionInput,
    mockContractStripped,
    mockILOSContractStripped,
} from './contractPackageDataMock'
import {
    GRAPHQL_ERROR_CAUSE_MESSAGES,
    GraphQLErrorCauseTypes,
    GraphQLErrorCodeTypes,
} from './apolloErrorCodeMocks'
import { GraphQLError } from 'graphql'

function asContract(
    contract: ContractWithQuestions | UnlockedContract
): ContractWithQuestions {
    if (contract.__typename === 'Contract') return contract

    // UnlockContract omits the questions and undo history selected by fetchContractWithQuestions.
    return {
        ...contract,
        __typename: 'Contract',
        questions: null,
        undoUnlockPackages: null,
    }
}

const fetchContractMockSuccess = ({
    contract,
}: {
    contract?: ContractWithQuestions | UnlockedContract
}): MockLink.MockedResponse<FetchContractQuery> => {
    const { questions: _questions, ...contractData } = asContract(
        contract ?? mockContractPackageDraft()
    )

    return {
        request: {
            query: FetchContractDocument,
            variables: { input: { contractID: contractData.id } },
        },
        result: {
            data: {
                fetchContract: {
                    __typename: 'FetchContractPayload',
                    contract: contractData,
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
    contract?: ContractWithQuestions | UnlockedContract
}): MockLink.MockedResponse<FetchContractWithQuestionsQuery> => {
    const contractData = asContract(
        contract ?? mockContractPackageSubmittedWithQuestions()
    )
    return {
        request: {
            query: FetchContractWithQuestionsDocument,
            variables: { input: { contractID: contractData.id } },
        },
        result: {
            data: {
                fetchContract: {
                    __typename: 'FetchContractPayload',
                    contract: contractData,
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
    contract?: Partial<ContractWithQuestions>
}): MockLink.MockedResponse<
    CreateContractMutation,
    CreateContractMutationVariables
> => {
    const contractData = mockContractPackageDraft(contract)
    const form = contractData.draftRevision?.formData
    if (!form?.contractType || !form.populationCovered) {
        throw new Error(
            'Creating a contract requires a contract type and population'
        )
    }
    return {
        request: {
            query: CreateContractDocument,
            variables: {
                input: {
                    contractSubmissionType: contractData.contractSubmissionType,
                    contractType: form.contractType,
                    populationCovered: form.populationCovered,
                    programIDs: form.programIDs,
                    submissionDescription: form.submissionDescription,
                    submissionType: form.submissionType,
                    riskBasedContract: form.riskBasedContract,
                    dsnpContract: form.dsnpContract,
                    managedCareEntities: form.managedCareEntities,
                },
            },
        },
        result: {
            data: {
                createContract: {
                    __typename: 'CreateContractPayload',
                    contract: contractData,
                },
            },
        },
    }
}

function requireDraftRevision(contract: ContractWithQuestions) {
    if (!contract.draftRevision) {
        throw new Error('Updating a draft requires a draft revision')
    }
    return contract.draftRevision
}

const updateDraftContractRatesMockSuccess = ({
    contract,
    updatedRates,
}: {
    contract?: Partial<ContractWithQuestions>
    updatedRates?: UpdateContractRateInput[]
}): MockLink.MockedResponse<UpdateDraftContractRatesMutation> => {
    const contractData = mockContractPackageDraft(contract)
    const revision = requireDraftRevision(contractData)
    const contractInput: UpdateDraftContractRatesMutationVariables['input'] = {
        contractID: contractData.id,
        lastSeenUpdatedAt: revision.updatedAt,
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
                    __typename: 'UpdateDraftContractRatesPayload',
                    contract: contractData,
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
    contract?: Partial<ContractWithQuestions>
    updatedRates: UpdateContractRateInput[]
}): MockLink.MockedResponse<UpdateDraftContractRatesMutation> => {
    const contractData = mockContractPackageDraft(contract)
    const contractInput: UpdateDraftContractRatesMutationVariables['input'] = {
        contractID: contractData.id,
        lastSeenUpdatedAt: requireDraftRevision(contractData).updatedAt,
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
    contract?: Partial<ContractWithQuestions>
}): MockLink.MockedResponse<UpdateContractDraftRevisionMutation> => {
    const contractData = mockContractPackageDraft(contract)
    const revision = requireDraftRevision(contractData)
    const contractInput = {
        contractID: contractData.id,
        lastSeenUpdatedAt: revision.updatedAt,
        formData: mockUpdateContractDraftRevisionInput(revision.formData),
    }
    return {
        request: {
            query: UpdateContractDraftRevisionDocument,
            variables: { input: contractInput },
        },
        result: {
            data: {
                updateContractDraftRevision: {
                    __typename: 'UpdateContractDraftRevisionPayload',
                    contract: contractData,
                },
            },
        },
    }
}
const updateContractDraftRevisionMockFail = ({
    contract,
    error,
}: {
    contract?: Partial<ContractWithQuestions>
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
                submitContract: {
                    __typename: 'SubmitContractPayload',
                    contract: contractData,
                },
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
    submissions: ContractWithQuestions[] = [
        asContract(
            mockContractPackageUnlockedWithUnlockedType({ id: 'test-id-123' })
        ),
        { ...mockContractPackageSubmittedWithRevisions(), id: 'test-id-124' },
    ]
): MockLink.MockedResponse<IndexContractsForDashboardQuery> => {
    const submissionEdges = submissions.map((sub) => {
        return {
            __typename: 'ContractEdge' as const,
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
                    __typename: 'IndexContractsPayload',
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
        __typename: 'ContractStrippedEdge' as const,
        node: contract,
    }))
    return {
        request: {
            query: IndexContractsStrippedDocument,
        },
        result: {
            data: {
                indexContractsStripped: {
                    __typename: 'IndexContractsStrippedPayload',
                    totalCount: edges.length,
                    edges,
                },
            },
        },
    }
}

const indexIlosSubmissionsStrippedMockSuccess = (
    ilosSubmissions: ILOSContractStripped[] = [mockILOSContractStripped()]
): MockLink.MockedResponse<IndexIlosSubmissionsStrippedQuery> => {
    const edges = ilosSubmissions.map((ilosSubmission) => ({
        __typename: 'ContractStrippedEdge' as const,
        node: ilosSubmission,
    }))
    return {
        request: {
            query: IndexIlosSubmissionsStrippedDocument,
        },
        result: {
            data: {
                indexIlosSubmissionsStripped: {
                    __typename: 'IndexContractsStrippedPayload',
                    totalCount: edges.length,
                    edges,
                },
            },
        },
    }
}

type unlockContractMockSuccessProps = {
    contract?: UnlockedContract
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
                    __typename: 'UnlockContractPayload',
                    contract: contract,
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
