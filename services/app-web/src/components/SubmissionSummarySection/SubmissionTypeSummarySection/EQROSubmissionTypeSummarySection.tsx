import { Grid } from '@trussworks/react-uswds'
import {
    MultiColumnGrid,
    SectionHeader,
    SectionCard,
} from '../../../components'
import {
    eqroValidationAndReviewDetermination,
    getVisibleLatestContractFormData,
} from '@mc-review/submissions'
import { GenericErrorPage } from '../../../pages/Errors/GenericErrorPage'
import { RevisionDiffFragmentFragment } from '../../../gen/gqlClient'
import type {
    Contract,
    ContractRevision,
    UnlockedContract,
} from '../../../gen/gqlSchema'
import styles from '../SubmissionSummarySection.module.scss'
import {
    ContractProgramsSummary,
    ContractTypeSummary,
    ManagedCareEntitySummary,
    PopulationCoverageSummary,
    ReviewDecision,
    SubmissionDescriptionSummary,
    SubmittedAtSummary,
} from '../SummarySectionFields'
import { formattedProgramNames } from '../../../formHelpers'

export type EQROSubmissionTypeSummarySection = {
    contract: Contract | UnlockedContract
    contractRev?: ContractRevision
    editNavigateTo?: string
    headerChildComponent?: React.ReactElement
    subHeaderComponent?: React.ReactElement
    initiallySubmittedAt?: Date | string | null
    headerText: string
    isStateUser: boolean
    explainMissingData?: boolean
    revisionDiff?: RevisionDiffFragmentFragment // present only on the latest resubmission when tags should display
}

const calcChangeInReviewDetermination = (
    contract: Contract | UnlockedContract,
    currentDetermination?: boolean
): boolean => {
    if (
        contract.status === 'DRAFT' ||
        contract.status === 'UNLOCKED' ||
        contract.status === 'SUBMITTED'
    ) {
        return false
    }

    // Return false if current determination is unavailable
    if (currentDetermination === undefined) {
        return false
    }

    if (contract.status === 'RESUBMITTED') {
        const previousRevision =
            contract.packageSubmissions?.[1]?.contractRevision
        if (!previousRevision) return false

        const formData = previousRevision.formData
        const previousReviewDetermination =
            eqroValidationAndReviewDetermination(contract.id, formData)

        if (previousReviewDetermination !== currentDetermination) {
            return true
        }
    }

    return false
}

export const EQROSubmissionTypeSummarySection = ({
    contract,
    contractRev,
    initiallySubmittedAt,
    isStateUser,
    editNavigateTo,
    headerChildComponent,
    subHeaderComponent,
    explainMissingData,
    headerText,
    revisionDiff,
}: EQROSubmissionTypeSummarySection): React.ReactElement => {
    const contractOrRev = contractRev ? contractRev : contract
    const contractFormData = getVisibleLatestContractFormData(
        contractOrRev,
        isStateUser
    )
    if (!contractFormData) return <GenericErrorPage />

    const programs = contract.state.programs
    const programNames = formattedProgramNames(
        programs,
        contractFormData?.programIDs
    )

    const isSubmitted =
        contract.status === 'SUBMITTED' || contract.status === 'RESUBMITTED'
    const isUnlocked = contract.status === 'UNLOCKED'
    const isDraft = contract.status === 'DRAFT'
    const showReviewDetermination = !(isStateUser && (isUnlocked || isDraft))

    let subjectToReview: boolean | undefined
    let hasReviewDeterminationChanged = false

    if (contractRev) {
        // For a historical revision view, derive the determination from this
        // revision's own form data rather than from contract-level review actions.
        const derived = eqroValidationAndReviewDetermination(
            contract.id,
            contractFormData
        )
        subjectToReview = derived instanceof Error ? undefined : derived
    } else {
        const lastReviewDetermination = contract.reviewStatusActions?.find(
            (action) =>
                action.actionType === 'UNDER_REVIEW' ||
                action.actionType === 'NOT_SUBJECT_TO_REVIEW'
        )

        subjectToReview =
            lastReviewDetermination === undefined
                ? undefined
                : lastReviewDetermination.actionType === 'UNDER_REVIEW'

        hasReviewDeterminationChanged = calcChangeInReviewDetermination(
            contract,
            subjectToReview
        )
    }

    return (
        <SectionCard
            id="submissionTypeSection"
            className={styles.summarySection}
        >
            <SectionHeader
                header={headerText}
                subHeaderComponent={subHeaderComponent}
                hideBorderTop
                editNavigateTo={editNavigateTo}
                headerId="submissionTypeHeader"
                headingLevel="h2"
            >
                {headerChildComponent && headerChildComponent}
            </SectionHeader>
            <dl>
                {showReviewDetermination && (
                    <ReviewDecision
                        subjectToReview={subjectToReview}
                        newDetermination={hasReviewDeterminationChanged}
                    />
                )}
                {initiallySubmittedAt &&
                    (isSubmitted || (!isStateUser && isUnlocked)) && (
                        <SubmittedAtSummary
                            initiallySubmittedAt={initiallySubmittedAt}
                        />
                    )}
                <MultiColumnGrid columns={2}>
                    {(contractFormData.populationCovered || !isSubmitted) && (
                        <PopulationCoverageSummary
                            contractFormData={contractFormData}
                            explainMissingData={explainMissingData}
                            label="Populations included in EQRO activities"
                            fieldChanges={revisionDiff?.fieldChanges}
                        />
                    )}
                    {(contractFormData.programIDs.length > 0 ||
                        !isSubmitted) && (
                        <ContractProgramsSummary
                            programNames={programNames}
                            explainMissingData={explainMissingData}
                            label="Programs reviewed by this EQRO"
                            fieldChanges={revisionDiff?.fieldChanges}
                        />
                    )}
                    <ManagedCareEntitySummary
                        contractFormData={contractFormData}
                        explainMissingData={explainMissingData}
                        fieldChanges={revisionDiff?.fieldChanges}
                    />
                    {(contractFormData.contractType || !isSubmitted) && (
                        <ContractTypeSummary
                            contractFormData={contractFormData}
                            explainMissingData={explainMissingData}
                            fieldChanges={revisionDiff?.fieldChanges}
                        />
                    )}
                </MultiColumnGrid>

                <Grid row gap>
                    <Grid col={12}>
                        {(contractFormData.submissionDescription ||
                            !isSubmitted) && (
                            <SubmissionDescriptionSummary
                                contractFormData={contractFormData}
                                explainMissingData={explainMissingData}
                                fieldChanges={revisionDiff?.fieldChanges}
                            />
                        )}
                    </Grid>
                </Grid>
            </dl>
        </SectionCard>
    )
}
