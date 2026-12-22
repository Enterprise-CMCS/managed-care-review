import { GraphQLError } from 'graphql'
import { isAdminUser } from '../../domain-models'
import type { MutationResolvers } from '../../gen/gqlServer'
import { logResolverError, logResolverSuccess } from '../../logger'
import { canWrite } from '../../oauth/oauthAuthorization'
import { NotFoundError, type Store } from '../../postgres'
import { setResolverDetails, withResolverSpan } from '../attributeHelper'
import {
    createForbiddenError,
    createInternalServerError,
    createUserInputError,
} from '../errorUtils'

const operation = 'updateCmsUserDeactivationStatus'

export function updateCmsUserDeactivationStatus(
    store: Store
): MutationResolvers['updateCmsUserDeactivationStatus'] {
    return async (_parent, { input }, context) =>
        withResolverSpan(context, operation, undefined, async (span) => {
            const { user } = context
            setResolverDetails(span, user)

            if (!canWrite(context)) {
                const message = 'OAuth client does not have write permissions'
                logResolverError(operation, message, context)
                throw new GraphQLError(message, {
                    extensions: {
                        code: 'FORBIDDEN',
                        cause: 'INSUFFICIENT_OAUTH_GRANTS',
                    },
                })
            }

            if (!isAdminUser(user)) {
                const message =
                    'Only admins can change CMS user deactivation status'
                logResolverError(operation, message, context)
                throw createForbiddenError(message)
            }

            const { cmsUserID, isDeactivated } = input
            const result = await store.updateCmsUserDeactivationStatus(
                cmsUserID,
                user.id,
                isDeactivated
            )
            if (result instanceof NotFoundError) {
                const message =
                    'cmsUserID must identify a CMS user or CMS approver'
                logResolverError(operation, message, context)
                throw createUserInputError(message, 'cmsUserID', cmsUserID)
            }
            if (result instanceof Error) {
                logResolverError(operation, result.message, context)
                throw createInternalServerError(
                    'Failed to update CMS user deactivation status',
                    'DB_ERROR'
                )
            }

            logResolverSuccess(operation, context)
            return { user: result }
        })
}
