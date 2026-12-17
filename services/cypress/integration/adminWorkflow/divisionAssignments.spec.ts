describe('Division assignments', () => {
    it('lets an admin clear a division and shows No division after reload', () => {
        cy.stubFeatureFlags()
        cy.interceptGraphQL()

        cy.logInAsCMSUser({ cmsUser: 'IZUMI' })
        cy.get('@fetchCurrentUserQuery')
            .its('response.body.data.fetchCurrentUser.id')
            .then((cmsUserID: string) => {
                const rowTestId = `row-${cmsUserID}`
                const selectDivision = (name: string) => {
                    cy.findByTestId(rowTestId).within(() => {
                        cy.findByRole('combobox', { name: 'Division' }).click()
                        cy.findByRole('option', { name }).click()
                    })
                }

                cy.logOut()
                cy.logInAsAdminUser({ initialURL: '/mc-review-settings' })
                cy.findByRole('link', { name: 'Division assignments' }).click()
                cy.wait('@indexUsersQuery', { timeout: 20_000 })

                selectDivision('DMCO')
                cy.wait('@updateDivisionAssignmentMutation', {
                    timeout: 20_000,
                })
                    .its('response.body.data.updateDivisionAssignment.user')
                    .should('include', {
                        id: cmsUserID,
                        divisionAssignment: 'DMCO',
                    })

                selectDivision('No division')
                cy.wait('@updateDivisionAssignmentMutation', {
                    timeout: 20_000,
                }).then(({ request, response }) => {
                    expect(request.body.variables.input).to.deep.equal({
                        cmsUserID,
                        divisionAssignment: null,
                    })
                    expect(response?.body.errors).to.be.undefined
                    expect(
                        response?.body.data.updateDivisionAssignment.user
                    ).to.include({ id: cmsUserID, divisionAssignment: null })
                })

                cy.reload()
                cy.wait('@indexUsersQuery', { timeout: 20_000 })
                cy.findByTestId(rowTestId).within(() => {
                    cy.findByText('No division').should('be.visible')
                })
            })
    })
})
