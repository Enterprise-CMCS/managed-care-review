import { SecretsManagerClient } from '@aws-sdk/client-secrets-manager'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { configureSdpApi } from './sdpApi'

const config = { region: 'us-east-1', secretName: 'sdp-test' }
const credentials = {
    'token-domain': 'https://token.example.test/',
    'api-domain': 'https://api.example.test/',
    'client-id': 'test-client',
    'client-secret': 'test-secret',
}

describe('SDP API', () => {
    beforeEach(() => {
        vi.spyOn(SecretsManagerClient.prototype, 'send').mockImplementation(
            () => Promise.resolve({ SecretString: JSON.stringify(credentials) })
        )
    })

    afterEach(() => {
        vi.useRealTimers()
        vi.restoreAllMocks()
    })

    it('configures the service lazily when a secret name is provided', () => {
        expect(configureSdpApi({ region: 'us-east-1' })).toBeUndefined()
        expect(configureSdpApi(config)).toBeDefined()
        expect(SecretsManagerClient.prototype.send).not.toHaveBeenCalled()
    })

    it('gets credentials and a token lazily and shares the token across requests', async () => {
        const submissions = [{ id: 'submission-one' }]
        const fetchMock = vi
            .spyOn(globalThis, 'fetch')
            .mockResolvedValueOnce(Response.json({ access_token: 'token-one' }))
            .mockImplementation(async () => Response.json(submissions))
        const api = configureSdpApi(config)!

        expect(fetchMock).not.toHaveBeenCalled()
        await Promise.all([
            api.getSdpSubmissionsByState('GA'),
            api.getSdpSubmissionsByState('VA'),
        ])
        await expect(api.getSdpSubmissionsByState('GA')).resolves.toEqual({
            httpStatus: 200,
            data: submissions,
        })

        expect(
            SecretsManagerClient.prototype.send
        ).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ input: { SecretId: 'sdp-test' } }),
            expect.objectContaining({ abortSignal: expect.any(AbortSignal) })
        )
        expect(fetchMock).toHaveBeenCalledTimes(4)
        const [tokenUrl, tokenOptions] = fetchMock.mock.calls[0]
        expect(String(tokenUrl)).toBe(
            'https://token.example.test/services/oauth2/token'
        )
        expect(tokenOptions?.method).toBe('POST')
        expect(
            Object.fromEntries(tokenOptions?.body as URLSearchParams)
        ).toEqual({
            grant_type: 'client_credentials',
            client_id: 'test-client',
            client_secret: 'test-secret',
        })
        const [searchUrl, searchOptions] = fetchMock.mock.calls[3]
        expect(String(searchUrl)).toBe(
            'https://api.example.test/services/apexrest/sdp-app/submission/search?state=GA'
        )
        expect(searchOptions).toMatchObject({
            method: 'POST',
            headers: { Authorization: 'Bearer token-one' },
        })
    })

    it('reuses the cached token after 15 minutes when Salesforce accepts it', async () => {
        vi.useFakeTimers({ toFake: ['Date'] })
        const fetchMock = vi
            .spyOn(globalThis, 'fetch')
            .mockResolvedValueOnce(Response.json({ access_token: 'token-one' }))
            .mockResolvedValueOnce(new Response())
            .mockResolvedValueOnce(new Response())
        const api = configureSdpApi(config)!

        await api.getSdpSubmissionsByState('GA')
        vi.setSystemTime(Date.now() + 16 * 60_000)
        await api.getSdpSubmissionsByState('GA')

        expect(fetchMock).toHaveBeenCalledTimes(3)
        expect(fetchMock.mock.calls[2][1]?.headers).toEqual({
            Authorization: 'Bearer token-one',
        })
    })

    it('shares one replacement token when concurrent searches receive a 401', async () => {
        const fetchMock = vi
            .spyOn(globalThis, 'fetch')
            .mockResolvedValueOnce(Response.json({ access_token: 'token-one' }))
            .mockResolvedValueOnce(new Response(null, { status: 401 }))
            .mockResolvedValueOnce(new Response(null, { status: 401 }))
            .mockResolvedValueOnce(Response.json({ access_token: 'token-two' }))
            .mockResolvedValueOnce(new Response())
            .mockResolvedValueOnce(new Response())
        const api = configureSdpApi(config)!

        await Promise.all([
            api.getSdpSubmissionsByState('GA'),
            api.getSdpSubmissionsByState('VA'),
        ])

        expect(SecretsManagerClient.prototype.send).toHaveBeenCalledTimes(2)
        expect(
            fetchMock.mock.calls.map(([url, options]) => [
                new URL(String(url)).searchParams.get('state'),
                new Headers(options?.headers).get('Authorization'),
            ])
        ).toEqual([
            [null, null],
            ['GA', 'Bearer token-one'],
            ['VA', 'Bearer token-one'],
            [null, null],
            ['GA', 'Bearer token-two'],
            ['VA', 'Bearer token-two'],
        ])
    })

    it('retries the search once after a 401 and discards a rejected replacement token', async () => {
        const fetchMock = vi
            .spyOn(globalThis, 'fetch')
            .mockResolvedValueOnce(Response.json({ access_token: 'token-one' }))
            .mockResolvedValueOnce(new Response(null, { status: 401 }))
            .mockResolvedValueOnce(Response.json({ access_token: 'token-two' }))
            .mockResolvedValueOnce(new Response(null, { status: 401 }))
            .mockResolvedValueOnce(
                Response.json({ access_token: 'token-three' })
            )
            .mockResolvedValueOnce(new Response())
        const api = configureSdpApi(config)!

        await expect(api.getSdpSubmissionsByState('GA')).resolves.toEqual(
            new Error('SDP submission search failed (HTTP 401)')
        )
        expect(fetchMock).toHaveBeenCalledTimes(4)
        expect(fetchMock.mock.calls[3][1]?.headers).toEqual({
            Authorization: 'Bearer token-two',
        })

        await expect(api.getSdpSubmissionsByState('GA')).resolves.toEqual({
            httpStatus: 200,
            data: null,
        })
        expect(fetchMock).toHaveBeenCalledTimes(6)
        expect(fetchMock.mock.calls[5][1]?.headers).toEqual({
            Authorization: 'Bearer token-three',
        })
    })

    it('allows the next call to recover after a token request failure', async () => {
        vi.spyOn(globalThis, 'fetch')
            .mockResolvedValueOnce(
                new Response('upstream error', { status: 500 })
            )
            .mockResolvedValueOnce(Response.json({ access_token: 'token-one' }))
            .mockResolvedValueOnce(new Response())
        const api = configureSdpApi(config)!

        await expect(api.getSdpSubmissionsByState('GA')).resolves.toEqual(
            new Error('SDP token request failed (HTTP 500)')
        )
        await expect(api.getSdpSubmissionsByState('GA')).resolves.toEqual({
            httpStatus: 200,
            data: null,
        })
    })

    it('returns a safe error when the secret lookup fails', async () => {
        vi.mocked(SecretsManagerClient.prototype.send).mockImplementationOnce(
            () => Promise.reject(new Error('Secrets Manager error details'))
        )
        const fetchMock = vi.spyOn(globalThis, 'fetch')
        const api = configureSdpApi(config)!

        await expect(api.getSdpSubmissionsByState('GA')).resolves.toEqual(
            new Error('Could not read SDP API credentials')
        )
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('returns a safe error when the submissions request fails before receiving a response', async () => {
        vi.spyOn(globalThis, 'fetch')
            .mockResolvedValueOnce(Response.json({ access_token: 'token-one' }))
            .mockRejectedValueOnce(new Error('HTTP client error details'))
        const api = configureSdpApi(config)!

        await expect(api.getSdpSubmissionsByState('GA')).resolves.toEqual(
            new Error('Could not complete SDP submission search request')
        )
    })

    it('returns a safe error when the successful response contains invalid JSON', async () => {
        vi.spyOn(globalThis, 'fetch')
            .mockResolvedValueOnce(Response.json({ access_token: 'token-one' }))
            .mockResolvedValueOnce(new Response('unparseable upstream payload'))
        const api = configureSdpApi(config)!

        await expect(api.getSdpSubmissionsByState('GA')).resolves.toEqual(
            new Error('Could not read SDP submission search response')
        )
    })
})
