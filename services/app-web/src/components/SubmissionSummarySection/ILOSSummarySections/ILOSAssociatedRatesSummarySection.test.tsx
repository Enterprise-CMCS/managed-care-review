import { screen, within } from '@testing-library/react'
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

        const linkedRate = await screen.findByTestId('ilos-linked-rate')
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
