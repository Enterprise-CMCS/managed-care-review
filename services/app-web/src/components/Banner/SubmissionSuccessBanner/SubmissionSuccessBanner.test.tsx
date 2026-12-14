import { screen } from '@testing-library/react'
import { renderWithProviders } from '../../../testHelpers/jestHelpers'
import { SubmissionSuccessBanner } from './SubmissionSuccessBanner'

describe('SubmissionSuccessBanner', () => {
    it('shows the ILOS message with a link to the submission summary', () => {
        renderWithProviders(
            <SubmissionSuccessBanner
                submissionName="MCR-MN-0005-PMAP"
                submissionId="test-ilos-123"
                contractType="ILOS"
            />
        )

        expect(
            screen.getByRole('heading', {
                name: /MCR-MN-0005-PMAP was sent to CMS$/,
            })
        ).toBeInTheDocument()
        expect(
            screen.getByText(
                'CMS received your ILOS actuarial report. There are no additional actions needed at this time.'
            )
        ).toBeInTheDocument()
        expect(
            screen.getByRole('link', { name: 'View submission summary' })
        ).toHaveAttribute('href', '/submissions/ilos/test-ilos-123')
    })

    it('leaves out the summary link when it is turned off', () => {
        renderWithProviders(
            <SubmissionSuccessBanner
                submissionName="MCR-MN-0005-PMAP"
                submissionId="test-ilos-123"
                contractType="ILOS"
                showSummaryLink={false}
            />
        )

        expect(
            screen.getByText(/CMS received your ILOS actuarial report/)
        ).toBeInTheDocument()
        expect(
            screen.queryByRole('link', { name: 'View submission summary' })
        ).not.toBeInTheDocument()
    })

    it('shows only the heading when there is no contract type', () => {
        renderWithProviders(
            <SubmissionSuccessBanner submissionName="MCR-MN-0005-PMAP" />
        )

        expect(
            screen.getByRole('heading', {
                name: /MCR-MN-0005-PMAP was sent to CMS$/,
            })
        ).toBeInTheDocument()
        expect(screen.queryByRole('link')).not.toBeInTheDocument()
    })
})
