import type { ContractType, ProgramType } from '../../domain-models'
import type {
    EmailConfiguration,
    EmailData,
    StateAnalystsEmails,
} from '../emailer'
import { pruneDuplicateEmails } from '../formatters'
import {
    parseEmailDataNewILOSSubmission,
    renderTemplate,
    stripHTMLFromTemplate,
} from '../templateHelpers'

/**
 * CMS email for a new ILOS submission.
 */
export const newILOSSubmissionCMSEmail = async (
    contract: ContractType,
    config: EmailConfiguration,
    stateAnalystsEmails: StateAnalystsEmails,
    statePrograms: ProgramType[]
): Promise<EmailData | Error> => {
    if (contract.contractSubmissionType !== 'ILOS') {
        return new Error(
            'Incorrect contract submission type for ILOS submission email'
        )
    }

    const isTestEnvironment = config.stage !== 'prod'

    const { devReviewTeamEmails, dmcpSubmissionEmails, dmcoEmails } = config

    const reviewerEmails = pruneDuplicateEmails([
        ...devReviewTeamEmails,
        ...stateAnalystsEmails,
        ...dmcpSubmissionEmails,
        ...dmcoEmails,
    ])

    const data = parseEmailDataNewILOSSubmission(
        contract,
        statePrograms,
        config
    )
    if (data instanceof Error) {
        return data
    }

    const result = await renderTemplate<typeof data>(
        'newILOSSubmissionCMSEmail',
        data
    )
    if (result instanceof Error) {
        return result
    } else {
        return {
            toAddresses: reviewerEmails,
            replyToAddresses: [],
            sourceEmail: config.emailSource,
            subject: `${
                isTestEnvironment ? `[${config.stage}] ` : ''
            }New ILOS Submission: ${data.packageName}`,
            bodyText: stripHTMLFromTemplate(result),
            bodyHTML: result,
        }
    }
}
