import {
    GetSecretValueCommand,
    SecretsManagerClient,
} from '@aws-sdk/client-secrets-manager'
import { z } from 'zod'

const requestTimeoutMs = 4_000

const httpsUrl = z.url({ protocol: /^https$/ })
const credentialsSchema = z.object({
    'token-domain': httpsUrl,
    'api-domain': httpsUrl,
    'client-id': z.string().trim().min(1),
    'client-secret': z.string().trim().min(1),
})
const tokenSchema = z.object({ access_token: z.string().trim().min(1) })

type SdpApi = {
    getSdpSubmissionsByState: (
        state: string
    ) => Promise<SdpSubmissionsResponse | Error>
}

type SdpSubmissionsResponse = {
    httpStatus: number
    data: unknown
}

type SdpAuth = {
    accessToken: string
    apiDomain: string
}

function configureSdpApi({
    region,
    secretName,
}: {
    region?: string
    secretName?: string
}): SdpApi | undefined {
    if (!secretName) {
        return undefined
    }

    const secretsManager = new SecretsManagerClient({ region })
    const credentialsCommand = new GetSecretValueCommand({
        SecretId: secretName,
    })
    let cachedAuth: SdpAuth | undefined
    let tokenRequest: Promise<SdpAuth | Error> | undefined

    async function requestToken(): Promise<SdpAuth | Error> {
        const secret = await secretsManager
            .send(credentialsCommand, {
                abortSignal: AbortSignal.timeout(requestTimeoutMs),
            })
            .catch(() => new Error('Could not read SDP API credentials'))
        if (secret instanceof Error) {
            return secret
        }

        let credentials: z.infer<typeof credentialsSchema>
        try {
            credentials = credentialsSchema.parse(
                JSON.parse(secret.SecretString ?? '')
            )
        } catch {
            return new Error('Invalid SDP API credentials configuration')
        }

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
        if (response instanceof Error) {
            return response
        }

        if (!response.ok) {
            await response.body?.cancel().catch(() => undefined)
            return new Error(
                `SDP token request failed (HTTP ${response.status})`
            )
        }

        const token = tokenSchema.safeParse(
            await response.json().catch(() => undefined)
        )
        if (!token.success) {
            return new Error('Invalid SDP token response')
        }

        cachedAuth = {
            accessToken: token.data.access_token,
            apiDomain: credentials['api-domain'],
        }
        return cachedAuth
    }

    function getSdpAuth(): Promise<SdpAuth | Error> {
        // Salesforce provides no reliable expiry, so reuse the token until a 401.
        if (cachedAuth) {
            return Promise.resolve(cachedAuth)
        }

        // Concurrent callers await the same in-flight token request. Clear it
        // when it settles so later calls can request a new token if needed.
        tokenRequest ??= requestToken().finally(() => {
            tokenRequest = undefined
        })
        return tokenRequest
    }

    async function getSdpSubmissionsByState(
        state: string
    ): Promise<SdpSubmissionsResponse | Error> {
        let canRetry = true
        while (true) {
            const auth = await getSdpAuth()
            if (auth instanceof Error) {
                return auth
            }
            const url = new URL(
                '/services/apexrest/sdp-app/submission/search',
                auth.apiDomain
            )
            url.searchParams.set('state', state)

            const response = await sendSdpRequest(
                url,
                {
                    headers: { Authorization: `Bearer ${auth.accessToken}` },
                },
                'submission search'
            )
            if (response instanceof Error) {
                return response
            }
            if (response.status === 401 && cachedAuth === auth) {
                cachedAuth = undefined
            }
            if (!response.ok) {
                await response.body?.cancel().catch(() => undefined)
                if (response.status === 401 && canRetry) {
                    canRetry = false
                    continue
                }
                return new Error(
                    `SDP submission search failed (HTTP ${response.status})`
                )
            }

            try {
                const body = await response.text()
                const data: unknown = body === '' ? null : JSON.parse(body)
                return { httpStatus: response.status, data }
            } catch {
                return new Error(
                    'Could not read SDP submission search response'
                )
            }
        }
    }

    return { getSdpSubmissionsByState }
}

async function sendSdpRequest(
    url: URL,
    options: RequestInit,
    operation: string
): Promise<Response | Error> {
    try {
        return await fetch(url, {
            ...options,
            method: 'POST',
            redirect: 'error',
            signal: AbortSignal.timeout(requestTimeoutMs),
        })
    } catch {
        return new Error(`Could not complete SDP ${operation} request`)
    }
}

export { configureSdpApi }
export type { SdpApi }
