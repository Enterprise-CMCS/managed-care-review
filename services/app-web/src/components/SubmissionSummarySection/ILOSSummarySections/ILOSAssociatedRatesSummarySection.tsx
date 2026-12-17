import React from 'react'
import { useLDClient } from 'launchdarkly-react-client-sdk'
import { featureFlags } from '@mc-review/common-code'
import { hasCMSUserPermissions } from '@mc-review/helpers'
import {
    getVisibleLatestContractFormData,
    getVisibleLatestRateRevisions,
    ilosExternalRateDisplayName,
} from '@mc-review/submissions'
import { Contract, UnlockedContract } from '../../../gen/gqlClient'
import { useAuth } from '../../../contexts/AuthContext'
import { DataDetail, DataDetailMissingField } from '../../DataDetail'
import { SectionCard } from '../../SectionCard'
import { SectionHeader } from '../../SectionHeader'
import { NavLinkWithLogging } from '../../TealiumLogging'
import styles from '../SubmissionSummarySection.module.scss'
import { formatILOSRatingPeriod } from './ilosSummaryHelpers'

export type ILOSAssociatedRatesSummarySectionProps = {
    contract: Contract | UnlockedContract
    isStateUser: boolean
    editNavigateTo?: string
    explainMissingData?: boolean
}

// One rate in the list: its name, then its rating period.
// Linked rates and external rates look the same.
const ILOSRateCard = ({
    id,
    testID,
    name,
    ratingPeriod,
    ratingPeriodID,
    explainMissingData,
}: {
    id: string
    testID: string
    name: React.ReactNode
    ratingPeriod?: string
    ratingPeriodID: string
    explainMissingData?: boolean
}): React.ReactElement => (
    <SectionCard id={id} data-testid={testID}>
        <div className={styles.rateNameContainer}>
            <h3 className={styles.rateName}>{name}</h3>
        </div>
        <dl>
            <DataDetail
                id={ratingPeriodID}
                label="Rating period"
                explainMissingData={explainMissingData}
                children={ratingPeriod}
            />
        </dl>
    </SectionCard>
)

/**
 * Associated rate certifications section for ILOS.
 * Each rate shows only its name and rating period. A linked rate's name links
 * to its rate summary, where the rest of its details live. An external rate,
 * one kept outside MC-Review, is named by its rate control name.
 */
export const ILOSAssociatedRatesSummarySection = ({
    contract,
    isStateUser,
    editNavigateTo,
    explainMissingData,
}: ILOSAssociatedRatesSummarySectionProps): React.ReactElement => {
    const { loggedInUser } = useAuth()
    const ldClient = useLDClient()
    const isCMSUser = hasCMSUserPermissions(loggedInUser)
    // State users can only open a rate summary when rate pages are turned on for them
    const showStateRatePages: boolean = ldClient?.variation(
        featureFlags.RATE_EDIT_UNLOCK.flag,
        featureFlags.RATE_EDIT_UNLOCK.defaultValue
    )
    const canOpenRateSummary = !isStateUser || showStateRatePages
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

    const hasNoRates =
        linkedRateRevisions.length === 0 && externalRates.length === 0
    // Same wording and rule as the health plan rate details section
    const viewerIsStateUser = loggedInUser?.role === 'STATE_USER'
    const showNoRatesMessage = hasNoRates && (isSubmitted || viewerIsStateUser)
    const noRatesMessage = (): string => {
        if (viewerIsStateUser) {
            return isSubmitted
                ? 'You must contact your CMS point of contact and request an unlock.'
                : 'You must associate a rate certification before you can resubmit.'
        }
        if (isCMSUser) {
            return 'You must unlock the submission so the state can associate a rate certification.'
        }
        return 'CMS must unlock the submission so the state can associate a rate certification.'
    }

    return (
        <SectionCard id="rateDetails" className={styles.summarySection}>
            <SectionHeader
                header="Associated rate certifications"
                editNavigateTo={editNavigateTo}
                hideBorderTop
                headingLevel="h2"
            />
            {linkedRateRevisions.map((rateRevision) => {
                const rateName =
                    rateRevision.formData.rateCertificationName ??
                    'Rate certification'
                return (
                    <ILOSRateCard
                        key={rateRevision.id}
                        id={`ilos-linked-rate-${rateRevision.rateID}`}
                        testID="ilos-linked-rate"
                        name={
                            canOpenRateSummary ? (
                                <NavLinkWithLogging
                                    to={`/rates/${rateRevision.rateID}`}
                                >
                                    {rateName}
                                </NavLinkWithLogging>
                            ) : (
                                rateName
                            )
                        }
                        // Shown on linked rates too, as in the design
                        ratingPeriodID={`linkedRatingPeriod-${rateRevision.rateID}`}
                        ratingPeriod={formatILOSRatingPeriod(
                            rateRevision.formData.rateDateStart,
                            rateRevision.formData.rateDateEnd
                        )}
                    />
                )
            })}
            {externalRates.map((externalRate) => (
                <ILOSRateCard
                    key={externalRate.id}
                    id={`ilos-external-rate-${externalRate.id}`}
                    testID="ilos-external-rate"
                    name={ilosExternalRateDisplayName(externalRate)}
                    ratingPeriodID={`externalRatingPeriod-${externalRate.id}`}
                    ratingPeriod={formatILOSRatingPeriod(
                        externalRate.rateDateStart,
                        externalRate.rateDateEnd
                    )}
                    explainMissingData={explainMissingData}
                />
            ))}
            {showNoRatesMessage && (
                <DataDetailMissingField requiredText={noRatesMessage()} />
            )}
        </SectionCard>
    )
}
