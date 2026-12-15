import React from 'react'
import { useLDClient } from 'launchdarkly-react-client-sdk'
import { featureFlags } from '@mc-review/common-code'
import { formatRateNameDate } from '@mc-review/dates'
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
import { DataDetail, DataDetailMissingField } from '../../DataDetail'
import { MultiColumnGrid } from '../../MultiColumnGrid'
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
 * A linked rate shows only its rate certification name, linked to its rate summary.
 * The rate's own details live on that page.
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
                                    children={formatILOSRatingPeriod(
                                        externalRate.rateDateStart,
                                        externalRate.rateDateEnd
                                    )}
                                />
                            </MultiColumnGrid>
                        </dl>
                    </SectionCard>
                ))}
            </>
        ) : undefined

    const hasNoRates =
        linkedRateRevisions.length === 0 && externalRates.length === 0
    // Same wording and rule as the health plan rate details section
    const viewerIsStateUser = loggedInUser?.role === 'STATE_USER'
    const showNoRatesMessage = hasNoRates && (isSubmitted || viewerIsStateUser)
    const noRatesMessage = (): string => {
        if (viewerIsStateUser) {
            return isSubmitted
                ? 'You must contact your CMS point of contact and request an unlock.'
                : 'You must add a rate certification before you can resubmit.'
        }
        if (isCMSUser) {
            return 'You must unlock the submission so the state can add a rate certification.'
        }
        return 'CMS must unlock the submission so the state can add a rate certification.'
    }

    return (
        <SectionCard id="rateDetails" className={styles.summarySection}>
            <SectionHeader
                header="Associated rate certifications"
                editNavigateTo={editNavigateTo}
                hideBorderTop
                hideBorderBottom
                headingLevel="h2"
            />
            {linkedRateRevisions.map((rateRevision) => {
                const rateName =
                    rateRevision.formData.rateCertificationName ??
                    'Rate certification'
                return (
                    <SectionCard
                        id={`ilos-linked-rate-${rateRevision.rateID}`}
                        key={rateRevision.id}
                        data-testid="ilos-linked-rate"
                    >
                        <div className={styles.rateNameContainer}>
                            <h3 className={styles.rateName}>
                                {canOpenRateSummary ? (
                                    <NavLinkWithLogging
                                        to={`/rates/${rateRevision.rateID}`}
                                    >
                                        {rateName}
                                    </NavLinkWithLogging>
                                ) : (
                                    rateName
                                )}
                            </h3>
                        </div>
                    </SectionCard>
                )
            })}
            {externalRateCards}
            {showNoRatesMessage && (
                <DataDetailMissingField requiredText={noRatesMessage()} />
            )}
        </SectionCard>
    )
}
