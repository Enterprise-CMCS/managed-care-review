import type { ContractType } from '../../domain-models'
import {
    mockContract,
    mockMNState,
    testEmailConfig,
    testStateAnalystsEmails,
} from '../../testHelpers/emailerHelpers'
import { newILOSSubmissionCMSEmail } from './newILOSSubmissionCMSEmail'

it('sends the email for a new ILOS submission with a linked and an external rate to the CMS reviewers', async () => {
    const sub: ContractType = mockContract({ contractSubmissionType: 'ILOS' })
    const formData = sub.packageSubmissions[0].contractRevision.formData
    formData.ilosRateDateStart = new Date('2026-01-30')
    formData.ilosRateDateEnd = new Date('2027-01-29')
    formData.ilosExternalRates = [
        {
            id: 'd4a1c0de-5a3b-4c7e-9f21-0b6a8e3d7c15',
            rateControlName: 'EXT-1',
            rateDateStart: new Date('2026-01-30'),
            rateDateEnd: new Date('2027-01-29'),
            position: 2,
        },
    ]
    const emailConfig = testEmailConfig()

    const result = await newILOSSubmissionCMSEmail(
        sub,
        emailConfig,
        testStateAnalystsEmails,
        mockMNState().programs
    )

    if (result instanceof Error) {
        throw new Error(
            `Unexpected error: email template returned an error. ${result.message}`
        )
    }

    expect(result.subject).toBe(
        `[${emailConfig.stage}] New ILOS Submission: MCR-ILOS-MN-0004`
    )
    expect(result.toAddresses).toEqual([
        ...emailConfig.devReviewTeamEmails,
        ...testStateAnalystsEmails,
        ...emailConfig.dmcpSubmissionEmails,
        ...emailConfig.dmcoEmails,
    ])
    expect(result.bodyHTML).toMatchSnapshot()
})
