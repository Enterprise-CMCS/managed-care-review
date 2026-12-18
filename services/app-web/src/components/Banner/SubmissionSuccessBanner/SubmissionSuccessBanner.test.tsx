import { screen } from '@testing-library/react'
import { renderWithProviders } from '../../../testHelpers/jestHelpers'
import { SubmissionSuccessBanner } from './SubmissionSuccessBanner'

describe('SubmissionSuccessBanner', () => {
    it('shows the ILOS message under the heading', () => {
        renderWithProviders(
            <SubmissionSuccessBanner
                submissionName="MCR-MN-0005-PMAP"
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
                'CMS received your ILOS Actuarial Report. There are no additional actions needed at this time.'
            )
        ).toBeInTheDocument()
        expect(screen.queryByRole('link')).not.toBeInTheDocument()
    })

    it('shows the health plan message only for health plan submissions', () => {
        renderWithProviders(
            <SubmissionSuccessBanner
                submissionName="MCR-MN-0005-PMAP"
                contractType="HEALTH_PLAN"
            />
        )

        expect(
            screen.getByText(/ask your DMCO lead analyst to unlock/)
        ).toBeInTheDocument()
        expect(
            screen.queryByText(/CMS received your ILOS Actuarial Report/)
        ).not.toBeInTheDocument()
    })

    it('shows only the heading when there is no submission type', () => {
        renderWithProviders(
            <SubmissionSuccessBanner submissionName="MCR-MN-0005-PMAP" />
        )

        expect(
            screen.getByRole('heading', {
                name: /MCR-MN-0005-PMAP was sent to CMS$/,
            })
        ).toBeInTheDocument()
        expect(
            screen.getByTestId('submissionSuccessBanner')
        ).not.toHaveTextContent(/CMS received|DMCO/)
    })
})
