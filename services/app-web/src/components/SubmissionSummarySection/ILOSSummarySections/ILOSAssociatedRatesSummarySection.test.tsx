import { screen, waitFor, within } from '@testing-library/react'
import {
    fetchCurrentUserMock,
    mockContractPackageSubmitted,
    mockValidCMSUser,
} from '@mc-review/mocks'
import { renderWithProviders } from '../../../testHelpers'
import { ILOSAssociatedRatesSummarySection } from './ILOSAssociatedRatesSummarySection'

describe('ILOSAssociatedRatesSummarySection', () => {
    it('links linked rate titles to the rate summary for CMS users', async () => {
        const contract = mockContractPackageSubmitted({
            contractSubmissionType: 'ILOS',
        })
        const rateRevision = contract.packageSubmissions[0].rateRevisions[0]

        renderWithProviders(
            <ILOSAssociatedRatesSummarySection
                contract={contract}
                isStateUser={false}
                submissionName="MCR-ILOS-MN-0005"
            />,
            {
                apolloProvider: {
                    mocks: [
                        fetchCurrentUserMock({
                            user: mockValidCMSUser(),
                            statusCode: 200,
                        }),
                    ],
                },
            }
        )

        // Linked rates are drawn by RateDetailsSummarySection, one card per revision
        const linkedRate = await waitFor(() => {
            const card = document.getElementById(
                `rate-details-${rateRevision.id}`
            )
            expect(card).toBeInTheDocument()
            return card as HTMLElement
        })
        const titleLink = await within(linkedRate).findByRole('link', {
            name: rateRevision.formData.rateCertificationName ?? '',
        })
        expect(titleLink).toHaveAttribute(
            'href',
            `/rates/${rateRevision.rateID}`
        )
        // Submitted submissions have no Edit link
        expect(
            screen.queryByRole('link', { name: /Edit/ })
        ).not.toBeInTheDocument()
    })
})
