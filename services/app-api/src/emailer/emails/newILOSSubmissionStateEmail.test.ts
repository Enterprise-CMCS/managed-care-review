import type { ContractType } from '../../domain-models'
import {
    mockContract,
    mockMNState,
    testEmailConfig,
} from '../../testHelpers/emailerHelpers'
import { newILOSSubmissionStateEmail } from './newILOSSubmissionStateEmail'

it('sends the email for a new ILOS submission without a linked rate to the state', async () => {
    const sub: ContractType = mockContract({ contractSubmissionType: 'ILOS' })
    const formData = sub.packageSubmissions[0].contractRevision.formData
    formData.ilosRateDateStart = new Date('2026-01-30')
    formData.ilosRateDateEnd = new Date('2027-01-29')
    sub.packageSubmissions[0].rateRevisions = []
    const emailConfig = testEmailConfig()
    const submitterEmails = ['submitter1@example.com', 'submitter2@example.com']
    const stateContactEmails = formData.stateContacts.map(
        (contact) => contact.email
    )

    const result = await newILOSSubmissionStateEmail(
        sub,
        submitterEmails,
        emailConfig,
        mockMNState().programs
    )

    if (result instanceof Error) {
        throw new Error(
            `Unexpected error: email template returned an error. ${result.message}`
        )
    }

    expect(result.subject).toBe(
        `[${emailConfig.stage}] MCR-ILOS-MN-0004 was sent to CMS`
    )
    expect(result.toAddresses).toEqual([
        ...stateContactEmails,
        ...submitterEmails,
        ...emailConfig.devReviewTeamEmails,
    ])
    expect(result.bodyHTML).toMatchSnapshot()
})
