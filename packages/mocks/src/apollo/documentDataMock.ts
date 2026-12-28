import type {
    DocumentFragmentFragment,
    GenericDocumentFragmentFragment as GenericDocument,
} from '../gen/gqlClient'

const s3DlUrl =
    'https://fake-bucket.s3.amazonaws.com/file.pdf?AWSAccessKeyId=AKIAIOSFODNN7EXAMPLE&Expires=1719564800&Signature=abc123def456ghijk' //pragma: allowlist secret

export { s3DlUrl }

export function mockQuestionDocument(
    id: string,
    s3URL = `s3://bucketname/key/${id}`
): DocumentFragmentFragment {
    return {
        __typename: 'Document',
        id,
        name: id,
        s3URL,
        downloadURL: s3DlUrl,
        s3BucketName: null,
        s3Key: null,
    }
}

export function mockDocument({
    name,
    s3URL,
    ...overrides
}: Pick<GenericDocument, 'name' | 's3URL'> &
    Partial<GenericDocument>): GenericDocument {
    return {
        __typename: 'GenericDocument',
        id: null,
        name,
        s3URL,
        sha256: 'fakesha',
        downloadURL: null,
        dateAdded: null,
        s3BucketName: null,
        s3Key: null,
        ...overrides,
    }
}

export function mockEqroDocument(id: string, dateAdded: string) {
    return mockDocument({
        id,
        name: 'contract_document.docx',
        s3URL: 's3://local-uploads/TypeError: Failed to fetch/contract_document.docx',
        sha256: 'e6cc7c19ce9ab8f8d705fbe1bbf6978f5edbf5a32e08eeb7c4dd8920af204b3e', // pragma: allowlist secret
        dateAdded,
        downloadURL: 'http://localhost:4566/fake-download-url',
    })
}
