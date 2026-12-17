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

it('lists external rates by rate control name, with fallback text for a rate without one', async () => {
    const sub: ContractType = mockContract({ contractSubmissionType: 'ILOS' })
    const submission = sub.packageSubmissions[0]
    submission.rateRevisions = []
    const formData = submission.contractRevision.formData
    formData.ilosRateDateStart = new Date('2026-01-30')
    formData.ilosRateDateEnd = new Date('2027-01-29')
    formData.ilosExternalRates = [
        {
            id: 'b7e2f1a0-1c2d-4e5f-8a9b-0c1d2e3f4a5b',
            rateControlName: '   ',
            rateDateStart: new Date('2025-01-01'),
            rateDateEnd: new Date('2025-12-31'),
            position: 1,
        },
        {
            id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
            rateControlName: 'Washington_BHO_20200101-20201231_Certification',
            rateDateStart: new Date('2024-01-01'),
            rateDateEnd: new Date('2024-12-31'),
            position: 0,
        },
    ]

    const result = await newILOSSubmissionCMSEmail(
        sub,
        testEmailConfig(),
        testStateAnalystsEmails,
        mockMNState().programs
    )

    if (result instanceof Error) {
        throw new Error(
            `Unexpected error: email template returned an error. ${result.message}`
        )
    }

    // In the order the state entered them, named by control name and never generated
    expect(result.bodyHTML).toContain(
        '<b>Associated rate(s)</b>: Washington_BHO_20200101-20201231_Certification, Email rate control name not provided<br />'
    )
    expect(result.bodyHTML).not.toContain('-EXTERNAL')
})
