import React, { useEffect, useLayoutEffect, useState } from 'react'
import { Navigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@apollo/client/react'
import { GridContainer } from '@trussworks/react-uswds'
import { toGQLError } from '@mc-review/helpers'
import { getVisibleLatestContractFormData } from '@mc-review/submissions'
import { usePage } from '../../../contexts/PageContext'
import { useAuth } from '../../../contexts/AuthContext'
import { useMemoizedStateHeader, useRouteParams } from '../../../hooks'
import { FetchContractWithQuestionsDocument } from '../../../gen/gqlClient'
import { SubmissionSuccessBanner } from '../../../components/Banner'
import { StatusTag } from '../../../components/ContractTable'
import {
    ContactsSummarySection,
    ILOSActuarialReportSummarySection,
    ILOSAssociatedRatesSummarySection,
} from '../../../components/SubmissionSummarySection'
import { ErrorForbiddenPage } from '../../Errors/ErrorForbiddenPage'
import { Error404 } from '../../Errors/Error404Page'
import { ErrorOrLoadingPage } from '../../StateSubmission/SharedSubmissionComponents/ErrorOrLoadingPage'
import { getSubmissionPath } from '../../../routeHelpers'
import styles from '../SubmissionSummary.module.scss'

// Read-only summary of a submitted ILOS Actuarial Report for state and CMS users.
// Built from the same sections as ILOS review and submit, without edit links.
// Contract and rate questions are not part of ILOS yet.
export const ILOSSubmissionSummary = (): React.ReactElement => {
    const { updateHeading, updateActiveMainContent } = usePage()
    const { loggedInUser } = useAuth()
    const { id } = useRouteParams()
    const [searchParams, setSearchParams] = useSearchParams()
    const [
        showTempSubmissionSuccessBanner,
        setShowTempSubmissionSuccessBanner,
    ] = useState<boolean>(false)

    const isStateUser = loggedInUser?.role === 'STATE_USER'
    const isHelpDeskUser = loggedInUser?.role === 'HELPDESK_USER'

    // Same query as the side navigation, so the page renders from its cache
    const { data, loading, error } = useQuery(
        FetchContractWithQuestionsDocument,
        {
            variables: {
                input: {
                    contractID: id ?? 'unknown-contract',
                },
            },
            fetchPolicy: 'cache-and-network',
        }
    )
    const contract = data?.fetchContract.contract

    const name =
        contract && contract.packageSubmissions.length > 0
            ? contract.packageSubmissions[0].contractRevision.contractName
            : ''
    const activeMainContentId = 'submissionSummaryPageMainContent'
    const stateHeader = useMemoizedStateHeader({
        subHeaderText: name,
        stateCode: contract?.state.code,
        stateName: contract?.state.name,
        contractType: contract?.contractSubmissionType,
    })

    useEffect(() => {
        // Set by the submit modal after an initial submission
        if (searchParams.get('showTempSubmissionSuccessBanner') === 'true') {
            setShowTempSubmissionSuccessBanner(true)

            // The banner goes away on refresh or navigation
            searchParams.delete('showTempSubmissionSuccessBanner')
            setSearchParams(searchParams, { replace: true })
        }
    }, [searchParams, setSearchParams])

    useLayoutEffect(() => {
        updateHeading({ customHeading: stateHeader })
    }, [stateHeader, updateHeading])

    // Set the active main content to focus when click the Skip to main content button.
    useEffect(() => {
        updateActiveMainContent(activeMainContentId)
    }, [activeMainContentId, updateActiveMainContent])

    if (!data && loading) {
        return <ErrorOrLoadingPage state="LOADING" />
    } else if (!data && error) {
        const gqlError = toGQLError(error)
        if (gqlError?.extensions.code === 'FORBIDDEN') {
            return <ErrorForbiddenPage errorMsg={gqlError.message} />
        } else if (gqlError?.extensions.code === 'NOT_FOUND') {
            return <Error404 />
        }
        return <ErrorOrLoadingPage state="GENERIC_ERROR" />
    } else if (!contract || contract.contractSubmissionType !== 'ILOS') {
        return <ErrorOrLoadingPage state="GENERIC_ERROR" />
    }

    const submissionStatus = contract.status
    const isSubmitted =
        submissionStatus === 'SUBMITTED' || submissionStatus === 'RESUBMITTED'

    // A state user edits a draft or unlocked report in the form instead
    if (!isSubmitted && isStateUser) {
        return (
            <Navigate
                to={getSubmissionPath(
                    submissionStatus === 'DRAFT'
                        ? 'SUBMISSIONS_TYPE'
                        : 'SUBMISSIONS_REVIEW_SUBMIT',
                    'ILOS',
                    contract.id
                )}
            />
        )
    }

    if (
        contract.packageSubmissions.length === 0 ||
        !getVisibleLatestContractFormData(contract, isStateUser)
    ) {
        console.error(
            'missing fundamental contract data inside ILOS submission summary'
        )
        return <ErrorOrLoadingPage state="GENERIC_ERROR" />
    }

    const explainMissingData = (isHelpDeskUser || isStateUser) && !isSubmitted

    return (
        <div className={styles.background} id={activeMainContentId}>
            <GridContainer
                data-testid="ilos-submission-summary"
                className={styles.container}
            >
                <StatusTag
                    status={contract.consolidatedStatus}
                    notStateUser={!isStateUser}
                />

                <h1 className={styles.eqroSummaryNameHeader}>
                    Submission summary
                </h1>

                {showTempSubmissionSuccessBanner && (
                    <SubmissionSuccessBanner
                        className={styles.banner}
                        submissionName={name}
                        contractType="ILOS"
                    />
                )}

                <ILOSActuarialReportSummarySection
                    contract={contract}
                    isStateUser={isStateUser}
                    explainMissingData={explainMissingData}
                />
                <ILOSAssociatedRatesSummarySection
                    contract={contract}
                    isStateUser={isStateUser}
                    explainMissingData={explainMissingData}
                />
                <ContactsSummarySection
                    contract={contract}
                    isStateUser={isStateUser}
                    explainMissingData={explainMissingData}
                />
                {/* Enable once ILOS revisions are implemented. */}
                {/* <ChangeHistory contract={contract} /> */}
            </GridContainer>
        </div>
    )
}
