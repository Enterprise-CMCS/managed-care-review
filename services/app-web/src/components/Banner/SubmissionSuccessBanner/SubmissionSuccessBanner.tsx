import { ContractSubmissionType } from '../../../gen/gqlClient'
import React from 'react'
import styles from './SubmissionSuccessBanner.module.scss'
import { NavLinkWithLogging } from '../../TealiumLogging'
import { getSubmissionPath } from '../../../routeHelpers'
import { AccessibleAlertBanner } from '../AccessibleAlertBanner/AccessibleAlertBanner'

export function SubmissionSuccessBanner({
    submissionName,
    submissionId,
    contractType,
    showSummaryLink = true,
}: {
    submissionName: string
    submissionId?: string
    contractType?: ContractSubmissionType
    // Off when the banner is already on the submission summary page
    showSummaryLink?: boolean
}): React.ReactElement {
    const heading = submissionName + ' was sent to CMS'

    const getAlertMessage = () => {
        if (contractType === 'EQRO') {
            return 'You can view your review decision on the submission summary.'
        }
        if (contractType === 'HEALTH_PLAN') {
            return 'To make edits, ask your DMCO lead analyst to unlock your submission.'
        }
        if (contractType === 'ILOS') {
            return 'CMS received your ILOS actuarial report. There are no additional actions needed at this time.'
        }
        // No message or "View submission summary" link for other types.
        return null
    }

    const alertMessage = getAlertMessage()

    return (
        <div className={styles.alertContainer}>
            <AccessibleAlertBanner
                type="success"
                headingLevel="h4"
                heading={heading}
                validation={true}
            >
                {alertMessage && contractType && (
                    <>
                        <p className={styles.alertText}>{alertMessage}</p>
                        {showSummaryLink && (
                            <NavLinkWithLogging
                                to={getSubmissionPath(
                                    'SUBMISSIONS_SUMMARY',
                                    contractType,
                                    submissionId
                                )}
                            >
                                View submission summary
                            </NavLinkWithLogging>
                        )}
                    </>
                )}
            </AccessibleAlertBanner>
        </div>
    )
}
