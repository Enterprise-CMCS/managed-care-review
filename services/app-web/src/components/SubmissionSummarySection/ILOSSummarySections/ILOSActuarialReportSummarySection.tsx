import React from 'react'
import { getVisibleLatestContractFormData } from '@mc-review/submissions'
import { Contract, UnlockedContract } from '../../../gen/gqlClient'
import { DataDetail } from '../../DataDetail'
import { DocumentHeader } from '../../DocumentHeader/DocumentHeader'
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
// programs the report covers and the uploaded documents.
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

    // The API sets dateAdded on ILOS documents only at submission. Until then
    // a document is shown with the date the draft was last saved, which is what
    // the GenericDocument.dateAdded schema describes for drafts.
    const draftSavedAt = contract.draftRevision?.updatedAt
    const documents = formData.ilosDocuments.map((doc) => ({
        ...doc,
        dateAdded: doc.dateAdded ?? draftSavedAt,
    }))

    // Dates show for an initial submission, or for a resubmission when there
    // is a previous submission to compare against
    const lastSubmittedAt =
        contract.packageSubmissions[0]?.contractRevision.submitInfo?.updatedAt

    return (
        <SectionCard id="ilosActuarialReport" className={styles.summarySection}>
            <SectionHeader
                header="ILOS actuarial report"
                editNavigateTo={editNavigateTo}
                hideBorderTop
                headingLevel="h2"
            />
            <dl>
                <DataDetail
                    id="ilosPrograms"
                    label="Programs this report covers"
                    explainMissingData={explainMissingData}
                    children={programNames}
                />
            </dl>
            {/* ILOS documents are not zipped by the API yet, so no download link */}
            <DocumentHeader
                header="Uploaded documents"
                type="CONTRACT"
                documentZipPackages={undefined}
                documentCount={documents.length}
                renderZipLink={false}
            />
            <UploadedDocumentsTable
                documents={documents}
                caption="ILOS actuarial report"
                documentCategory="Document"
                previousSubmissionDate={lastSubmittedAt ?? null}
                isInitialSubmission={contract.packageSubmissions.length <= 1}
                hideDynamicFeedback={isSubmitted || !isStateUser}
            />
        </SectionCard>
    )
}
