import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { newLocalS3Client } from './s3Local'

const buckets = {
    HEALTH_PLAN_DOCS: 'documents',
    QUESTION_ANSWER_DOCS: 'questions',
}

afterEach(() => vi.restoreAllMocks())

it.each(['HEALTH_PLAN_DOCS', 'QUESTION_ANSWER_DOCS'] as const)(
    'signs downloads for the same %s object the browser uploaded',
    async (bucket) => {
        // Intercept the PUT, but let the real SDK sign the download URLs.
        const send = vi.spyOn(S3Client.prototype, 'send').mockResolvedValue()
        const client = newLocalS3Client('http://localhost:4566', buckets)
        const file = new File(['test bytes'], 'certificate.pdf', {
            type: 'application/pdf',
        })

        const key = await client.uploadFile(file, bucket)
        if (typeof key !== 'string') throw new Error('Expected an upload key')
        const reference = await client.getS3URL(key, file.name, bucket)
        expect(reference).toBe(`s3://${buckets[bucket]}/${key}/${file.name}`)
        expect(client.getKey(reference)).toBe(key)

        // Saved documents, including linked rates, receive a canonical key
        // from the API. Older references can still supply the flat key.
        const canonicalKey = `allusers/${key}`
        expect(send).toHaveBeenCalledTimes(1)
        const put = send.mock.calls[0][0] as PutObjectCommand
        expect(put.input).toMatchObject({
            Bucket: buckets[bucket],
            Key: canonicalKey,
        })
        for (const downloadKey of [canonicalKey, key]) {
            const url = new URL(await client.getURL(downloadKey, bucket))
            expect(url.pathname).toBe(`/${buckets[bucket]}/${put.input.Key}`)
        }
    }
)
