import type { ContractType, ProgramType } from '../../domain-models'
import type { EmailConfiguration, EmailData } from '../emailer'
import { pruneDuplicateEmails } from '../formatters'
import {
    parseEmailDataNewILOSSubmission,
    renderTemplate,
    stripHTMLFromTemplate,
} from '../templateHelpers'

/**
 * State email for a new ILOS submission.
 */
export const newILOSSubmissionStateEmail = async (
    contract: ContractType,
    submitterEmails: string[],
    config: EmailConfiguration,
    statePrograms: ProgramType[]
): Promise<EmailData | Error> => {
    if (contract.contractSubmissionType !== 'ILOS') {
        return new Error(
            'Incorrect contract submission type for ILOS submission email'
        )
    }

    const stateContactEmails: string[] = []
    const formData = contract.packageSubmissions[0].contractRevision.formData

    formData.stateContacts.forEach((contact) => {
        if (contact.email) stateContactEmails.push(contact.email)
    })

    const toAddresses = pruneDuplicateEmails([
        ...stateContactEmails,
        ...submitterEmails,
        ...config.devReviewTeamEmails,
    ])

    const data = parseEmailDataNewILOSSubmission(
        contract,
        statePrograms,
        config
    )
    if (data instanceof Error) {
        return data
    }

    const template = await renderTemplate<typeof data>(
        'newILOSSubmissionStateEmail',
        data
    )

    if (template instanceof Error) {
        return template
    } else {
        return {
            toAddresses: toAddresses,
            replyToAddresses: [],
            sourceEmail: config.emailSource,
            subject: `${
                config.stage !== 'prod' ? `[${config.stage}] ` : ''
            }${data.packageName} was sent to CMS`,
            bodyText: stripHTMLFromTemplate(template),
            bodyHTML: template,
        }
    }
}
