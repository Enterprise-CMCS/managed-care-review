import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { usePage } from '../../../contexts/PageContext'
import { GridContainer, Link, Grid, ModalRef } from '@trussworks/react-uswds'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../../contexts/AuthContext'
import { useMemoizedStateHeader, useRouteParams } from '../../../hooks'
import { hasCMSUserPermissions, toGQLError } from '@mc-review/helpers'
import { useLDClient } from 'launchdarkly-react-client-sdk'
import { featureFlags } from '@mc-review/common-code'
import {
    FetchContractRevisionDiffDocument,
    FetchContractWithQuestionsDocument,
} from '../../../gen/gqlClient'
import type { UpdateInformation } from '../../../gen/gqlSchema'
import { useQuery } from '@apollo/client/react'
import {
    ButtonWithLogging,
    DocumentWarningBanner,
    LinkWithLogging,
    NavLinkWithLogging,
    SectionCard,
    MultiColumnGrid,
} from '../../../components'
import {
    EqroReviewDeterminationBanners,
    StatusUpdatedBanner,
    SubmissionApprovedBanner,
    SubmissionSuccessBanner,
    SubmissionUnlockedBanner,
    SubmissionWithdrawnBanner,
} from '../../../components/Banner'
import { ModalOpenButton, UnlockSubmitModal } from '../../../components/Modal'
import { ErrorForbiddenPage } from '../../Errors/ErrorForbiddenPage'
import { Error404 } from '../../Errors/Error404Page'
import { ErrorOrLoadingPage } from '../../StateSubmission/SharedSubmissionComponents/ErrorOrLoadingPage'
import { getVisibleLatestContractFormData } from '@mc-review/submissions'
import styles from '../SubmissionSummary.module.scss'
import {
    ContactsSummarySection,
    EQROContractDetailsSummarySection,
    EQROSubmissionTypeSummarySection,
} from '../../../components/SubmissionSummarySection'
import { getSubmissionPath } from '../../../routeHelpers'
import { StatusTag } from '../../../components/ContractTable'
import { ChangeHistory } from '../../../components/ChangeHistory'
import { ReviewDecisionRecord } from '@mc-review/constants'

export const EQROSubmissionSummary = (): React.ReactElement => {
    // Page level state
    const { updateHeading, updateActiveMainContent } = usePage()
    const [documentError, setDocumentError] = useState(false)
    const [showTempUndoWithdrawBanner, setShowTempUndoWithdrawBanner] =
        useState<boolean>(false)
    const [
        showTempSubmissionSuccessBanner,
        setShowTempSubmissionSuccessBanner,
    ] = useState<boolean>(false)
    const [searchParams, setSearchParams] = useSearchParams()
    const { loggedInUser } = useAuth()
    const { id } = useRouteParams()
    const hasCMSPermissions = hasCMSUserPermissions(loggedInUser)
    const isAdminUser = loggedInUser?.role === 'ADMIN_USER'
    const isStateUser = loggedInUser?.role === 'STATE_USER'
    const isHelpDeskUser = loggedInUser?.role === 'HELPDESK_USER'
    const navigate = useNavigate()
    const ldClient = useLDClient()

    const withdrawSubmissionFlag = ldClient?.variation(
        featureFlags.WITHDRAW_SUBMISSION.flag,
        featureFlags.WITHDRAW_SUBMISSION.defaultValue
    )

    const undoWithdrawSubmissionFlag = ldClient?.variation(
        featureFlags.UNDO_WITHDRAW_SUBMISSION.flag,
        featureFlags.UNDO_WITHDRAW_SUBMISSION.defaultValue
    )

    const revisionHistoryFlag = ldClient?.variation(
        featureFlags.REVISION_HISTORY_ENHANCEMENTS.flag,
        featureFlags.REVISION_HISTORY_ENHANCEMENTS.defaultValue
    )

    const modalRef = useRef<ModalRef>(null)

    // API requests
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

    const { data: diffData } = useQuery(FetchContractRevisionDiffDocument, {
        variables: {
            input: {
                contractID: id ?? 'unknown-contract',
            },
        },
        // Change tags only display to CMS users on the latest resubmission, behind the flag
        skip:
            !revisionHistoryFlag ||
            !hasCMSPermissions ||
            contract?.status !== 'RESUBMITTED' ||
            (contract?.packageSubmissions.length ?? 0) < 2,
    })

    const name =
        contract && contract?.packageSubmissions.length > 0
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
        if (searchParams.get('showTempUndoWithdrawBanner') === 'true') {
            setShowTempUndoWithdrawBanner(true)

            //This ensures the banner goes away upon refresh or navigation
            searchParams.delete('showTempUndoWithdrawBanner')
            setSearchParams(searchParams, { replace: true })
        }
        //Initial submit
        if (searchParams.get('showTempSubmissionSuccessBanner') === 'true') {
            setShowTempSubmissionSuccessBanner(true)

            //This ensures the banner goes away upon refresh or navigation
            searchParams.delete('showTempSubmissionSuccessBanner')
            setSearchParams(searchParams, { replace: true })
        }
    }, [searchParams, setSearchParams])

    // Setting app wide variables
    useLayoutEffect(() => {
        updateHeading({ customHeading: stateHeader })
    }, [stateHeader, updateHeading])

    // Set the active main content to focus when click the Skip to main content button.
    useEffect(() => {
        updateActiveMainContent(activeMainContentId)
    }, [activeMainContentId, updateActiveMainContent])

    // Handle loading and error states for fetching data while using cached data
    if (!data && loading) {
        return <ErrorOrLoadingPage state="LOADING" />
    } else if (!data && error) {
        const gqlError = toGQLError(error)
        if (gqlError?.extensions.code === 'FORBIDDEN') {
            return <ErrorForbiddenPage errorMsg={gqlError.message} />
        } else if (gqlError?.extensions.code === 'NOT_FOUND') {
            return <Error404 />
        } else {
            return <ErrorOrLoadingPage state="GENERIC_ERROR" />
        }
    } else if (!contract) {
        return <ErrorOrLoadingPage state="GENERIC_ERROR" />
    }

    const submissionStatus = contract.status
    // Tags render only when this page shows the latest resubmission; a failed
    // or skipped diff fetch simply renders the page without tags.
    const revisionDiff =
        (revisionHistoryFlag &&
            hasCMSPermissions &&
            submissionStatus === 'RESUBMITTED' &&
            diffData?.fetchContract.contract.revisionDiff) ||
        undefined
    const isSubmitted =
        submissionStatus === 'SUBMITTED' || submissionStatus === 'RESUBMITTED'
    const statePrograms = contract.state.programs
    const contractSubmissionType = contract.contractSubmissionType
    const consolidatedStatus = contract.consolidatedStatus
    const isSubjectToReview = consolidatedStatus !== `NOT_SUBJECT_TO_REVIEW`
    const isUnlocked = submissionStatus === 'UNLOCKED'

    if (!isSubmitted && isStateUser) {
        if (submissionStatus === 'DRAFT') {
            return (
                <Navigate
                    to={getSubmissionPath(
                        'SUBMISSIONS_TYPE',
                        contractSubmissionType,
                        contract.id
                    )}
                />
            )
        } else {
            return (
                <Navigate
                    to={getSubmissionPath(
                        'SUBMISSIONS_REVIEW_SUBMIT',
                        contractSubmissionType,
                        contract.id
                    )}
                />
            )
        }
    }

    const latestContractAction = contract.reviewStatusActions?.[0]

    const showUnlockBtn =
        hasCMSPermissions &&
        ['SUBMITTED', 'RESUBMITTED', 'NOT_SUBJECT_TO_REVIEW'].includes(
            consolidatedStatus
        )
    const showApprovalBtn =
        (hasCMSPermissions || isAdminUser) &&
        ['SUBMITTED', 'RESUBMITTED'].includes(consolidatedStatus)
    const showWithdrawBtn =
        hasCMSPermissions &&
        withdrawSubmissionFlag &&
        ['SUBMITTED', 'RESUBMITTED', 'NOT_SUBJECT_TO_REVIEW'].includes(
            consolidatedStatus
        )
    const showUndoWithdrawBtn =
        hasCMSPermissions &&
        undoWithdrawSubmissionFlag &&
        consolidatedStatus === 'WITHDRAWN'
    const showUndoUnlockBtn = isAdminUser && consolidatedStatus === 'UNLOCKED'
    const showUndoApprovalBtn = isAdminUser && consolidatedStatus === 'APPROVED'
    const showNoAdminActionsMsg =
        !showUndoUnlockBtn && !showApprovalBtn && !showUndoApprovalBtn
    const showNoCMSActionsMsg =
        !showApprovalBtn &&
        !showUnlockBtn &&
        !showWithdrawBtn &&
        !showUndoWithdrawBtn
    const showWithdrawnBanner =
        withdrawSubmissionFlag &&
        consolidatedStatus === 'WITHDRAWN' &&
        latestContractAction
    const showApprovalBanner =
        consolidatedStatus === 'APPROVED' && latestContractAction

    // Get the correct update info depending on the submission status
    let updateInfo: UpdateInformation | undefined = undefined
    if (isUnlocked || submissionStatus === 'RESUBMITTED') {
        updateInfo =
            (isUnlocked
                ? contract.draftRevision?.unlockInfo
                : contract.packageSubmissions[0].contractRevision.submitInfo) ||
            undefined
    }

    const contractFormData = getVisibleLatestContractFormData(
        contract,
        isStateUser
    )

    if (
        !contractFormData ||
        !statePrograms ||
        contract.packageSubmissions.length === 0
    ) {
        console.error(
            'missing fundamental contract data inside submission summary'
        )
        return <ErrorOrLoadingPage state="GENERIC_ERROR" />
    }

    const handleDocumentDownloadError = (error: boolean) => {
        if (!documentError) {
            setDocumentError(error)
        }
    }

    const renderStatusAlerts = () => {
        if (showApprovalBanner && latestContractAction.updatedBy) {
            return (
                <SubmissionApprovedBanner
                    className={styles.banner}
                    updatedBy={latestContractAction.updatedBy}
                    updatedAt={latestContractAction.updatedAt}
                    dateReleasedToState={
                        latestContractAction.dateApprovalReleasedToState
                    }
                />
            )
        }

        if (showTempUndoWithdrawBanner) {
            const status = isSubjectToReview
                ? 'Submitted'
                : ReviewDecisionRecord['NOT_SUBJECT_TO_REVIEW']
            return (
                <StatusUpdatedBanner
                    className={styles.banner}
                    message={`Submission status updated to "${status}".`}
                />
            )
        }

        if (showWithdrawnBanner && latestContractAction.updatedBy) {
            return (
                <SubmissionWithdrawnBanner
                    className={styles.banner}
                    withdrawInfo={{
                        updatedReason:
                            latestContractAction?.updatedReason ?? '',
                        updatedAt: latestContractAction.updatedAt,
                        updatedBy: latestContractAction.updatedBy,
                    }}
                />
            )
        }

        if (isUnlocked && updateInfo) {
            return (
                <SubmissionUnlockedBanner
                    className={styles.banner}
                    loggedInUser={loggedInUser}
                    unlockedInfo={updateInfo}
                />
            )
        }

        if (isSubmitted) {
            return (
                <EqroReviewDeterminationBanners
                    className={styles.banner}
                    subjectToReview={isSubjectToReview}
                    stateUser={isStateUser}
                    updateInfo={updateInfo}
                />
            )
        }
    }

    const renderActionSection = () => {
        if (!isAdminUser && !hasCMSPermissions) {
            return null
        }

        const showNoActionsMsg = isAdminUser
            ? showNoAdminActionsMsg
            : showNoCMSActionsMsg

        return (
            <SectionCard className={styles.actionsSection}>
                <h4 className="mcr-h4-bold">Actions</h4>
                {showNoActionsMsg ? (
                    <Grid>
                        No action can be taken on this submission in its current
                        status.
                    </Grid>
                ) : (
                    <MultiColumnGrid columns={3}>
                        {isAdminUser && showUndoUnlockBtn && (
                            <ButtonWithLogging
                                className="usa-button usa-button--outline"
                                type="button"
                                onClick={() =>
                                    navigate(
                                        getSubmissionPath(
                                            'UNDO_SUBMISSION_UNLOCK',
                                            contractSubmissionType,
                                            contract.id
                                        )
                                    )
                                }
                                link_url={getSubmissionPath(
                                    'UNDO_SUBMISSION_UNLOCK',
                                    contractSubmissionType,
                                    contract.id
                                )}
                            >
                                Undo submission unlock
                            </ButtonWithLogging>
                        )}
                        {showUndoApprovalBtn && (
                            <ButtonWithLogging
                                className="usa-button usa-button--outline"
                                type="button"
                                onClick={() =>
                                    navigate(
                                        getSubmissionPath(
                                            'UNDO_SUBMISSION_APPROVAL',
                                            contractSubmissionType,
                                            contract.id
                                        )
                                    )
                                }
                                link_url={getSubmissionPath(
                                    'UNDO_SUBMISSION_APPROVAL',
                                    contractSubmissionType,
                                    contract.id
                                )}
                            >
                                Undo submission approval
                            </ButtonWithLogging>
                        )}
                        {showApprovalBtn && (
                            <NavLinkWithLogging
                                className="usa-button bg-green"
                                variant="unstyled"
                                to={'./released-to-state'}
                            >
                                Released to state
                            </NavLinkWithLogging>
                        )}
                        {showUnlockBtn && (
                            <ModalOpenButton
                                modalRef={modalRef}
                                disabled={
                                    ['DRAFT', 'UNLOCKED'].includes(
                                        contract.status
                                    ) || contract.reviewStatus === 'APPROVED'
                                }
                                className={styles.submitButton}
                                id="form-submit"
                            >
                                Unlock submission
                            </ModalOpenButton>
                        )}
                        {showWithdrawBtn && (
                            <ButtonWithLogging
                                type="button"
                                outline
                                className="usa-button"
                                onClick={() =>
                                    navigate(
                                        getSubmissionPath(
                                            'SUBMISSION_WITHDRAW',
                                            contractSubmissionType,
                                            contract.id
                                        )
                                    )
                                }
                                link_url={getSubmissionPath(
                                    'SUBMISSION_WITHDRAW',
                                    contractSubmissionType,
                                    contract.id
                                )}
                            >
                                Withdraw submission
                            </ButtonWithLogging>
                        )}
                        {showUndoWithdrawBtn && (
                            <ButtonWithLogging
                                className="usa-button usa-button--outline"
                                type="button"
                                outline
                                onClick={() =>
                                    navigate(
                                        getSubmissionPath(
                                            'UNDO_SUBMISSION_WITHDRAW',
                                            contractSubmissionType,
                                            contract.id
                                        )
                                    )
                                }
                                link_url={getSubmissionPath(
                                    'UNDO_SUBMISSION_WITHDRAW',
                                    contractSubmissionType,
                                    contract.id
                                )}
                                style={{ width: '16rem' }}
                            >
                                Undo submission withdraw
                            </ButtonWithLogging>
                        )}
                    </MultiColumnGrid>
                )}
            </SectionCard>
        )
    }

    const editOrAddMCCRSID = contract.mccrsID
        ? 'Edit MC-CRS number'
        : 'Add MC-CRS record number'
    const explainMissingData = (isHelpDeskUser || isStateUser) && !isSubmitted

    return (
        <div className={styles.background} id={activeMainContentId}>
            <GridContainer
                data-testid="submission-summary"
                className={styles.container}
            >
                <StatusTag
                    status={consolidatedStatus}
                    notStateUser={!isStateUser}
                />

                <h1 className={styles.eqroSummaryNameHeader}>
                    Submission summary
                </h1>

                {documentError && (
                    <DocumentWarningBanner className={styles.banner} />
                )}

                {showTempSubmissionSuccessBanner && (
                    <SubmissionSuccessBanner
                        className={styles.banner}
                        submissionName={name}
                        contractType={contractSubmissionType}
                    />
                )}
                {renderStatusAlerts()}
                {renderActionSection()}

                <EQROSubmissionTypeSummarySection
                    subHeaderComponent={
                        hasCMSPermissions ? (
                            <div className={styles.subHeader}>
                                {contract.mccrsID && (
                                    <span className={styles.mccrsID}>
                                        MC-CRS record number:
                                        <Link
                                            href={`https://mccrs.internal.cms.gov/Home/Index/${contract.mccrsID}`}
                                            aria-label="MC-CRS system login"
                                        >
                                            {contract.mccrsID}
                                        </Link>
                                    </span>
                                )}
                                <LinkWithLogging
                                    href={getSubmissionPath(
                                        'SUBMISSIONS_MCCRSID',
                                        contractSubmissionType,
                                        contract.id
                                    )}
                                    className={
                                        contract.mccrsID ? styles.editLink : ''
                                    }
                                    aria-label={editOrAddMCCRSID}
                                >
                                    {editOrAddMCCRSID}
                                </LinkWithLogging>
                            </div>
                        ) : undefined
                    }
                    contract={contract}
                    headerText="Submission details"
                    initiallySubmittedAt={contract.initiallySubmittedAt}
                    isStateUser={isStateUser}
                    explainMissingData={explainMissingData}
                    revisionDiff={revisionDiff}
                />

                <EQROContractDetailsSummarySection
                    contract={contract}
                    onDocumentError={handleDocumentDownloadError}
                    explainMissingData={explainMissingData}
                    revisionDiff={revisionDiff}
                />

                <ContactsSummarySection
                    contract={contract}
                    isStateUser={isStateUser}
                    explainMissingData={explainMissingData}
                    revisionDiff={revisionDiff}
                />

                <ChangeHistory contract={contract} />

                <UnlockSubmitModal
                    modalRef={modalRef}
                    modalType="UNLOCK_CONTRACT"
                    submissionData={contract}
                />
            </GridContainer>
        </div>
    )
}
