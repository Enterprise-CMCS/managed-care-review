import { mockContractPackageSubmitted } from '@mc-review/mocks'
import { ZipDownloadLink } from './ZipDownloadLink'
import { render, screen } from '@testing-library/react'

describe('zip download link', () => {
    const contract = mockContractPackageSubmitted()

    it('renders the supplied ZIP URL as a secure link without an Apollo provider', () => {
        const downloadUrl =
            'https://example.com/contract.zip?X-Amz-Signature=test'
        const [zipPackage] =
            contract.packageSubmissions[0].contractRevision.documentZipPackages!
        render(
            <ZipDownloadLink
                type="CONTRACT"
                documentZipPackages={[{ ...zipPackage, downloadUrl }]}
                documentCount={2}
            />
        )

        const link = screen.getByRole('link', {
            name: 'Download contract documents (2 files)',
        })
        expect(link).toHaveAttribute('href', downloadUrl)
        expect(link).toHaveAttribute('target', '_blank')
        expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    })

    it('renders the correct text for rates', () => {
        render(
            <ZipDownloadLink
                type={'RATE'}
                documentZipPackages={
                    contract.packageSubmissions[0].rateRevisions[0]
                        .documentZipPackages!
                }
                documentCount={2}
            />
        )

        expect(
            screen.getByText('Download rate documents (2 files)')
        ).toBeInTheDocument()
    })

    it('renders singular version of document', () => {
        render(
            <ZipDownloadLink
                type={'CONTRACT'}
                documentZipPackages={
                    contract.packageSubmissions[0].contractRevision
                        .documentZipPackages!
                }
                documentCount={1}
            />
        )

        //'files' here should be singular not plural
        expect(
            screen.getByText('Download contract documents (1 file)')
        ).toBeInTheDocument()
    })
})
