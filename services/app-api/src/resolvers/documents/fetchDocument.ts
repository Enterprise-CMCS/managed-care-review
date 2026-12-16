import { GraphQLError } from 'graphql'
import type { QueryResolvers } from '../../gen/gqlServer'
import { NotFoundError, type Store } from '../../postgres'
import { setResolverDetails, withResolverSpan } from '../attributeHelper'
import { canRead } from '../../oauth/oauthAuthorization'
import { logResolverError, logResolverSuccess } from '../../logger'
import type { S3ClientT } from '../../s3'
import { getS3Key } from '../../s3'
import type { SharedDocument } from '../../domain-models/DocumentType'
import { hasReadPermissions, isStateUser } from '../../domain-models'
import { createForbiddenError, createUserInputError } from '../errorUtils'

export function fetchDocumentResolver(
    store: Pick<Store, 'findDocumentById'>,
    s3Client: Pick<S3ClientT, 'getURL'>
): QueryResolvers['fetchDocument'] {
    return async (_parent, { input }, context) => {
        const { user } = context

        return withResolverSpan(
            context,
            'fetchDocument',
            {
                'document.id': input.documentID,
                ...(input.documentType
                    ? { 'document.type': input.documentType }
                    : {}),
            },
            async (span) => {
                setResolverDetails(span, user)

                if (!canRead(context)) {
                    const errMessage = `OAuth client does not have read permissions`
                    logResolverError('fetchDocument', errMessage, context)

                    throw new GraphQLError(errMessage, {
                        extensions: {
                            code: 'FORBIDDEN',
                            cause: 'INSUFFICIENT_OAUTH_GRANTS',
                        },
                    })
                }

                const fetchedDocument = await store.findDocumentById(
                    input.documentID,
                    input.documentType ?? undefined
                )

                if (fetchedDocument instanceof Error) {
                    const errMessage = `Issue finding document message: ${fetchedDocument.message}`
                    logResolverError('fetchDocument', errMessage, context)

                    if (fetchedDocument instanceof NotFoundError) {
                        throw new GraphQLError(errMessage, {
                            extensions: {
                                code: 'NOT_FOUND',
                                cause: 'DB_ERROR',
                            },
                        })
                    }

                    throw new GraphQLError(errMessage, {
                        extensions: {
                            code: 'INTERNAL_SERVER_ERROR',
                            cause: 'DB_ERROR',
                        },
                    })
                }

                const { ownerStateCode } = fetchedDocument
                if (
                    !ownerStateCode ||
                    (isStateUser(user)
                        ? user.stateCode !== ownerStateCode
                        : !hasReadPermissions(user))
                ) {
                    const errMessage =
                        'User not authorized to fetch this document'
                    logResolverError('fetchDocument', errMessage, context)
                    throw createForbiddenError(errMessage)
                }

                const key = getS3Key(fetchedDocument)
                if (key instanceof Error) {
                    const errMsg = `Document missing valid s3Key. Invalid for docID: ${input.documentID}: ${key.message}`
                    logResolverError('fetchDocument', errMsg, context)
                    throw new GraphQLError(errMsg, {
                        extensions: {
                            code: 'NOT_FOUND',
                            cause: 'DB_ERROR',
                        },
                    })
                }
                const expiresIn =
                    input.expiresIn === undefined || input.expiresIn === null
                        ? 3600
                        : input.expiresIn
                if (expiresIn > 604800 || expiresIn <= 0) {
                    const errMessage = `expiresIn field must be in range: 1 - 604,800 seconds (1 week). currently set to ${input.expiresIn}`
                    logResolverError('fetchDocument', errMessage, context)
                    throw createUserInputError(errMessage, 'expiresIn')
                }
                const qaDocs = [
                    'CONTRACT_QUESTION_DOC',
                    'CONTRACT_QUESTION_RESPONSE_DOC',
                    'RATE_QUESTION_DOC',
                    'RATE_QUESTION_RESPONSE_DOC',
                ]
                const bucketName = qaDocs.includes(fetchedDocument.type)
                    ? 'QUESTION_ANSWER_DOCS'
                    : 'HEALTH_PLAN_DOCS'
                const url = await s3Client.getURL(key, bucketName, expiresIn)
                if (!url) {
                    const errMessage = 'error getting download url from S3'
                    logResolverError('fetchDocument', errMessage, context)
                    throw new GraphQLError(errMessage, {
                        extensions: {
                            code: 'NOT_FOUND',
                            cause: 'DB_ERROR',
                        },
                    })
                }
                const doc: SharedDocument = {
                    id: fetchedDocument.id,
                    name: fetchedDocument.name,
                    s3URL: fetchedDocument.s3URL,
                    sha256: fetchedDocument.sha256 ?? undefined,
                    downloadURL: url,
                    s3BucketName: fetchedDocument.s3BucketName ?? undefined,
                    s3Key: fetchedDocument.s3Key ?? undefined,
                }

                logResolverSuccess(
                    context.oauthClient
                        ? 'fetchDocument - oauthClient'
                        : 'fetchDocument',
                    context
                )
                return { document: doc }
            }
        )
    }
}
