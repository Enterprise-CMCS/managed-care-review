import React from 'react'
import { formatCalendarDate } from '@mc-review/dates'
import { getVisibleLatestContractFormData } from '@mc-review/submissions'
import { Contract, UnlockedContract } from '../../../gen/gqlClient'
import { DataDetail } from '../../DataDetail'
import { DocumentHeader } from '../../DocumentHeader/DocumentHeader'
import { MultiColumnGrid } from '../../MultiColumnGrid'
import { SectionCard } from '../../SectionCard'
import { SectionHeader } from '../../SectionHeader'
import { GenericErrorPage } from '../../../pages/Errors/GenericErrorPage'
import { formattedProgramNames } from '../../../formHelpers'
import { UploadedDocumentsTable } from '../UploadedDocumentsTable'
import styles from '../SubmissionSummarySection.module.scss'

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

    const ratingPeriod =
        formData.ilosRateDateStart && formData.ilosRateDateEnd
            ? `${formatCalendarDate(formData.ilosRateDateStart, 'UTC')} to ${formatCalendarDate(formData.ilosRateDateEnd, 'UTC')}`
            : undefined

    return (
        <SectionCard id="ilosActuarialReport" className={styles.summarySection}>
            <SectionHeader
                header="ILOS actuarial report"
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
            {/* ILOS documents are not zipped by the API yet, so no download link */}
            <DocumentHeader
                header="Uploaded documents"
                type="CONTRACT"
                documentZipPackages={undefined}
                documentCount={formData.ilosDocuments.length}
                renderZipLink={false}
            />
            <UploadedDocumentsTable
                documents={formData.ilosDocuments}
                caption="ILOS actuarial report"
                documentCategory="Document"
                previousSubmissionDate={null}
                isInitialSubmission={contract.packageSubmissions.length <= 1}
                hideDynamicFeedback={isSubmitted || !isStateUser}
            />
        </SectionCard>
    )
}
