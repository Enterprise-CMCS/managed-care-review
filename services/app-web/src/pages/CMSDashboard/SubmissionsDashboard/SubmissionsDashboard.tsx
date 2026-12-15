import React from 'react'
import { useLDClient } from 'launchdarkly-react-client-sdk'
import { featureFlags } from '@mc-review/common-code'
import { SubmissionTypeRecord } from '@mc-review/submissions'
import { useAuth } from '../../../contexts/AuthContext'
import { useQuery } from '@apollo/client/react'
import { IndexContractsStrippedDocument } from '../../../gen/gqlClient'
import { mostRecentDate } from '@mc-review/dates'
import styles from '../../StateDashboard/StateDashboard.module.scss'
import localStyles from './SubmissionsDashboard.module.scss'
import { recordJSException } from '@mc-review/otel'
import { usePageLoadSpan } from '../../../hooks'
import {
    Loading,
    ContractTable,
    ContractInDashboardType,
} from '../../../components'
import { ErrorFailedRequestPage } from '../../Errors/ErrorFailedRequestPage'
import { GenericErrorPage } from '../../Errors/GenericErrorPage'

const SubmissionsDashboard = (): React.ReactElement => {
    const { loggedInUser } = useAuth()
    const ldClient = useLDClient()
    const useStoredContractActionDates = ldClient?.variation(
        featureFlags.USE_STORED_CONTRACT_ACTION_DATES.flag,
        featureFlags.USE_STORED_CONTRACT_ACTION_DATES.defaultValue
    )
    const { data, loading, error } = useQuery(IndexContractsStrippedDocument, {
        fetchPolicy: 'cache-and-network',
        pollInterval: 120000,
    })

    // Measure dashboard load time (mount -> data ready) for the Submissions tab.
    usePageLoadSpan({
        // Explicit id: DASHBOARD_SUBMISSIONS is also the StateDashboard route, so
        // the route alone can't identify this as the CMS submissions dashboard.
        pageName: 'cms-dashboard-submissions',
        ready: !!data,
        error,
        attributes: {
            'dashboard.tab': 'submissions',
            'dashboard.row_count':
                data?.indexContractsStripped.edges.length ?? 0,
        },
    })

    // Memoized so the table rows keep their identity when the dashboard renders again with the same data.
    const submissionRows = React.useMemo(() => {
        const rows: ContractInDashboardType[] = []
        const edges = data?.indexContractsStripped.edges ?? []
        edges
            .map((edge) => edge.node)
            .forEach((sub) => {
                // Errors - data handling
                if (sub.consolidatedStatus === 'DRAFT') {
                    recordJSException(
                        `indexContractsQuery: should not return draft submissions for CMS user. ID: ${sub.id}`
                    )
                    return
                }
                const currentRevision = sub.latestSubmittedRevision

                if (!currentRevision) {
                    recordJSException(
                        `Unexpected error: Contract with ID ${sub.id} did not contain a latestSubmittedRevision`
                    )
                    return
                }
                const currentFormData = currentRevision.formData

                if (
                    currentRevision?.submitInfo?.updatedAt === undefined &&
                    currentRevision?.unlockInfo?.updatedAt === undefined
                ) {
                    recordJSException(
                        `indexContractsQuery: Error finding submit and unlock dates for submissions in CMSDashboard. ID: ${sub.id}`
                    )
                }

                // Set package display data
                let displayRateFormData = currentFormData
                const subReviewActions =
                    sub.reviewStatusActions && sub.reviewStatusActions[0]

                let lastUpdated = mostRecentDate([
                    currentRevision?.submitInfo?.updatedAt,
                    currentRevision?.unlockInfo?.updatedAt,
                    subReviewActions?.updatedAt,
                ])

                if (sub.status === 'UNLOCKED') {
                    // Errors - data handling

                    const draftRevision = sub.draftRevision!

                    if (
                        draftRevision?.submitInfo?.updatedAt === undefined &&
                        draftRevision?.unlockInfo?.updatedAt === undefined
                    ) {
                        recordJSException(
                            `indexContractsQuery: Error finding submit and unlock dates of an unlocked submission. ID: ${sub.id}`
                        )
                    }

                    //last updated date, including the date submission was unlocked
                    lastUpdated = mostRecentDate([
                        currentRevision?.submitInfo?.updatedAt,
                        currentRevision?.unlockInfo?.updatedAt,
                        draftRevision?.submitInfo?.updatedAt,
                        draftRevision?.unlockInfo?.updatedAt,
                        subReviewActions?.updatedAt,
                    ])
                }

                if (!lastUpdated) {
                    recordJSException(
                        `CMSDashboard: Cannot find valid last updated date from submit and unlock info. Falling back to current revision's last edit timestamp. ID: ${sub.id}`
                    )
                    lastUpdated = new Date(currentRevision.updatedAt)
                }
                const programs = sub.state.programs

                rows.push({
                    id: sub.id,
                    name: currentRevision.contractName,
                    programs: programs.filter((program) =>
                        displayRateFormData.programIDs.includes(program.id)
                    ),
                    submittedAt: sub.initiallySubmittedAt ?? undefined,
                    status: sub.consolidatedStatus,
                    updatedAt: useStoredContractActionDates
                        ? new Date(sub.lastUpdatedForDisplay)
                        : lastUpdated,
                    submissionType:
                        SubmissionTypeRecord[
                            displayRateFormData.submissionType
                        ],
                    stateName: sub.state.name,
                    contractSubmissionType: sub.contractSubmissionType,
                })
            })
        return rows
    }, [data, useStoredContractActionDates])

    if (!data && loading) {
        return <Loading />
    } else if (!data && error) {
        return (
            <ErrorFailedRequestPage
                error={error}
                testID="submissions-dashboard"
            />
        )
    } else if (!data || !loggedInUser) {
        return <GenericErrorPage />
    }

    return (
        <section className={styles.panel}>
            <div
                className={`${styles.panelHeader} ${localStyles.submissionsHeading}`}
            >
                <h2
                    className="margin-top-0 margin-bottom-0"
                    data-testid="cms-submissions-heading"
                >
                    Submissions
                </h2>
            </div>
            <ContractTable
                tableData={submissionRows}
                user={loggedInUser}
                showFilters
            />
        </section>
    )
}

export { SubmissionsDashboard }
