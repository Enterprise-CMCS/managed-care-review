import React from 'react'
import { getVisibleLatestContractFormData } from '@mc-review/submissions'
import { Contract, Program, UnlockedContract } from '../../../gen/gqlClient'
import { DataDetail } from '../../DataDetail'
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
                            <DataDetail
                                id={`rateControlName-${index}`}
                                label="Rate control name"
                                explainMissingData={explainMissingData}
                                children={rate.rateControlName}
                            />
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
