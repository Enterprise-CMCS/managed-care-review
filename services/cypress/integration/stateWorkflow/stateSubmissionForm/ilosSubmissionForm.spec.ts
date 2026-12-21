import { stateUser } from '../../../utils/apollo-test-utils'

describe('state user in ILOS submission form', () => {
    beforeEach(() => {
        cy.stubFeatureFlags()
        cy.interceptGraphQL()
    })

    it('can submit an ILOS actuarial report with external and linked rate certifications', () => {
        cy.interceptFeatureFlags({ 'ilos-submissions': true })

        cy.apiCreateAndSubmitContractWithRates(stateUser()).then((contract) => {
            const linkedRateName =
                contract.packageSubmissions[0].rateRevisions[0].formData
                    .rateCertificationName!

            cy.logInAsStateUser()
            cy.startNewILOSSubmission()

            // Add a rate submitted outside MC-Review
            cy.findByText(
                'No, this rate certification was not submitted in MC-Review'
            ).click()
            cy.findAllByLabelText('Start date')
                .parents()
                .findByTestId('date-picker-external-input')
                .type('04/01/2024')
                .blur()
            cy.findAllByLabelText('End date')
                .parents()
                .findByTestId('date-picker-external-input')
                .type('03/31/2025')
                .blur()
            cy.findByLabelText('Rate control name').type('MN-EXT-2024')

            // Link a rate from the submitted contract
            cy.findByRole('button', {
                name: 'Add another associated rate certification',
            }).click()
            cy.findAllByText(
                'Yes, this rate certification was submitted in MC-Review'
            )
                .eq(1)
                .click()
            cy.findByRole('combobox', { name: 'linked rate (required)' }).click(
                { force: true }
            )
            cy.findAllByText(linkedRateName).first().click()
            cy.findByText(/Submission date/).should('be.visible')
            cy.navigateContractRatesForm('SAVE_DRAFT')
            cy.reload()
            cy.findByLabelText('Rate control name').should(
                'have.value',
                'MN-EXT-2024'
            )
            cy.findByText(/Submission date/).should('be.visible')

            cy.findByLabelText('Rate control name')
                .clear()
                .type('MN-EXT-2024 revised')
            cy.navigateContractRatesForm('CONTINUE')
            cy.fillOutStateContact()
            cy.navigateContractForm('CONTINUE')

            cy.findByTestId('ilos-review-submit').should('exist')
            cy.findByTestId('ilos-external-rate').should(
                'contain.text',
                'MN-EXT-2024 revised'
            )
            cy.findByTestId('ilos-linked-rate').should(
                'contain.text',
                linkedRateName
            )
            cy.submitStateSubmissionForm()
            cy.findByTestId('ilos-submission-summary').should('exist')
            cy.findByTestId('ilos-external-rate').should(
                'contain.text',
                'MN-EXT-2024 revised'
            )
            cy.findByTestId('ilos-linked-rate').should(
                'contain.text',
                linkedRateName
            )
        })
    })
})
