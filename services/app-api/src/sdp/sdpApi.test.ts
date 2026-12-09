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
        const fetchMock = vi
            .spyOn(globalThis, 'fetch')
            .mockResolvedValueOnce(Response.json({ access_token: 'token-one' }))
            .mockImplementation(async () => new Response(null, { status: 200 }))
        const api = configureSdpApi(config)!

        expect(fetchMock).not.toHaveBeenCalled()
        await Promise.all([
            api.getSdpSubmissionsByState('GA'),
            api.getSdpSubmissionsByState('VA'),
        ])
        await api.getSdpSubmissionsByState('GA')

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

    it('renews the token before the 15-minute session expires', async () => {
        vi.useFakeTimers({ toFake: ['Date'] })
        const fetchMock = vi
            .spyOn(globalThis, 'fetch')
            .mockResolvedValueOnce(Response.json({ access_token: 'token-one' }))
            .mockResolvedValueOnce(new Response())
            .mockResolvedValueOnce(Response.json({ access_token: 'token-two' }))
            .mockResolvedValueOnce(new Response())
        const api = configureSdpApi(config)!

        await api.getSdpSubmissionsByState('GA')
        vi.setSystemTime(Date.now() + 14.5 * 60_000)
        await api.getSdpSubmissionsByState('GA')

        expect(fetchMock).toHaveBeenCalledTimes(4)
        expect(fetchMock.mock.calls[3][1]?.headers).toEqual({
            Authorization: 'Bearer token-two',
        })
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

        await expect(api.getSdpSubmissionsByState('GA')).rejects.toThrow(
            'HTTP 401'
        )
        expect(fetchMock).toHaveBeenCalledTimes(4)
        expect(fetchMock.mock.calls[3][1]?.headers).toEqual({
            Authorization: 'Bearer token-two',
        })

        await expect(
            api.getSdpSubmissionsByState('GA')
        ).resolves.toBeUndefined()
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

        await expect(api.getSdpSubmissionsByState('GA')).rejects.toThrow(
            'SDP token request failed (HTTP 500)'
        )
        await expect(
            api.getSdpSubmissionsByState('GA')
        ).resolves.toBeUndefined()
    })
})
