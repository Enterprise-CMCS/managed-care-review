import type { ExtendedPrismaClient } from '../prismaClient'
import { NotFoundError } from '../postgresErrors'
import { isDeleted } from '../questionResponse/questionHelpers'
import {
    findOverrideDocumentById,
    type OverrideDocumentType,
} from './findOverrideDocumentById'
import type {
    DocumentTypes,
    SharedDocument,
} from '../../domain-models/DocumentType'

export type DocumentWithOwner = SharedDocument & {
    type: DocumentTypes
    ownerStateCode: string
}

const isOverrideDocumentType = (
    docType: DocumentTypes
): docType is OverrideDocumentType =>
    docType === 'CONTRACT_DOC' ||
    docType === 'CONTRACT_SUPPORTING_DOC' ||
    docType === 'RATE_DOC' ||
    docType === 'RATE_SUPPORTING_DOC'

const owner = { select: { stateCode: true } } as const
// Undo-unlock history exposes revision IDs and unlock details, not draft documents.
const contractRevision = {
    select: { undoUnlockInfoID: true, contract: owner },
} as const
const rateRevision = {
    select: { undoUnlockInfoID: true, rate: owner },
} as const

// Match the parent Q&A reads: visibility depends on the latest action at each level.
const actions = {
    orderBy: { createdAt: 'desc' },
    take: 1,
    select: { action: true },
} as const
const contractQuestion = { select: { actions, contract: owner } }
const rateQuestion = { select: { actions, rate: owner } }

export async function findDocumentById(
    client: ExtendedPrismaClient,
    docID: string,
    docType?: DocumentTypes
): Promise<DocumentWithOwner | Error> {
    const description = docType
        ? docType.toLowerCase().replaceAll('_', ' ').replace(/doc$/, 'document')
        : 'document'
    const notFound = new NotFoundError(
        `PRISMA ERROR: Cannot find ${description} with id: ${docID}`
    )
    const where = { id: docID }

    const withOwner = (
        document: SharedDocument,
        type: DocumentTypes,
        ownerStateCode: string | undefined,
        visible: boolean
    ): DocumentWithOwner => {
        if (!ownerStateCode || !visible) throw notFound
        const { id, name, s3URL, sha256, s3BucketName, s3Key } = document
        return {
            id,
            name,
            s3URL,
            sha256,
            s3BucketName,
            s3Key,
            type,
            ownerStateCode,
        }
    }

    const baseLookups = {
        CONTRACT_DOC: async () => {
            const doc = await client.contractDocument.findUnique({
                where,
                include: { contractRevision },
            })
            if (doc)
                return withOwner(
                    doc,
                    'CONTRACT_DOC',
                    doc.contractRevision.contract.stateCode,
                    doc.contractRevision.undoUnlockInfoID === null
                )
        },
        CONTRACT_SUPPORTING_DOC: async () => {
            const doc = await client.contractSupportingDocument.findUnique({
                where,
                include: { contractRevision },
            })
            if (doc)
                return withOwner(
                    doc,
                    'CONTRACT_SUPPORTING_DOC',
                    doc.contractRevision.contract.stateCode,
                    doc.contractRevision.undoUnlockInfoID === null
                )
        },
        RATE_DOC: async () => {
            const doc = await client.rateDocument.findUnique({
                where,
                include: { rateRevision },
            })
            if (doc)
                return withOwner(
                    doc,
                    'RATE_DOC',
                    doc.rateRevision.rate.stateCode,
                    doc.rateRevision.undoUnlockInfoID === null
                )
        },
        RATE_SUPPORTING_DOC: async () => {
            const doc = await client.rateSupportingDocument.findUnique({
                where,
                include: { rateRevision },
            })
            if (doc)
                return withOwner(
                    doc,
                    'RATE_SUPPORTING_DOC',
                    doc.rateRevision.rate.stateCode,
                    doc.rateRevision.undoUnlockInfoID === null
                )
        },
        CONTRACT_QUESTION_DOC: async () => {
            const doc = await client.contractQuestionDocument.findUnique({
                where,
                include: { actions, question: contractQuestion },
            })
            if (doc)
                return withOwner(
                    doc,
                    'CONTRACT_QUESTION_DOC',
                    doc.question.contract.stateCode,
                    !isDeleted(doc) && !isDeleted(doc.question)
                )
        },
        CONTRACT_QUESTION_RESPONSE_DOC: async () => {
            const doc =
                await client.contractQuestionResponseDocument.findUnique({
                    where,
                    include: {
                        actions,
                        response: {
                            select: { actions, question: contractQuestion },
                        },
                    },
                })
            if (doc)
                return withOwner(
                    doc,
                    'CONTRACT_QUESTION_RESPONSE_DOC',
                    doc.response.question.contract.stateCode,
                    !isDeleted(doc) &&
                        !isDeleted(doc.response) &&
                        !isDeleted(doc.response.question)
                )
        },
        RATE_QUESTION_DOC: async () => {
            const doc = await client.rateQuestionDocument.findUnique({
                where,
                include: { actions, question: rateQuestion },
            })
            if (doc)
                return withOwner(
                    doc,
                    'RATE_QUESTION_DOC',
                    doc.question.rate.stateCode,
                    !isDeleted(doc) && !isDeleted(doc.question)
                )
        },
        RATE_QUESTION_RESPONSE_DOC: async () => {
            const doc = await client.rateQuestionResponseDocument.findUnique({
                where,
                include: {
                    actions,
                    response: { select: { actions, question: rateQuestion } },
                },
            })
            if (doc)
                return withOwner(
                    doc,
                    'RATE_QUESTION_RESPONSE_DOC',
                    doc.response.question.rate.stateCode,
                    !isDeleted(doc) &&
                        !isDeleted(doc.response) &&
                        !isDeleted(doc.response.question)
                )
        },
    } satisfies Record<
        DocumentTypes,
        () => Promise<DocumentWithOwner | undefined>
    >

    try {
        if (docType) {
            const baseDoc = await baseLookups[docType]()
            if (baseDoc) return baseDoc

            if (isOverrideDocumentType(docType)) {
                const overrideDoc = await findOverrideDocumentById(
                    client,
                    docID,
                    docType
                )
                if (overrideDoc instanceof Error) return overrideDoc
                if (overrideDoc)
                    return withOwner(
                        overrideDoc,
                        docType,
                        overrideDoc.ownerStateCode,
                        true
                    )
            }
        } else {
            // Override row IDs remain a typed lookup only.
            const results = await Promise.all(
                Object.values(baseLookups).map((lookup) => lookup())
            )
            const matches = results.filter((doc) => doc !== undefined)
            if (matches.length === 1) return matches[0]
        }

        return notFound
    } catch (err) {
        return err instanceof Error
            ? err
            : new Error('Failed to fetch document')
    }
}
