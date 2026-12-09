import { formatDocumentsForForm, formatDocumentsForGQL } from './formatters'

describe('GraphQL document timestamps', () => {
    it('round-trips a wire timestamp through an editable file item', () => {
        const document = {
            name: 'contract.pdf',
            s3URL: 's3://test-bucket/contract.pdf',
            sha256: 'test-hash',
            dateAdded: '2026-01-15T22:30:00.000Z',
        }
        const files = formatDocumentsForForm({
            documents: [document],
            getKey: () => 'contract.pdf',
        })

        expect(files[0]?.dateAdded).toEqual(new Date(document.dateAdded))
        expect(formatDocumentsForGQL(files)).toEqual([document])
    })
})
