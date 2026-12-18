import type { Division } from '../gen/gqlClient'
import { userLoginData, type CMSUserLoginNames } from './loginCommands'

export type AssignDivisionToCMSUserOptions = {
    division: Division | 'No division'
} & ({ cmsUser: CMSUserLoginNames } | { cmsUserID: string })

Cypress.Commands.add('assignDivisionToCMSUser', (options) => {
    // Use the user ID, since user accounts can share an email address.
    const findUserRow = () =>
        'cmsUserID' in options
            ? cy.findByTestId(`row-${options.cmsUserID}`)
            : cy.findByText(userLoginData[options.cmsUser].email).closest('tr')

    findUserRow().within(() => {
        cy.findByRole('combobox', { name: 'Division' }).click()
        // The selected label can also appear in the open menu.
        cy.findByRole('option', { name: options.division }).click()
    })

    // Query the row again after saving so the assertion sees the updated table.
    cy.wait('@updateDivisionAssignmentMutation', { timeout: 20_000 })
    findUserRow().findByText(options.division).should('be.visible')
})
