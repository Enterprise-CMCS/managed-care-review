import { ApolloServer } from '@apollo/server'
import { trace } from '@opentelemetry/api'
import { afterEach, describe, expect, it, vi } from 'vitest'
import typeDefs from '../../../../app-graphql/src/schema.graphql'
import type { Emailer } from '../../emailer'
import type { Context } from '../../handlers/apollo_gql'
import type { LDService } from '../../launchDarkly/launchDarkly'
import type { Store } from '../../postgres'
import type { S3ClientT } from '../../s3'
import type { SdpApi } from '../../sdp/sdpApi'
import { executeGraphQLOperation } from '../../testHelpers/apolloV4ResponseHelper'
import type { DocumentZipService } from '../../zip/generateZip'
import { configureResolvers } from '../configureResolvers'

const context: Context = {
    user: {
        id: 'dev-tester',
        email: 'tester@example.com',
        role: 'ADMIN_USER',
        givenName: 'Dev',
        familyName: 'Tester',
    },
}
const query = '{ testSdpConnection }'

function makeServer(launchDarkly: LDService, sdpApi?: SdpApi) {
    const resolvers = configureResolvers(
        {} as Store,
        {} as Emailer,
        launchDarkly,
        {} as S3ClientT,
        'https://example.com',
        {} as DocumentZipService,
        sdpApi
    )
    return new ApolloServer<Context>({ typeDefs, resolvers })
}

describe('testSdpConnection', () => {
    afterEach(() => {
        vi.restoreAllMocks()
    })

    it.each([
        {
            data: [{ id: 'submission-one' }],
            attributes: { 'sdp.http.status_code': 200, 'sdp.result_count': 1 },
        },
        {
            data: { count: 0 },
            attributes: { 'sdp.http.status_code': 200, 'sdp.result_count': 0 },
        },
        {
            data: { count: 'unknown', id: 'submission-one' },
            attributes: { 'sdp.http.status_code': 200 },
        },
    ])(
        'calls the injected SDP service and records $attributes on the span',
        async ({ data, attributes }) => {
            const log = vi.spyOn(console, 'info').mockImplementation(() => {})
            const tracer = trace.getTracer('sdp-resolver-test')
            const span = tracer.startSpan('testSdpConnection')
            const setAttributes = vi.spyOn(span, 'setAttributes')
            vi.spyOn(tracer, 'startSpan').mockReturnValue(span)
            const getFeatureFlag = vi
                .fn<LDService['getFeatureFlag']>()
                .mockResolvedValue(true)
            const getSdpSubmissionsByState = vi
                .fn<SdpApi['getSdpSubmissionsByState']>()
                .mockResolvedValue({ httpStatus: 200, data })
            const server = makeServer(
                { getFeatureFlag, allFlags: vi.fn() },
                { getSdpSubmissionsByState }
            )

            const response = await executeGraphQLOperation(server, {
                query,
                contextValue: { ...context, tracer },
            })

            expect(response.errors).toBeUndefined()
            expect(response.data).toEqual({ testSdpConnection: 'SUCCESS' })
            expect(getFeatureFlag).toHaveBeenCalledExactlyOnceWith(
                expect.objectContaining({
                    key: context.user.email,
                    flag: 'sdp-salesforce-api',
                })
            )
            expect(getSdpSubmissionsByState).toHaveBeenCalledExactlyOnceWith(
                'GA'
            )
            expect(setAttributes).toHaveBeenLastCalledWith(attributes)
            expect(log).toHaveBeenCalledExactlyOnceWith({
                message: 'testSdpConnection succeeded',
                operation: 'testSdpConnection',
                status: 'SUCCESS',
                requestContext: {
                    requestId: undefined,
                    userId: context.user.id,
                    role: context.user.role,
                    oauthClient: undefined,
                },
            })
        }
    )

    it.each([false, undefined])(
        'skips SDP when the flag resolves to %s',
        async (flagValue) => {
            const getFeatureFlag = vi.fn().mockResolvedValue(flagValue)
            const getSdpSubmissionsByState =
                vi.fn<SdpApi['getSdpSubmissionsByState']>()
            const server = makeServer(
                { getFeatureFlag, allFlags: vi.fn() },
                { getSdpSubmissionsByState }
            )

            const response = await executeGraphQLOperation(server, {
                query,
                contextValue: context,
            })

            expect(response.errors).toMatchObject([
                {
                    message: 'SDP API feature is disabled',
                    extensions: { code: 'FORBIDDEN' },
                },
            ])
            expect(response.data).toEqual({ testSdpConnection: null })
            expect(getFeatureFlag).toHaveBeenCalledOnce()
            expect(getSdpSubmissionsByState).not.toHaveBeenCalled()
        }
    )

    it('reports a configuration error when SDP is unavailable', async () => {
        const getFeatureFlag = vi.fn().mockResolvedValue(true)
        const server = makeServer({ getFeatureFlag, allFlags: vi.fn() })

        const response = await executeGraphQLOperation(server, {
            query,
            contextValue: context,
        })

        expect(response.errors).toMatchObject([
            {
                message: 'SDP API configuration is missing',
                extensions: {
                    code: 'INTERNAL_SERVER_ERROR',
                    cause: 'SDP_NOT_CONFIGURED',
                },
            },
        ])
        expect(response.data).toEqual({ testSdpConnection: null })
        expect(getFeatureFlag).not.toHaveBeenCalled()
    })

    it('returns a GraphQL error when checking the flag fails', async () => {
        const getSdpSubmissionsByState =
            vi.fn<SdpApi['getSdpSubmissionsByState']>()
        const server = makeServer(
            {
                getFeatureFlag: vi
                    .fn()
                    .mockRejectedValue(new Error('LaunchDarkly error details')),
                allFlags: vi.fn(),
            },
            { getSdpSubmissionsByState }
        )

        const response = await executeGraphQLOperation(server, {
            query,
            contextValue: context,
        })

        expect(response.errors).toMatchObject([
            {
                message: 'Could not evaluate the SDP API feature flag',
                extensions: {
                    code: 'INTERNAL_SERVER_ERROR',
                    cause: 'SDP_FLAG_ERROR',
                },
            },
        ])
        expect(response.data).toEqual({ testSdpConnection: null })
        expect(getSdpSubmissionsByState).not.toHaveBeenCalled()
    })

    it('skips SDP for an external OAuth caller', async () => {
        const getFeatureFlag = vi.fn().mockResolvedValue(true)
        const getSdpSubmissionsByState =
            vi.fn<SdpApi['getSdpSubmissionsByState']>()
        const server = makeServer(
            { getFeatureFlag, allFlags: vi.fn() },
            { getSdpSubmissionsByState }
        )

        const response = await executeGraphQLOperation(server, {
            query,
            contextValue: {
                ...context,
                oauthClient: {
                    clientId: 'external-client',
                    iss: 'https://example.com',
                    grants: [],
                    scopes: [],
                    isDelegatedUser: true,
                },
            },
        })

        expect(response.errors).toMatchObject([
            {
                message:
                    'SDP connection testing is restricted to internal users',
                extensions: { code: 'FORBIDDEN' },
            },
        ])
        expect(response.data).toEqual({ testSdpConnection: null })
        expect(getSdpSubmissionsByState).not.toHaveBeenCalled()
    })

    it('keeps other GraphQL fields working when SDP fails', async () => {
        const getSdpSubmissionsByState = vi
            .fn<SdpApi['getSdpSubmissionsByState']>()
            .mockResolvedValue(
                new Error('SDP submission search failed (HTTP 503)')
            )
        const server = makeServer(
            {
                getFeatureFlag: vi.fn().mockResolvedValue(true),
                allFlags: vi.fn(),
            },
            { getSdpSubmissionsByState }
        )

        const response = await executeGraphQLOperation(server, {
            query: '{ testSdpConnection fetchCurrentUser { ... on AdminUser { email } } }',
            contextValue: context,
        })

        expect(response.errors).toMatchObject([
            {
                message: 'SDP submission search failed (HTTP 503)',
                path: ['testSdpConnection'],
                extensions: {
                    code: 'INTERNAL_SERVER_ERROR',
                    cause: 'SDP_API_ERROR',
                },
            },
        ])
        expect(response.data).toEqual({
            testSdpConnection: null,
            fetchCurrentUser: { email: context.user.email },
        })
        expect(getSdpSubmissionsByState).toHaveBeenCalledOnce()
    })
})
