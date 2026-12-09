import { ApolloServer } from '@apollo/server'
import { describe, expect, it, vi } from 'vitest'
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
    it('calls the injected SDP service when the flag is enabled for the user', async () => {
        const getFeatureFlag = vi
            .fn<LDService['getFeatureFlag']>()
            .mockResolvedValue(true)
        const getSdpSubmissionsByState = vi
            .fn<SdpApi['getSdpSubmissionsByState']>()
            .mockResolvedValue(undefined)
        const server = makeServer(
            { getFeatureFlag, allFlags: vi.fn() },
            { getSdpSubmissionsByState }
        )

        const response = await executeGraphQLOperation(server, {
            query,
            contextValue: context,
        })

        expect(response.errors).toBeUndefined()
        expect(response.data).toEqual({ testSdpConnection: 'SUCCESS' })
        expect(getFeatureFlag).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                key: context.user.email,
                flag: 'sdp-salesforce-api',
            })
        )
        expect(getSdpSubmissionsByState).toHaveBeenCalledExactlyOnceWith('GA')
    })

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

            expect(response.errors).toBeUndefined()
            expect(response.data).toEqual({ testSdpConnection: 'FAILURE' })
            expect(getFeatureFlag).toHaveBeenCalledOnce()
            expect(getSdpSubmissionsByState).not.toHaveBeenCalled()
        }
    )

    it('returns failure when SDP is unavailable', async () => {
        const getFeatureFlag = vi.fn().mockResolvedValue(true)
        const server = makeServer({ getFeatureFlag, allFlags: vi.fn() })

        const response = await executeGraphQLOperation(server, {
            query,
            contextValue: context,
        })

        expect(response.errors).toBeUndefined()
        expect(response.data).toEqual({ testSdpConnection: 'FAILURE' })
        expect(getFeatureFlag).not.toHaveBeenCalled()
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

        expect(response.errors).toBeUndefined()
        expect(response.data).toEqual({ testSdpConnection: 'FAILURE' })
        expect(getSdpSubmissionsByState).not.toHaveBeenCalled()
    })

    it('keeps other GraphQL fields working when SDP fails', async () => {
        const getSdpSubmissionsByState = vi
            .fn<SdpApi['getSdpSubmissionsByState']>()
            .mockRejectedValue(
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

        expect(response.errors).toBeUndefined()
        expect(response.data).toEqual({
            testSdpConnection: 'FAILURE',
            fetchCurrentUser: { email: context.user.email },
        })
        expect(getSdpSubmissionsByState).toHaveBeenCalledOnce()
    })
})
