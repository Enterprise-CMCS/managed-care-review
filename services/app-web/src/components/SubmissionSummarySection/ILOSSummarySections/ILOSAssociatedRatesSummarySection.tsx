import React from 'react'
import { formatCalendarDate } from '@mc-review/dates'
import { getVisibleLatestContractFormData } from '@mc-review/submissions'
import {
    Contract,
    IlosExternalRate,
    Program,
    UnlockedContract,
} from '../../../gen/gqlClient'
import { DataDetail } from '../../DataDetail'
import { MultiColumnGrid } from '../../MultiColumnGrid'
import { SectionCard } from '../../SectionCard'
import { RateDetailsSummarySection } from '../RateDetailsSummarySection'

export type ILOSAssociatedRatesSummarySectionProps = {
    contract: Contract | UnlockedContract
    isStateUser: boolean
    submissionName: string
    statePrograms: Program[]
    editNavigateTo?: string
    explainMissingData?: boolean
}

const formatRatingPeriod = (rate: IlosExternalRate): string | undefined =>
    rate.rateDateStart && rate.rateDateEnd
        ? `${formatCalendarDate(rate.rateDateStart, 'UTC')} to ${formatCalendarDate(rate.rateDateEnd, 'UTC')}`
        : undefined

/**
 * Associated rate certification section for ILOS.
 *
 * Rates associated from MC-Review are shown with the same pattern used for
 * contract and rates submissions (RateDetailsSummarySection). Rates the state
 * identified only by a rate control name (external rates) are shown by that name.
 */
export const ILOSAssociatedRatesSummarySection = ({
    contract,
    isStateUser,
    submissionName,
    statePrograms,
    editNavigateTo,
    explainMissingData,
}: ILOSAssociatedRatesSummarySectionProps): React.ReactElement => {
    const formData = getVisibleLatestContractFormData(contract, isStateUser)
    const externalRates = [...(formData?.ilosExternalRates ?? [])].sort(
        (a, b) => a.position - b.position
    )

    const externalRateCards =
        externalRates.length > 0 ? (
            <>
                {externalRates.map((rate, index) => (
                    <SectionCard
                        id={`ilos-external-rate-${rate.id}`}
                        key={rate.id}
                        data-testid="ilos-external-rate"
                    >
                        <dl>
                            <MultiColumnGrid columns={2}>
                                <DataDetail
                                    id={`rateControlName-${index}`}
                                    label="Rate control name"
                                    explainMissingData={explainMissingData}
                                    children={rate.rateControlName}
                                />
                                {formatRatingPeriod(rate) && (
                                    <DataDetail
                                        id={`externalRatingPeriod-${index}`}
                                        label="Rating period"
                                        children={formatRatingPeriod(rate)}
                                    />
                                )}
                            </MultiColumnGrid>
                        </dl>
                    </SectionCard>
                ))}
            </>
        ) : undefined

    return (
        <RateDetailsSummarySection
            contract={contract}
            headerText="Associated rate certification"
            editNavigateTo={editNavigateTo}
            submissionName={submissionName}
            statePrograms={statePrograms}
            explainMissingData={explainMissingData}
            additionalRates={externalRateCards}
        />
    )
}
