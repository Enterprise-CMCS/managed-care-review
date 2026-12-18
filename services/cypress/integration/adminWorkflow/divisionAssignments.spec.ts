describe('Division assignments', () => {
    it('lets an admin clear a division and shows No division after reload', () => {
        cy.stubFeatureFlags()
        cy.interceptGraphQL()

        cy.logInAsCMSUser({ cmsUser: 'IZUMI' })
        cy.get('@fetchCurrentUserQuery')
            .its('response.body.data.fetchCurrentUser.id')
            .then((cmsUserID: string) => {
                const rowTestId = `row-${cmsUserID}`

                cy.logOut()
                cy.logInAsAdminUser({ initialURL: '/mc-review-settings' })
                cy.findByRole('link', { name: 'Division assignments' }).click()
                cy.wait('@indexUsersQuery', { timeout: 20_000 })

                cy.assignDivisionToCMSUser({ cmsUserID, division: 'DMCO' })
                cy.assignDivisionToCMSUser({
                    cmsUserID,
                    division: 'No division',
                })

                cy.reload()
                cy.wait('@indexUsersQuery', { timeout: 20_000 })
                cy.findByTestId(rowTestId).within(() => {
                    cy.findByText('No division').should('be.visible')
                })
            })
    })
})
