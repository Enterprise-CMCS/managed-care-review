import { featureFlags } from '@mc-review/common-code'

Cypress.Commands.add('startNewContractOnlySubmissionWithBaseContract', () => {
    // Must be on '/submissions/new'
    cy.findByTestId('state-dashboard-page').should('exist')
    cy.findByRole('link', { name: 'Start new submission' }).click()
    cy.findByRole('heading', { level: 1, name: /New submission/ })

    cy.fillOutContractActionOnlyWithBaseContract()

    cy.navigateContractForm('CONTINUE_FROM_START_NEW')
    cy.findByRole('heading', { level: 2, name: /Contract details/ })
})

Cypress.Commands.add('startNewILOSSubmission', () => {
    cy.findByTestId('state-dashboard-page').should('exist')
    cy.findByRole('link', { name: 'Start new submission' }).click()
    cy.findByTestId('new-submission-form').should('exist')
    cy.findByText(/In Lieu of Service Actuarial Report \(ILOS\)/).click()
    cy.findByRole('button', { name: 'Start' }).click()

    cy.findByTestId('ILOSActuarialReport').should('exist')
    cy.findByRole('combobox', {
        name: 'Programs this report covers (required)',
    }).click({ force: true })
    cy.findByText('PMAP').click()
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
    cy.findByTestId('file-input-input').attachFile(
        'documents/trussel-guide.pdf'
    )
    cy.waitForDocumentsToLoad()
    cy.verifyDocumentsHaveNoErrors()
    cy.navigateContractForm('CONTINUE_FROM_START_NEW')
    cy.findByTestId('associatedRateCertifications').should('exist')
})

Cypress.Commands.add('startNewEQROSubmission', () => {
    cy.findByTestId('state-dashboard-page').should('exist')
    cy.findByRole('link', { name: 'Start new submission' }).click()

    // Select EQRO submission
    cy.findByTestId('new-submission-form').should('exist')
    cy.findByText(/External Quality Review Organization/).click()
    cy.findByRole('button', { name: 'Start' }).click()

    cy.findByRole('heading', { level: 2, name: /Submission details/ })

    cy.fillOutEQROSubmissionDetails()

    cy.navigateContractForm('CONTINUE_FROM_START_NEW')

    cy.findByRole('heading', { level: 2, name: /Contract details/ })
})

Cypress.Commands.add('startNewContractOnlySubmissionWithBaseContractV2', () => {
    // Must be on '/submissions/new'
    cy.findByTestId('state-dashboard-page').should('exist')
    cy.findByRole('link', { name: 'Start new submission' }).click()
    cy.findByRole('heading', { level: 1, name: /New submission/ })

    cy.fillOutContractActionOnlyWithBaseContract()

    cy.navigateContractForm('CONTINUE_FROM_START_NEW')
    cy.findByRole('heading', { level: 2, name: /Contract details/ })
})

Cypress.Commands.add('startNewContractOnlySubmissionWithAmendment', () => {
    // Must be on '/submissions/new'
    cy.findByTestId('state-dashboard-page').should('exist')
    cy.findByRole('link', {
        name: 'Start new submission',
        timeout: 5000,
    }).click()
    cy.findByRole('heading', { level: 1, name: /New submission/ })

    cy.fillOutContractActionOnlyWithAmendment()

    cy.navigateContractForm('CONTINUE_FROM_START_NEW')
    cy.findByRole('heading', { level: 2, name: /Contract details/ })
})

Cypress.Commands.add('startNewContractAndRatesSubmission', () => {
    // Must be on '/submissions/new'
    cy.findByTestId('state-dashboard-page').should('exist')
    cy.findByRole('link', {
        name: 'Start new submission',
        timeout: 5000,
    }).click()
    cy.findByRole('heading', { level: 1, name: /New submission/ })

    cy.fillOutContractActionAndRateCertification()

    cy.navigateContractRatesForm('CONTINUE_FROM_START_NEW')
    cy.findByRole('heading', { level: 2, name: /Contract details/ })
})

Cypress.Commands.add('fillOutContractActionOnlyWithBaseContract', () => {
    // Must be on '/submissions/new'
    cy.get('label[for="medicaid"]').click()

    cy.findByRole('combobox', {
        name: 'Programs this contract action covers (required)',
        timeout: 2_000,
    }).click({
        force: true,
    })
    cy.findByText('PMAP').click()
    cy.findByText('Contract action only').click()
    cy.findByText('Base contract').click()

    //rate-cert-assurance
    cy.get('label[for="riskBasedContractNo"]').click()

    cy.findByRole('textbox', { name: 'Submission description' })
        .clear()
        .type('description of contract only submission')
})

Cypress.Commands.add('fillOutEQROSubmissionDetails', () => {
    cy.get('label[for="medicaid"]').click()
    cy.findByRole('combobox', {
        name: 'Programs reviewed by this EQRO (required)',
        timeout: 2_000,
    }).click({
        force: true,
    })
    cy.findByText('PMAP').click()
    cy.findByLabelText('Managed Care Organization (MCO)').check({ force: true })
    cy.findByText('Base contract').click()

    cy.findByRole('textbox', { name: 'Submission description' })
        .clear()
        .type('description of EQRO submission')
})

Cypress.Commands.add('fillOutContractActionOnlyWithAmendment', () => {
    // Must be on '/submissions/new'
    cy.get('label[for="medicaid"]').click()
    cy.findByRole('combobox', {
        name: 'Programs this contract action covers (required)',
        timeout: 2_000,
    }).click({
        force: true,
    })
    cy.findByText('PMAP').click()
    cy.findByText('Contract action only').click()

    cy.findByText('Contract action only').click()

    //rate-cert-assurance
    cy.get('label[for="riskBasedContractNo"]').click()

    cy.findByText('Amendment to base contract').click()
    cy.findByRole('textbox', { name: 'Submission description' })
        .clear()
        .type('description of contract only submission with amendment')
})

Cypress.Commands.add('fillOutContractActionAndRateCertification', () => {
    // Must be on '/submissions/new'
    cy.get('label[for="medicaid"]').click()
    cy.findByRole('combobox', {
        name: 'Programs this contract action covers (required)',
        timeout: 2_000,
    }).click({
        force: true,
    })
    cy.findByText('PMAP').click()
    cy.findByText('Contract action and rate certification').click()

    //rate-cert-assurance
    cy.get('label[for="riskBasedContractNo"]').click()

    cy.findByText('Base contract').click()
    cy.findByRole('textbox', { name: 'Submission description' })
        .clear()
        .type('description of contract and rates submission')
})
Cypress.Commands.add('fillOutBaseContractDetails', () => {
    // Must be on '/submissions/:id/edit/contract-details'
    cy.findByText('Fully executed').click()
    cy.findAllByLabelText('Start date', { timeout: 2000 })
        .parents()
        .findByTestId('date-picker-external-input')
        .type('04/01/2024')
        .blur()
    cy.findAllByLabelText('End date')
        .parents()
        .findByTestId('date-picker-external-input')
        .type('03/31/2025')
        .blur()
    cy.findByLabelText('Managed Care Organization (MCO)').check({ force: true })
    cy.findByLabelText('1932(a) State Plan Authority').check({ force: true })
    cy.findAllByText(
        'Is this contract associated with a Dual-Eligible Special Needs Plan (D-SNP) that covers Medicaid benefits?'
    )
        .first()
        .parent()
        .within(() => {
            cy.findByText('Yes').click()
        })
    cy.findAllByTestId('file-input-input').should('have.length', 2)
    cy.findAllByTestId('file-input-input').each((fileInput) =>
        cy.wrap(fileInput).attachFile('documents/trussel-guide.pdf')
    )

    cy.findByText(
        'In Lieu-of Services and Settings (ILOSs) in accordance with 42 CFR § 438.3(e)(2)'
    )
        .parent()
        .within(() => {
            cy.findByText('No').click()
        })
    cy.findByText(/Risk-sharing strategy/)
        .parent()
        .within(() => {
            cy.findByText('Yes').click()
        })
    cy.findByText(
        'Incentive arrangements in accordance with 42 CFR § 438.6(b)(2)'
    )
        .parent()
        .within(() => {
            cy.findByText('Yes').click()
        })
    cy.findByText(
        'Withhold arrangements in accordance with 42 CFR § 438.6(b)(3)'
    )
        .parent()
        .within(() => {
            cy.findByText('No').click()
        })
    cy.findByText(
        'State directed payments in accordance with 42 CFR § 438.6(c)'
    )
        .parent()
        .within(() => {
            cy.findByText('No').click()
        })
    cy.findByText('Pass-through payments in accordance with 42 CFR § 438.6(d)')
        .parent()
        .within(() => {
            cy.findByText('No').click()
        })
    cy.findByText(
        'Payments to MCOs and PIHPs for enrollees that are a patient in an institution for mental disease in accordance with 42 CFR § 438.6(e)'
    )
        .parent()
        .within(() => {
            cy.findByText('Yes').click()
        })
    cy.findByText(/Non-risk payment arrangements/)
        .parent()
        .within(() => {
            cy.findByText('Yes').click()
        })

    cy.verifyDocumentsHaveNoErrors()
    cy.waitForDocumentsToLoad()
    cy.findAllByTestId('errorMessage').should('have.length', 0)
})

Cypress.Commands.add('fillOutEQROContractDetails', () => {
    cy.findByRole('radiogroup', { name: 'Contract status' }).within(() => {
        cy.findByRole('radio', { name: 'Fully executed' }).check({
            force: true,
        })
    })

    cy.findAllByLabelText('Start date', { timeout: 2000 })
        .parents()
        .findByTestId('date-picker-external-input')
        .type('04/01/2024')
        .blur()
    cy.findAllByLabelText('End date')
        .parents()
        .findByTestId('date-picker-external-input')
        .type('03/31/2025')
        .blur()

    cy.findAllByText(/Is this contract with a new EQRO contractor?/)
        .first()
        .parent()
        .within(() => {
            cy.findByText('Yes').click()
        })

    cy.findAllByText(
        'New optional activities to be performed on an MCO in accordance with 42 CFR § 438.358(c)'
    )
        .first()
        .parent()
        .within(() => {
            cy.findByText('Yes').click()
        })

    cy.findAllByText(
        'EQR-related activities for a new MCO managed care program'
    )
        .first()
        .parent()
        .within(() => {
            cy.findByText('Yes').click()
        })

    cy.findAllByTestId('file-input-input').should('have.length', 2)
    cy.findAllByTestId('file-input-input').each((fileInput) =>
        cy.wrap(fileInput).attachFile('documents/trussel-guide.pdf')
    )
    cy.verifyDocumentsHaveNoErrors()
    cy.waitForDocumentsToLoad()
    cy.findAllByTestId('errorMessage').should('have.length', 0)
})

Cypress.Commands.add('fillOutAmendmentToBaseContractDetails', () => {
    // Must be on '/submissions/:id/edit/contract-details'
    cy.findByText('Unexecuted by some or all parties').click()

    cy.findAllByLabelText('Start date', { timeout: 2000 })
        .parents()
        .findByTestId('date-picker-external-input')
        .type('04/01/2024')
    cy.findAllByLabelText('End date')
        .parents()
        .findByTestId('date-picker-external-input')
        .type('03/31/2025')
        .blur()
    cy.findByLabelText('Managed Care Organization (MCO)').check({ force: true })
    cy.findByLabelText('1932(a) State Plan Authority').check({ force: true })
    cy.findAllByText(
        'Is this contract associated with a Dual-Eligible Special Needs Plan (D-SNP) that covers Medicaid benefits?'
    )
        .first()
        .parent()
        .within(() => {
            cy.findByText('Yes').click()
        })
    // fill out the yes/nos
    cy.findByText(
        'In Lieu-of Services and Settings (ILOSs) in accordance with 42 CFR § 438.3(e)(2)'
    )
        .parent()
        .within(() => {
            cy.findByText('No').click()
        })

    cy.findByText('Benefits provided by the managed care plans')
        .parent()
        .within(() => {
            cy.findByText('Yes').click()
        })

    cy.findByText('Geographic areas served by the managed care plans')
        .parent()
        .within(() => {
            cy.findByText('Yes').click()
        })
    cy.findByText(
        'Medicaid beneficiaries served by the managed care plans (e.g. eligibility or enrollment criteria)'
    )
        .parent()
        .within(() => {
            cy.findByText('Yes').click()
        })
    cy.findByText(/Risk-sharing strategy/)
        .parent()
        .within(() => {
            cy.findByText('Yes').click()
        })
    cy.findByText(
        'Incentive arrangements in accordance with 42 CFR § 438.6(b)(2)'
    )
        .parent()
        .within(() => {
            cy.findByText('Yes').click()
        })
    cy.findByText(
        'Withhold arrangements in accordance with 42 CFR § 438.6(b)(3)'
    )
        .parent()
        .within(() => {
            cy.findByText('No').click()
        })
    cy.findByText(
        'State directed payments in accordance with 42 CFR § 438.6(c)'
    )
        .parent()
        .within(() => {
            cy.findByText('No').click()
        })
    cy.findByText('Pass-through payments in accordance with 42 CFR § 438.6(d)')
        .parent()
        .within(() => {
            cy.findByText('No').click()
        })
    cy.findByText(
        'Payments to MCOs and PIHPs for enrollees that are a patient in an institution for mental disease in accordance with 42 CFR § 438.6(e)'
    )
        .parent()
        .within(() => {
            cy.findByText('Yes').click()
        })
    cy.findByText(
        'Medical loss ratio standards in accordance with 42 CFR § 438.8'
    )
        .parent()
        .within(() => {
            cy.findByText('Yes').click()
        })
    cy.findByText(
        'Other financial, payment, incentive or related contractual provisions'
    )
        .parent()
        .within(() => {
            cy.findByText('Yes').click()
        })
    cy.findByText('Enrollment/disenrollment process')
        .parent()
        .within(() => {
            cy.findByText('Yes').click()
        })
    cy.findByText('Grievance and appeal system')
        .parent()
        .within(() => {
            cy.findByText('No').click()
        })
    cy.findByText('Network adequacy standards')
        .parent()
        .within(() => {
            cy.findByText('Yes').click()
        })
    cy.findByText('Length of the contract period')
        .parent()
        .within(() => {
            cy.findByText('No').click()
        })
    cy.findByText(/Non-risk payment arrangements/)
        .parent()
        .within(() => {
            cy.findByText('Yes').click()
        })

    cy.findAllByTestId('file-input-input').each((fileInput) =>
        cy.wrap(fileInput).attachFile('documents/trussel-guide.pdf')
    )

    cy.verifyDocumentsHaveNoErrors()
    cy.waitForDocumentsToLoad()
    cy.findAllByTestId('errorMessage').should('have.length', 0)
})

const contactModelUpdateFlag = featureFlags.CONTACT_MODEL_UPDATE.flag

const fillOutActuaryName = () =>
    cy.getFeatureFlagStore([contactModelUpdateFlag]).then((store) => {
        if (store[contactModelUpdateFlag]) {
            cy.findAllByLabelText('First name')
                .eq(0)
                .click()
                .clear()
                .type('Actuary')
            cy.findAllByLabelText('Last name')
                .eq(0)
                .clear()
                .type('Contact Person')
            cy.findAllByLabelText('Suffix').eq(0).clear().type('Jr.')
        } else {
            cy.findAllByLabelText('Name')
                .eq(0)
                .click()
                .clear()
                .type('Actuary Contact Person')
        }
    })

Cypress.Commands.add('fillOutNewRateCertification', () => {
    // Must be on '/submissions/:id/edit/rate-details'
    // Must be a contract and rates submission
    cy.findByRole('radiogroup', {
        name: /Was this rate certification included with another submission?/,
    })
        .should('exist')
        .within(() => {
            cy.findByText(
                'No, this rate certification was not included with any other submissions'
            ).click()
        })
    cy.findByText('New rate certification').should('exist')
    cy.findByText('New rate certification').click()
    cy.findByText(
        'Certification of capitation rates specific to each rate cell'
    ).click()

    cy.findAllByLabelText('Start date', { timeout: 2000 })
        .parents()
        .findByTestId('date-picker-external-input')
        .type('02/29/2024')
    cy.findAllByLabelText('End date')
        .parents()
        .findByTestId('date-picker-external-input')
        .type('02/28/2025')
        .blur()
    cy.findByLabelText('Date certified').type('03/01/2024')

    cy.findByRole('combobox', { name: 'programs (required)' }).click({
        force: true,
    })
    cy.findByText('PMAP').click()
    cy.findAllByLabelText('Medicaid-only').eq(0).check({ force: true })

    //Fill out certifying actuary
    fillOutActuaryName()
    cy.findAllByLabelText('Title/Role').eq(0).type('Actuary Contact Title')
    cy.findAllByLabelText('Email').eq(0).type('actuarycontact@example.com')
    cy.findAllByLabelText('Mercer').eq(0).check({ force: true })

    //Actuary communication preference
    cy.findByRole('radiogroup', {
        name: /Actuaries' communication preference/,
    })
        .should('exist')
        .within(() => {
            cy.findByText(
                "OACT can communicate directly with the state's actuaries but should copy the state on all written communication and all appointments for verbal discussions."
            ).click()
        })

    // Upload a rate certification and rate supporting document
    cy.findAllByTestId('file-input-input').each((fileInput) =>
        cy.wrap(fileInput).attachFile('documents/trussel-guide.pdf')
    )

    cy.verifyDocumentsHaveNoErrors()
    cy.waitForDocumentsToLoad()
    cy.findAllByTestId('errorMessage').should('have.length', 0)
})

Cypress.Commands.add('fillOutLinkedRate', () => {
    // Must be on '/submissions/:id/edit/rate-details'
    // Must be a contract and rates submission
    cy.findByRole('radiogroup', {
        name: /Was this rate certification included with another submission?/,
    })
        .should('exist')
        .within(() => {
            cy.findByText(
                'Yes, this rate certification is part of another submission'
            ).click()
        })

    cy.findByRole('combobox', { name: 'linked rate (required)' }).click({
        force: true,
    })
    cy.findAllByRole('option').first().click()
    cy.findByText(/Submission date/).should('be.visible')
})

Cypress.Commands.add('fillOutAmendmentToPriorRateCertification', (id = 0) => {
    // Must be on '/submissions/:id/edit/rate-details'
    // Must be a contract and rates submission
    cy.findByRole('radiogroup', {
        name: /Was this rate certification included with another submission?/,
    })
        .should('exist')
        .within(() => {
            cy.findByText(
                'No, this rate certification was not included with any other submissions'
            ).click()
        })

    cy.findByText('Amendment to prior rate certification').click()
    cy.findByText(
        'Certification of capitation rates specific to each rate cell'
    ).click()

    /*
    There are currently multiple date range pickers on the page with the same label names (start date, end date) and different headings
    Preferred approach would be targeting by via findBy* or a custom data-cyid attribute
    However, surfacing custom attributes on the nested inputs in third party component DateRangePicker not possible in current react-uswds version
    For now using targeting by html id (anti-pattern)
*/
    cy.get(`[id="rateForms.${id}.rateDateStart"]`, { timeout: 2000 })
        .clear()
        .type('02/01/2023')
    cy.get(`[id="rateForms.${id}.rateDateEnd"]`).clear().type('03/01/2025')
    cy.get(`[id="rateForms.${id}.effectiveDateStart"]`)
        .clear()
        .type('03/01/2024')
    cy.get(`[id="rateForms.${id}.effectiveDateEnd"]`).clear().type('03/01/2025')
    cy.get(`[id="rateForms.${id}.medicaidOnly"]`).check({ force: true })

    cy.findByRole('combobox', { name: 'programs (required)' }).click({
        force: true,
    })
    cy.findByText('PMAP').click()

    cy.findByLabelText('Date certified for rate amendment')
        .clear()
        .type('03/01/2024')

    //Fill out certifying actuary
    fillOutActuaryName()
    cy.findAllByLabelText('Title/Role')
        .eq(0)
        .clear()
        .type('Actuary Contact Title')
    cy.findAllByLabelText('Email')
        .eq(0)
        .clear()
        .type('actuarycontact@example.com')
    cy.findAllByLabelText('Mercer').eq(0).check({ force: true })

    //Actuary communication preference
    cy.findByRole('radiogroup', {
        name: /Actuaries' communication preference/,
    })
        .should('exist')
        .within(() => {
            cy.findByText(
                "OACT can communicate directly with the state's actuaries but should copy the state on all written communication and all appointments for verbal discussions."
            ).click()
        })

    // Upload a rate certification and rate supporting document
    cy.findAllByTestId('file-input-input').each((fileInput) =>
        cy.wrap(fileInput).attachFile('documents/how-to-open-source.pdf')
    )

    cy.verifyDocumentsHaveNoErrors()
    cy.waitForDocumentsToLoad()
    cy.findAllByTestId('errorMessage').should('have.length', 0)
})

Cypress.Commands.add('fillOutAttestations', () => {
    // Must be on '/submissions/:id/edit/attestations' and we can use this in the future as the attestations page expands
    cy.findByLabelText(/By checking this box, the state assures/).check({
        force: true,
    })
    cy.findAllByTestId('errorMessage').should('have.length', 0)
})

Cypress.Commands.add('fillOutStateContact', () => {
    // Must be on '/submissions/:id/contacts'
    cy.getFeatureFlagStore([contactModelUpdateFlag]).then((store) => {
        if (store[contactModelUpdateFlag]) {
            cy.findAllByLabelText('First name')
                .eq(0)
                .click()
                .clear()
                .type('State')
            cy.findAllByLabelText('First name')
                .eq(0)
                .should('have.value', 'State')
            cy.findAllByLabelText('Last name')
                .eq(0)
                .clear()
                .type('Contact Person')
            cy.findAllByLabelText('Suffix').eq(0).clear().type('Jr.')
        } else {
            cy.findAllByLabelText('Name')
                .eq(0)
                .click()
                .clear()
                .type('State Contact Person')
            cy.findAllByLabelText('Name')
                .eq(0)
                .should('have.value', 'State Contact Person') // this assertion is here to catch flakes early due to state contact person value not persisting
        }
        cy.findAllByLabelText('Title/Role')
            .eq(0)
            .clear()
            .type('State Contact Title')
        cy.findAllByLabelText('Email')
            .eq(0)
            .clear()
            .type('mc-review-qa@truss.works')
        cy.findAllByTestId('errorMessage').should('have.length', 0)
    })
})

Cypress.Commands.add('fillOutAdditionalActuaryContact', () => {
    // Must be on '/submissions/:id/edit/rate-details'
    // Must be a contract and rates submission
    cy.findAllByRole('button', { name: 'Add a certifying actuary' })
        .should('exist')
        .eq(0)
        .click()
    cy.findByTestId('addtnl-actuary-contact').should('exist')
    cy.getFeatureFlagStore([contactModelUpdateFlag]).then((store) => {
        if (store[contactModelUpdateFlag]) {
            cy.findByTestId('addtlActuaryContacts.givenName')
                .click()
                .clear()
                .type('Actuary')
            cy.findByTestId('addtlActuaryContacts.familyName')
                .clear()
                .type('Contact Person')
            cy.findByTestId('addtlActuaryContacts.suffix').clear().type('Jr.')
        } else {
            cy.findByTestId('addtlActuaryContacts.name')
                .click()
                .clear()
                .type('Actuary Contact Person')
        }
        cy.findByTestId('addtlActuaryContacts.titleRole')
            .clear()
            .type('Actuary Contact Title')
        cy.findByTestId('addtlActuaryContacts.email')
            .clear()
            .type('actuarycontact@example.com')
    })

    // Actuarial firm
    cy.findByTestId('addtlActuaryContacts.mercer').check({ force: true })

    cy.findAllByTestId('errorMessage').should('have.length', 0)
})

Cypress.Commands.add('fillOutSupportingDocuments', () => {
    // Must be on '/submissions/:id/edit/documents'
    cy.findByTestId('file-input-input').attachFile(
        'documents/trussel-guide.pdf'
    )

    cy.findByTestId('file-input-input').attachFile('documents/testing.csv')

    cy.verifyDocumentsHaveNoErrors()

    // twice because there could be validation errors with checkbox
    cy.verifyDocumentsHaveNoErrors()

    cy.waitForDocumentsToLoad()
    cy.findAllByTestId('errorMessage').should('have.length', 0)
})

// for file upload with the table view and checkboxes- tableView can be assigned to a number that represents how many items in the list should be preses
Cypress.Commands.add('waitForDocumentsToLoad', () => {
    // React 19 + current FileUpload/Formik updates can replace preview nodes while
    // uploads transition from PENDING -> SCANNING -> UPLOAD_COMPLETE.
    // Use the current query root so this works both inside and outside `within()`.
    // Assert via a callback so Cypress retries the whole check without requiring
    // a transient loading element to exist first.
    cy.root({ timeout: 200_000 }).should(($root) => {
        expect(
            $root.find('[data-testid="file-input-preview-image"].is-loading')
                .length
        ).to.eq(0)
    })
})

Cypress.Commands.add('verifyDocumentsHaveNoErrors', () => {
    cy.findByText(/Upload failed/).should('not.exist')
    cy.findByText(
        'You already added a file with this name and extension. Remove one.'
    ).should('not.exist')
    cy.findByText('Failed security scan, please remove').should('not.exist')
    cy.findByText('Remove files with errors').should('not.exist')
})

Cypress.Commands.add(
    'submitStateSubmissionForm',
    (
        { success, resubmission, summary } = {
            success: true,
            resubmission: false,
            summary: ''
        }
    ) => {
        cy.findByRole('heading', { level: 2, name: /Review and submit/ })
        cy.findByRole('button', {
            name: 'Submit',
        }).safeClick()

        cy.findAllByTestId('modalWindow')
            .eq(1)
            .should('exist')
            .within(() => {
                if (resubmission) {
                    cy.get('#unlockSubmitModalInput').type(
                        summary || 'Resubmission summary'
                    )
                    cy.findByTestId(/_contract-modal-submit/).click()
                } else {
                    cy.findByTestId(/_contract-modal-submit/).click()
                }
            })

        cy.wait('@submitContractMutation', { timeout: 50_000 })

        if (success) {
            // recognize either summary page
            cy.findByTestId(/^(ilos-)?submission-summary$/).should('exist')
        }
    }
)
