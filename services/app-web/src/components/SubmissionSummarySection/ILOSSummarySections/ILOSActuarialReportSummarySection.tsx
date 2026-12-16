import React from 'react'
import {
    getLastContractSubmission,
    getVisibleLatestContractFormData,
} from '@mc-review/submissions'
import { Contract, UnlockedContract } from '../../../gen/gqlClient'
import { DataDetail } from '../../DataDetail'
import { MultiColumnGrid } from '../../MultiColumnGrid'
import { SectionCard } from '../../SectionCard'
import { SectionHeader } from '../../SectionHeader'
import { GenericErrorPage } from '../../../pages/Errors/GenericErrorPage'
import { formattedProgramNames } from '../../../formHelpers'
import { UploadedDocumentsTable } from '../UploadedDocumentsTable'
import styles from '../SubmissionSummarySection.module.scss'
import { formatILOSRatingPeriod } from './ilosSummaryHelpers'

export type ILOSActuarialReportSummarySectionProps = {
    contract: Contract | UnlockedContract
    isStateUser: boolean
    editNavigateTo?: string
    explainMissingData?: boolean
}

// Shows what the state entered on the ILOS actuarial report page:
// programs the report covers, the ILOS rating period and the uploaded documents.
export const ILOSActuarialReportSummarySection = ({
    contract,
    isStateUser,
    editNavigateTo,
    explainMissingData,
}: ILOSActuarialReportSummarySectionProps): React.ReactElement => {
    const formData = getVisibleLatestContractFormData(contract, isStateUser)
    if (!formData) return <GenericErrorPage />

    const isSubmitted =
        contract.status === 'SUBMITTED' || contract.status === 'RESUBMITTED'

    const programNames = formattedProgramNames(
        contract.state.programs,
        formData.programIDs
    )

    const ratingPeriod = formatILOSRatingPeriod(
        formData.ilosRateDateStart,
        formData.ilosRateDateEnd
    )

    // Like the other review and submit pages, documents have no date added
    // until the submission is sent.
    const isInitialSubmission = contract.packageSubmissions.length === 1
    // Same source as the MCP contract details section
    const lastSubmittedAt =
        getLastContractSubmission(contract)?.submitInfo.updatedAt ?? null

    return (
        <SectionCard id="ilosActuarialReport" className={styles.summarySection}>
            <SectionHeader
                header="ILOS Actuarial Report"
                editNavigateTo={editNavigateTo}
                hideBorderTop
                headingLevel="h2"
            />
            <dl>
                <MultiColumnGrid columns={2}>
                    <DataDetail
                        id="ilosPrograms"
                        label="Programs this report covers"
                        explainMissingData={explainMissingData}
                        children={programNames}
                    />
                    <DataDetail
                        id="ilosRatingPeriod"
                        label="ILOS rating period"
                        explainMissingData={explainMissingData}
                        children={ratingPeriod}
                    />
                </MultiColumnGrid>
            </dl>
            <SectionHeader
                header="Uploaded documents"
                headingLevel="h3"
                hideBorderBottom
                className={styles.ilosUploadedDocumentsHeader}
            />
            <UploadedDocumentsTable
                documents={formData.ilosDocuments}
                caption="ILOS Actuarial Report"
                previousSubmissionDate={lastSubmittedAt}
                isInitialSubmission={isInitialSubmission}
                hideDynamicFeedback={isSubmitted || !isStateUser}
                alignDateAddedRight
            />
        </SectionCard>
    )
}
