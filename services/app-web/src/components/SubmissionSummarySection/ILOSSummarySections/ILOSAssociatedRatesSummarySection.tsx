import React from 'react'
import { formatCalendarDate, formatRateNameDate } from '@mc-review/dates'
import { hasCMSUserPermissions } from '@mc-review/helpers'
import {
    getVisibleLatestContractFormData,
    getVisibleLatestRateRevisions,
} from '@mc-review/submissions'
import {
    Contract,
    IlosExternalRate,
    UnlockedContract,
} from '../../../gen/gqlClient'
import { useAuth } from '../../../contexts/AuthContext'
import { DataDetail } from '../../DataDetail'
import { MultiColumnGrid } from '../../MultiColumnGrid'
import { SectionCard } from '../../SectionCard'
import { RateDetailsSummarySection } from '../RateDetailsSummarySection'
import styles from '../SubmissionSummarySection.module.scss'

export type ILOSAssociatedRatesSummarySectionProps = {
    contract: Contract | UnlockedContract
    isStateUser: boolean
    submissionName: string
    editNavigateTo?: string
    explainMissingData?: boolean
}

// e.g. "07/01/2023 - 06/30/2024"
const formatRatingPeriod = (rate: IlosExternalRate): string | undefined =>
    rate.rateDateStart && rate.rateDateEnd
        ? `${formatCalendarDate(rate.rateDateStart, 'UTC')} - ${formatCalendarDate(rate.rateDateEnd, 'UTC')}`
        : undefined

// External rates have no rate certification name in MC-Review, so the title is
// built from the state and rating period, e.g. MCR-MI-20230701-20240630-EXTERNAL.
// It leaves out CERTIFICATION or AMENDMENT because the state is not asked which
// one an external rate is.
const externalRateTitle = (
    stateCode: string,
    rate: IlosExternalRate
): string =>
    rate.rateDateStart && rate.rateDateEnd
        ? `MCR-${stateCode}-${formatRateNameDate(rate.rateDateStart)}-${formatRateNameDate(rate.rateDateEnd)}-EXTERNAL`
        : 'External rate certification'

/**
 * Associated rate certifications section for ILOS.
 */
export const ILOSAssociatedRatesSummarySection = ({
    contract,
    isStateUser,
    submissionName,
    editNavigateTo,
    explainMissingData,
}: ILOSAssociatedRatesSummarySectionProps): React.ReactElement => {
    const { loggedInUser } = useAuth()
    const isCMSUser = hasCMSUserPermissions(loggedInUser)
    const isSubmitted =
        contract.status === 'SUBMITTED' || contract.status === 'RESUBMITTED'
    const isEditing = !(isSubmitted || isCMSUser) && !!editNavigateTo

    const formData = getVisibleLatestContractFormData(contract, isStateUser)

    // The draft knows each linked rate's place in the list; a submitted
    // revision carries its own. A rate without a position goes last.
    const draftRatePositions = new Map(
        (contract.draftRates ?? []).map((rate) => [rate.id, rate.ratePosition])
    )
    const linkedRateRevisions = [
        ...(getVisibleLatestRateRevisions(contract, isEditing) ?? []),
    ].sort((a, b) => {
        const position = (rateRevision: typeof a) =>
            (isEditing
                ? draftRatePositions.get(rateRevision.rateID)
                : rateRevision.ratePosition) ?? Number.MAX_SAFE_INTEGER
        return position(a) - position(b)
    })

    const externalRates = [...(formData?.ilosExternalRates ?? [])].sort(
        (a, b) => a.position - b.position
    )

    const externalRateCards =
        externalRates.length > 0 ? (
            <>
                {externalRates.map((externalRate, index) => (
                    <SectionCard
                        id={`ilos-external-rate-${externalRate.id}`}
                        key={externalRate.id}
                        data-testid="ilos-external-rate"
                    >
                        <div className={styles.rateNameContainer}>
                            <h3 className={styles.rateName}>
                                {externalRateTitle(
                                    contract.stateCode,
                                    externalRate
                                )}
                            </h3>
                        </div>
                        <dl>
                            <MultiColumnGrid columns={2}>
                                <DataDetail
                                    id={`rateControlName-${index}`}
                                    label="Control name"
                                    children={
                                        externalRate.rateControlName ||
                                        'Not provided'
                                    }
                                />
                                <DataDetail
                                    id={`externalRatingPeriod-${index}`}
                                    label="Rating period"
                                    explainMissingData={explainMissingData}
                                    children={formatRatingPeriod(externalRate)}
                                />
                            </MultiColumnGrid>
                        </dl>
                    </SectionCard>
                ))}
            </>
        ) : undefined

    return (
        <RateDetailsSummarySection
            contract={contract}
            rateRevisions={linkedRateRevisions}
            headerText="Associated rate certifications"
            submissionName={submissionName}
            statePrograms={contract.state.programs}
            editNavigateTo={editNavigateTo}
            explainMissingData={explainMissingData}
            additionalRates={externalRateCards}
        />
    )
}
