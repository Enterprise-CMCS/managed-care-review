import React from 'react'
import { useAuth } from '../../../contexts/AuthContext'
import { useQuery } from '@apollo/client/react'
import { IndexRatesStrippedDocument } from '../../../gen/gqlClient'
import { mostRecentDate } from '@mc-review/dates'
import styles from '../../StateDashboard/StateDashboard.module.scss'
import { recordJSException } from '@mc-review/otel'
import { usePageLoadSpan } from '../../../hooks'
import { Loading } from '../../../components'

import { RateInDashboardType, RateReviewsTable } from './RateReviewsTable'
import { ErrorFailedRequestPage } from '../../Errors/ErrorFailedRequestPage'
import { RateTypeRecord } from '@mc-review/submissions'
import { GenericErrorPage } from '../../Errors/GenericErrorPage'

const RateReviewsDashboard = (): React.ReactElement => {
    const { loggedInUser } = useAuth()
    const isAdminUser = loggedInUser?.role === 'ADMIN_USER'
    const { data, loading, error } = useQuery(IndexRatesStrippedDocument, {
        variables: {
            input: {
                stateCode: undefined,
                rateIDs: undefined,
            },
        },
        fetchPolicy: 'cache-and-network',
        pollInterval: 300000,
    })

    // Measure dashboard load time (mount -> data ready) for the Rate reviews tab.
    usePageLoadSpan({
        // Explicit id so the trace identifies this CMS dashboard tab regardless
        // of route (see SubmissionsDashboard for why the route isn't sufficient).
        pageName: 'cms-dashboard-rates',
        ready: !!data,
        error,
        attributes: {
            'dashboard.tab': 'rates',
            'dashboard.row_count': data?.indexRatesStripped.edges.length ?? 0,
        },
    })

    // Memoized so the table rows keep their identity when the dashboard renders again with the same data.
    const reviewRows = React.useMemo(() => {
        const rows: RateInDashboardType[] = []
        const edges = data?.indexRatesStripped.edges ?? []
        edges
            .map((edge) => edge.node)
            .forEach((rate) => {
                const currentRevision = rate.latestSubmittedRevision

                // Set rate display data - could be based on either current or previous revision depending on status
                const displayRateFormData = currentRevision.formData
                let lastUpdated = mostRecentDate([
                    currentRevision.submitInfo?.updatedAt,
                    currentRevision.unlockInfo?.updatedAt,
                ])

                if (rate.status === 'UNLOCKED') {
                    // Errors - data handling
                    const draftRevision = rate.draftRevision

                    if (draftRevision === undefined) {
                        console.error(
                            'Programming Error: an unlocked rate came back with no draft',
                            rate
                        )
                    }

                    // lastUpdated comes from the draft
                    lastUpdated = mostRecentDate([
                        currentRevision?.submitInfo?.updatedAt,
                        currentRevision?.unlockInfo?.updatedAt,
                        draftRevision?.unlockInfo?.updatedAt,
                    ])
                }
                if (
                    !displayRateFormData.rateProgramIDs ||
                    !displayRateFormData.rateType ||
                    !displayRateFormData.rateDateEnd ||
                    !displayRateFormData.rateDateStart ||
                    !displayRateFormData.rateCertificationName
                ) {
                    recordJSException(
                        `CMSDashboard: Cannot calculate one of the required fields displaying rate reviews. This is unexpected and needs investigation. ID: ${
                            rate.id
                        } formData: ${JSON.stringify(displayRateFormData)})}`
                    )
                }

                if (!lastUpdated) {
                    recordJSException(
                        `CMSDashboard: Cannot find valid last updated date for rate reviews. This is unexpected and needs investigation. Falling back to current revision's last edit timestamp. ID: ${rate.id}`
                    )
                    lastUpdated = new Date(currentRevision.updatedAt)
                }

                const programs = rate.state.programs

                const missingField = 'Missing field'
                rows.push({
                    id: rate.id,
                    name:
                        displayRateFormData.rateCertificationName ||
                        missingField,
                    rateNumber: rate.stateNumber,
                    consolidatedStatus: rate.consolidatedStatus,
                    programs: programs.filter(
                        (program) =>
                            (displayRateFormData?.rateProgramIDs &&
                                displayRateFormData.rateProgramIDs.includes(
                                    program.id
                                )) || // only show programs that are still assigned to that state
                            (displayRateFormData?.deprecatedRateProgramIDs &&
                                displayRateFormData.deprecatedRateProgramIDs.includes(
                                    program.id
                                ))
                    ),
                    submittedAt: rate.initiallySubmittedAt,
                    rateDateStart: displayRateFormData.rateDateStart ?? null,
                    rateDateEnd: displayRateFormData.rateDateEnd ?? null,
                    status: rate.status,
                    updatedAt: lastUpdated,
                    rateType: displayRateFormData.rateType
                        ? RateTypeRecord[displayRateFormData.rateType]
                        : missingField,
                    stateName: rate.state.name,
                })
            })
        return rows
    }, [data])

    // Handle loading and error states for fetching data while using cached data
    if (!data && loading) {
        return <Loading />
    } else if (!data && error) {
        return (
            <ErrorFailedRequestPage
                error={error}
                testID="rate-review-dashboard"
            />
        )
    } else if (!data || !loggedInUser) {
        return <GenericErrorPage />
    }

    return (
        <section className={styles.panel}>
            <RateReviewsTable
                tableData={reviewRows}
                isAdminUser={isAdminUser}
            />
        </section>
    )
}

export { RateReviewsDashboard }
