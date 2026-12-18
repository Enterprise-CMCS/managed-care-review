import type {
    ContractQuestion,
    ContractQuestionEdge,
    ContractQuestionList,
    ContractQuestionFragmentFragment,
    Document,
    DocumentFragmentFragment,
    FetchContractWithQuestionsQuery,
    FetchRateWithQuestionsQuery,
    IndexContractQuestionsPayload,
    IndexRateQuestionsPayload,
    QuestionResponse,
    QuestionResponseFragmentFragment,
    RateQuestion,
    RateQuestionEdge,
    RateQuestionList,
    RateQuestionFragmentFragment,
} from '../gen/gqlClient'
import { stateUserResponse, cmsUserResponse } from './userResponseFixtures'

function questionDocumentResponse(doc: Document) {
    return {
        ...doc,
        ...({ __typename: 'Document' } satisfies Pick<Document, '__typename'>),
        id: doc.id ?? null,
        downloadURL: doc.downloadURL ?? null,
        s3BucketName: doc.s3BucketName ?? null,
        s3Key: doc.s3Key ?? null,
    } satisfies DocumentFragmentFragment
}

function responseFixture(response: QuestionResponse) {
    return {
        ...response,
        ...({ __typename: 'QuestionResponse' } satisfies Pick<
            QuestionResponse,
            '__typename'
        >),
        addedBy: stateUserResponse(response.addedBy),
        documents: response.documents.map(questionDocumentResponse),
    } satisfies QuestionResponseFragmentFragment
}

function contractQuestionResponse(
    question: ContractQuestion
): ContractQuestionFragmentFragment {
    return {
        ...question,
        ...({ __typename: 'ContractQuestion' } satisfies Pick<
            ContractQuestion,
            '__typename'
        >),
        addedBy: cmsUserResponse(question.addedBy),
        documents: question.documents.map(questionDocumentResponse),
        responses: question.responses.map(responseFixture),
        actions: question.actions ?? null,
    }
}

function rateQuestionResponse(
    question: RateQuestion
): RateQuestionFragmentFragment {
    return {
        ...question,
        ...({ __typename: 'RateQuestion' } satisfies Pick<
            RateQuestion,
            '__typename'
        >),
        addedBy: cmsUserResponse(question.addedBy),
        documents: question.documents.map(questionDocumentResponse),
        responses: question.responses.map(responseFixture),
    }
}

function contractQuestionsResponse(
    payload: IndexContractQuestionsPayload
): NonNullable<
    FetchContractWithQuestionsQuery['fetchContract']['contract']['questions']
> {
    const list = (
        questions: IndexContractQuestionsPayload['DMCOQuestions']
    ) => ({
        ...questions,
        ...({ __typename: 'ContractQuestionList' } satisfies Pick<
            ContractQuestionList,
            '__typename'
        >),
        totalCount: questions.totalCount ?? null,
        edges: questions.edges.map((edge) => ({
            ...edge,
            ...({ __typename: 'ContractQuestionEdge' } satisfies Pick<
                ContractQuestionEdge,
                '__typename'
            >),
            node: contractQuestionResponse(edge.node),
        })),
    })
    return {
        ...payload,
        DMCOQuestions: list(payload.DMCOQuestions),
        DMCPQuestions: list(payload.DMCPQuestions),
        OACTQuestions: list(payload.OACTQuestions),
    }
}

function rateQuestionsResponse(
    payload: IndexRateQuestionsPayload
): NonNullable<FetchRateWithQuestionsQuery['fetchRate']['rate']['questions']> {
    const list = (questions: IndexRateQuestionsPayload['DMCOQuestions']) => ({
        ...questions,
        ...({ __typename: 'RateQuestionList' } satisfies Pick<
            RateQuestionList,
            '__typename'
        >),
        totalCount: questions.totalCount ?? null,
        edges: questions.edges.map((edge) => ({
            ...edge,
            ...({ __typename: 'RateQuestionEdge' } satisfies Pick<
                RateQuestionEdge,
                '__typename'
            >),
            node: rateQuestionResponse(edge.node),
        })),
    })
    return {
        ...payload,
        DMCOQuestions: list(payload.DMCOQuestions),
        DMCPQuestions: list(payload.DMCPQuestions),
        OACTQuestions: list(payload.OACTQuestions),
    }
}

export {
    contractQuestionResponse,
    rateQuestionResponse,
    contractQuestionsResponse,
    rateQuestionsResponse,
}
