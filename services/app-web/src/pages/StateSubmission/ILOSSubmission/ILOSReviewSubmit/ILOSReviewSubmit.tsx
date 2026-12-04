import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@apollo/client/react'
import { GridContainer, ModalRef } from '@trussworks/react-uswds'
import { RouteT } from '@mc-review/constants'
import { toGQLError } from '@mc-review/helpers'
import {
    getVisibleLatestContractFormData,
    packageName,
} from '@mc-review/submissions'
import {
    ActionButton,
    DynamicStepIndicator,
    FormNotificationContainer,
    PageActionsContainer,
} from '../../../../components'
import {
    ContactsSummarySection,
    ILOSActuarialReportSummarySection,
    ILOSAssociatedRatesSummarySection,
} from '../../../../components/SubmissionSummarySection'
import {
    ModalOpenButton,
    UnlockSubmitModal,
} from '../../../../components/Modal'
import {
    ErrorOrLoadingPage,
    PageBannerAlerts,
} from '../../SharedSubmissionComponents'
import { ErrorForbiddenPage } from '../../../Errors/ErrorForbiddenPage'
import { Error404 } from '../../../Errors/Error404Page'
import { FetchContractDocument } from '../../../../gen/gqlClient'
import { useFormFlow, useRouteParams } from '../../../../hooks'
import { usePage } from '../../../../contexts/PageContext'
import { useAuth } from '../../../../contexts/AuthContext'
import { getSubmissionPath } from '../../../../routeHelpers'
import styles from './ILOSReviewSubmit.module.scss'

// Review and submit page for the ILOS submission form. Summarizes the ILOS
// actuarial report, associated rate certifications and state contacts, then
// submits through the submit modal.
export const ILOSReviewSubmit = (): React.ReactElement => {
    const navigate = useNavigate()
    const { id } = useRouteParams()
    const { updateActiveMainContent } = usePage()
    const { loggedInUser } = useAuth()
    const modalRef = useRef<ModalRef>(null)
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false)

    const activeMainContentId = 'reviewSubmitPageMainContent'

    // Set the active main content to focus when click the Skip to main content button.
    useEffect(() => {
        updateActiveMainContent(activeMainContentId)
    }, [activeMainContentId, updateActiveMainContent])

    // Step list and previous page come from the ILOS form flow
    const { previousPath, stepIndicatorProps } = useFormFlow(
        'SUBMISSIONS_REVIEW_SUBMIT'
    )

    const { data, loading, error } = useQuery(FetchContractDocument, {
        variables: {
            input: {
                contractID: id ?? 'unknown contract',
            },
        },
        fetchPolicy: 'network-only',
    })

    const contract = data?.fetchContract.contract

    if (loading) {
        return <ErrorOrLoadingPage state="LOADING" />
    } else if (error || !contract) {
        // A state user trying to reach another state's submission
        const gqlError = toGQLError(error)
        if (gqlError?.extensions.code === 'FORBIDDEN') {
            return <ErrorForbiddenPage errorMsg={gqlError.message} />
        } else if (gqlError?.extensions.code === 'NOT_FOUND') {
            return <Error404 />
        }
        return <ErrorOrLoadingPage state="GENERIC_ERROR" />
    } else if (contract.contractSubmissionType !== 'ILOS') {
        return <ErrorOrLoadingPage state="GENERIC_ERROR" />
    }

    const isStateUser = loggedInUser?.role === 'STATE_USER'
    const formData = getVisibleLatestContractFormData(contract, isStateUser)
    if (!formData) return <ErrorOrLoadingPage state="GENERIC_ERROR" />

    const statePrograms = contract.state.programs
    const submissionName =
        packageName(
            contract.stateCode,
            contract.stateNumber,
            formData.programIDs,
            statePrograms,
            contract.contractSubmissionType
        ) || ''

    const getPath = (route: RouteT) =>
        getSubmissionPath(route, 'ILOS', contract.id)

    return (
        <div id={activeMainContentId}>
            <FormNotificationContainer>
                <DynamicStepIndicator {...stepIndicatorProps} />
                <PageBannerAlerts
                    loggedInUser={loggedInUser}
                    unlockedInfo={contract.draftRevision?.unlockInfo}
                    showPageErrorMessage={false}
                />
            </FormNotificationContainer>
            <GridContainer
                className={styles.reviewSectionWrapper}
                data-testid="ilos-review-submit"
            >
                <ILOSActuarialReportSummarySection
                    contract={contract}
                    isStateUser={isStateUser}
                    editNavigateTo={getPath('SUBMISSIONS_TYPE')}
                    explainMissingData
                />
                <ILOSAssociatedRatesSummarySection
                    contract={contract}
                    isStateUser={isStateUser}
                    submissionName={submissionName}
                    statePrograms={statePrograms}
                    editNavigateTo={getPath(
                        'SUBMISSIONS_ASSOCIATED_RATE_CERTIFICATIONS'
                    )}
                    explainMissingData
                />
                <ContactsSummarySection
                    contract={contract}
                    isStateUser={isStateUser}
                    editNavigateTo={getPath('SUBMISSIONS_CONTACTS')}
                    explainMissingData
                />

                <PageActionsContainer>
                    <ActionButton
                        type="button"
                        variant="outline"
                        link_url={previousPath}
                        parent_component_type="page body"
                        onClick={() => {
                            if (previousPath) navigate(previousPath)
                        }}
                        disabled={isSubmitting}
                    >
                        Back
                    </ActionButton>
                    <ModalOpenButton
                        modalRef={modalRef}
                        className={styles.submitButton}
                        id="ilos-review-submit-modal-open-button"
                        disabled={isSubmitting}
                    >
                        Submit
                    </ModalOpenButton>
                </PageActionsContainer>

                <UnlockSubmitModal
                    submissionData={contract}
                    submissionName={submissionName}
                    modalType={
                        contract.status === 'UNLOCKED'
                            ? 'RESUBMIT_ILOS_CONTRACT'
                            : 'SUBMIT_ILOS_CONTRACT'
                    }
                    modalRef={modalRef}
                    setIsSubmitting={setIsSubmitting}
                />
            </GridContainer>
        </div>
    )
}
