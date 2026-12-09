import { featureFlags } from '@mc-review/common-code'
import { parseErrorToError } from '@mc-review/helpers'
import type { QueryResolvers } from '../../gen/gqlServer'
import type { LDService } from '../../launchDarkly/launchDarkly'
import { logResolverError, logResolverSuccess } from '../../logger'
import type { SdpApi } from '../../sdp/sdpApi'
import {
    recordResolverError,
    setResolverDetails,
    withResolverSpan,
} from '../attributeHelper'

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
                if (!sdpApi || context.oauthClient) {
                    return 'FAILURE'
                }

                try {
                    const enabled = await launchDarkly.getFeatureFlag({
                        key: context.user.email,
                        flag: featureFlags.SDP_SALESFORCE_API.flag,
                        span,
                    })
                    if (enabled !== true) {
                        return 'FAILURE'
                    }

                    await sdpApi.getSdpSubmissionsByState('GA')
                    logResolverSuccess('testSdpConnection', context)
                    return 'SUCCESS'
                } catch (error) {
                    const message = parseErrorToError(error).message
                    recordResolverError(span, message)
                    logResolverError('testSdpConnection', message, context)
                    return 'FAILURE'
                }
            }
        )
}
