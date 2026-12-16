import { ContractSubmissionType } from '../../../gen/gqlClient'
import React from 'react'
import styles from './SubmissionSuccessBanner.module.scss'
import { AccessibleAlertBanner } from '../AccessibleAlertBanner/AccessibleAlertBanner'

// Shown on the submission summary page right after an initial submit
export function SubmissionSuccessBanner({
    className,
    submissionName,
    contractType,
}: {
    className?: string
    submissionName: string
    contractType?: ContractSubmissionType
}): React.ReactElement {
    const heading = submissionName + ' was sent to CMS'

    return (
        <AccessibleAlertBanner
            type="success"
            role="status"
            headingLevel="h4"
            heading={heading}
            validation={true}
            data-testid="submissionSuccessBanner"
            className={className}
        >
            {contractType === 'HEALTH_PLAN' && (
                <p className={styles.alertText}>
                    To make edits, ask your DMCO lead analyst to unlock your
                    submission.
                </p>
            )}
            {contractType === 'ILOS' && (
                <p className={styles.alertText}>
                    CMS received your ILOS Actuarial Report. There are no
                    additional actions needed at this time.
                </p>
            )}
        </AccessibleAlertBanner>
    )
}
