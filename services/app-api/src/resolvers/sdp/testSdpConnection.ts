import { featureFlags } from '@mc-review/common-code'
import { z } from 'zod'
import type { QueryResolvers } from '../../gen/gqlServer'
import type { LDService } from '../../launchDarkly/launchDarkly'
import { logResolverError, logResolverSuccess } from '../../logger'
import type { SdpApi } from '../../sdp/sdpApi'
import { setResolverDetails, withResolverSpan } from '../attributeHelper'
import { createForbiddenError, createInternalServerError } from '../errorUtils'

const sdpResultCountSchema = z.object({ count: z.int().nonnegative() })

export function testSdpConnectionResolver(
    launchDarkly: LDService,
    sdpApi?: SdpApi
): QueryResolvers['testSdpConnection'] {
    return async (_parent, _args, context) =>
        withResolverSpan(
            context,
            'testSdpConnection',
            undefined,
            async (span) => {
                setResolverDetails(span, context.user)
                if (context.oauthClient) {
                    throw createForbiddenError(
                        'SDP connection testing is restricted to internal users'
                    )
                }
                if (!sdpApi) {
                    throw createInternalServerError(
                        'SDP API configuration is missing',
                        'SDP_NOT_CONFIGURED'
                    )
                }

                const enabled = await launchDarkly
                    .getFeatureFlag({
                        key: context.user.email,
                        flag: featureFlags.SDP_SALESFORCE_API.flag,
                        span,
                    })
                    .catch(() => {
                        throw createInternalServerError(
                            'Could not evaluate the SDP API feature flag',
                            'SDP_FLAG_ERROR'
                        )
                    })
                if (enabled !== true) {
                    throw createForbiddenError('SDP API feature is disabled')
                }

                const result = await sdpApi.getSdpSubmissionsByState('GA')
                if (result instanceof Error) {
                    logResolverError(
                        'testSdpConnection',
                        result.message,
                        context
                    )
                    throw createInternalServerError(
                        result.message,
                        'SDP_API_ERROR'
                    )
                }

                const resultCount = Array.isArray(result.data)
                    ? result.data.length
                    : sdpResultCountSchema.safeParse(result.data).data?.count
                span?.setAttributes({
                    'sdp.http.status_code': result.httpStatus,
                    ...(resultCount !== undefined && {
                        'sdp.result_count': resultCount,
                    }),
                })
                logResolverSuccess('testSdpConnection', context)
                return 'SUCCESS'
            }
        )
}
