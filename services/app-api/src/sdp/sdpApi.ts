import {
    GetSecretValueCommand,
    SecretsManagerClient,
} from '@aws-sdk/client-secrets-manager'
import { z } from 'zod'

const requestTimeoutMs = 4_000
const tokenLifetimeMs = 15 * 60_000
const tokenRefreshBufferMs = 30_000

const httpsUrl = z.url({ protocol: /^https$/ })
const credentialsSchema = z.object({
    'token-domain': httpsUrl,
    'api-domain': httpsUrl,
    'client-id': z.string().trim().min(1),
    'client-secret': z.string().trim().min(1),
})
const tokenSchema = z.object({ access_token: z.string().trim().min(1) })

type SdpApi = {
    searchSubmissions: (state: string) => Promise<void>
}

type SdpConnection = {
    accessToken: string
    apiDomain: string
    refreshAt: number
}

// Temporary exception for the MCR-6128 review deployment. Remove before merging.
const sdpEnabledForStage = (stage: string): boolean =>
    stage === 'dev' || stage === 'vymcr6128sdpapicon5b445'

function configureSdpApi({
    stage,
    region,
    secretName,
}: {
    stage: string
    region?: string
    secretName?: string
}): SdpApi | undefined {
    if (!sdpEnabledForStage(stage) || !secretName) {
        return undefined
    }

    const secretsManager = new SecretsManagerClient({ region })
    const credentialsCommand = new GetSecretValueCommand({
        SecretId: secretName,
    })
    let connection: SdpConnection | undefined
    let tokenRequest: Promise<SdpConnection> | undefined

    async function requestToken(): Promise<SdpConnection> {
        const secret = await secretsManager
            .send(credentialsCommand, {
                abortSignal: AbortSignal.timeout(requestTimeoutMs),
            })
            .catch(() => {
                throw new Error('Could not read SDP API credentials')
            })

        let credentials: z.infer<typeof credentialsSchema>
        try {
            credentials = credentialsSchema.parse(
                JSON.parse(secret.SecretString ?? '')
            )
        } catch {
            throw new Error('Invalid SDP API credentials configuration')
        }

        const refreshAt = Date.now() + tokenLifetimeMs - tokenRefreshBufferMs
        const response = await sendSdpRequest(
            new URL('/services/oauth2/token', credentials['token-domain']),
            {
                body: new URLSearchParams({
                    grant_type: 'client_credentials',
                    client_id: credentials['client-id'],
                    client_secret: credentials['client-secret'],
                }),
            },
            'token'
        )

        if (!response.ok) {
            await response.body?.cancel().catch(() => undefined)
            throw new Error(
                `SDP token request failed (HTTP ${response.status})`
            )
        }

        const token = tokenSchema.safeParse(
            await response.json().catch(() => undefined)
        )
        if (!token.success) {
            throw new Error('Invalid SDP token response')
        }

        connection = {
            accessToken: token.data.access_token,
            apiDomain: credentials['api-domain'],
            refreshAt,
        }
        return connection
    }

    function getConnection(): Promise<SdpConnection> {
        if (connection && Date.now() < connection.refreshAt) {
            return Promise.resolve(connection)
        }

        tokenRequest ??= requestToken().finally(() => {
            tokenRequest = undefined
        })
        return tokenRequest
    }

    async function search(
        state: string,
        currentConnection: SdpConnection
    ): Promise<Response> {
        const url = new URL(
            '/services/apexrest/sdp-app/submission/search',
            currentConnection.apiDomain
        )
        url.searchParams.set('state', state)

        const response = await sendSdpRequest(
            url,
            {
                headers: {
                    Authorization: `Bearer ${currentConnection.accessToken}`,
                },
            },
            'submission search'
        )
        if (response.status === 401 && connection === currentConnection) {
            connection = undefined
        }
        await response.body?.cancel().catch(() => undefined)
        return response
    }

    return {
        async searchSubmissions(state) {
            const currentConnection = await getConnection()
            let response = await search(state, currentConnection)
            if (response.status === 401) {
                response = await search(state, await getConnection())
            }

            if (!response.ok) {
                throw new Error(
                    `SDP submission search failed (HTTP ${response.status})`
                )
            }
        },
    }
}

async function sendSdpRequest(
    url: URL,
    options: RequestInit,
    operation: string
): Promise<Response> {
    try {
        return await fetch(url, {
            ...options,
            method: 'POST',
            redirect: 'error',
            signal: AbortSignal.timeout(requestTimeoutMs),
        })
    } catch {
        throw new Error(`Could not complete SDP ${operation} request`)
    }
}

export { configureSdpApi }
export type { SdpApi }
