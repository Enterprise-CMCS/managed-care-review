import React from 'react'
import { formatCalendarDate, formatRateNameDate } from '@mc-review/dates'
import { hasCMSUserPermissions } from '@mc-review/helpers'
import {
    getVisibleLatestContractFormData,
    getVisibleLatestRateRevisions,
    RateRevisionWithIsLinked,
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
import { UploadedDocumentsTable } from '../UploadedDocumentsTable'
import styles from '../SubmissionSummarySection.module.scss'

export type ILOSAssociatedRatesSummarySectionProps = {
    contract: Contract | UnlockedContract
    isStateUser: boolean
    editNavigateTo?: string
    explainMissingData?: boolean
}

type PositionedRate =
    | {
          kind: 'LINKED'
          position: number
          rateRevision: RateRevisionWithIsLinked
      }
    | { kind: 'EXTERNAL'; position: number; externalRate: IlosExternalRate }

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
 *
 * Shows every rate on the ILOS submission in the order the state entered them:
 * - Rates associated from MC-Review: the rate certification name and its
 *   rate certification and rate supporting documents
 * - Rates outside MC-Review (external rates): a generated title, the control
 *   name and the rating period the state entered
 *
 * Linked rate titles link to the rate summary for CMS users only, since state
 * users have no access to rate summaries. External rate titles never link.
 */
export const ILOSAssociatedRatesSummarySection = ({
    contract,
    isStateUser,
    editNavigateTo,
    explainMissingData,
}: ILOSAssociatedRatesSummarySectionProps): React.ReactElement => {
    const { loggedInUser } = useAuth()
    const isCMSUser = hasCMSUserPermissions(loggedInUser)
    const isSubmitted =
        contract.status === 'SUBMITTED' || contract.status === 'RESUBMITTED'
    const isEditing = !(isSubmitted || isCMSUser) && !!editNavigateTo

    const formData = getVisibleLatestContractFormData(contract, isStateUser)

    // The draft knows each linked rate's place in the list. A linked rate
    // without a position goes after the positioned rates.
    const linkedRatePositions = new Map(
        (contract.draftRates ?? []).map((rate) => [
            rate.id,
            rate.ratePosition ?? Number.MAX_SAFE_INTEGER,
        ])
    )

    const rates: PositionedRate[] = [
        ...(getVisibleLatestRateRevisions(contract, isEditing) ?? []).map(
            (rateRevision): PositionedRate => ({
                kind: 'LINKED',
                position: isEditing
                    ? (linkedRatePositions.get(rateRevision.rateID) ??
                      Number.MAX_SAFE_INTEGER)
                    : (rateRevision.ratePosition ?? Number.MAX_SAFE_INTEGER),
                rateRevision,
            })
        ),
        ...(formData?.ilosExternalRates ?? []).map(
            (externalRate): PositionedRate => ({
                kind: 'EXTERNAL',
                position: externalRate.position,
                externalRate,
            })
        ),
    ].sort((a, b) => a.position - b.position)

    const linkedRateTitle = (rateRevision: RateRevisionWithIsLinked) => {
        const name = rateRevision.formData.rateCertificationName ?? ''
        return isCMSUser ? (
            <NavLinkWithLogging to={`/rates/${rateRevision.rateID}`}>
                {name}
            </NavLinkWithLogging>
        ) : (
            name
        )
    }

    return (
        <SectionCard id="rateDetails" className={styles.summarySection}>
            <SectionHeader
                header="Associated rate certifications"
                editNavigateTo={editNavigateTo}
                hideBorderTop
                headingLevel="h2"
            />
            {rates.length === 0 && explainMissingData && (
                <DataDetailMissingField requiredText="You must add a rate certification before you can submit." />
            )}
            {rates.map((rate, index) =>
                rate.kind === 'LINKED' ? (
                    <SectionCard
                        id={`rate-details-${rate.rateRevision.id}`}
                        key={rate.rateRevision.id}
                        data-testid="ilos-linked-rate"
                    >
                        <div className={styles.rateNameContainer}>
                            <h3
                                aria-label={`Rate ID: ${rate.rateRevision.formData.rateCertificationName}`}
                                className={styles.rateName}
                            >
                                {linkedRateTitle(rate.rateRevision)}
                            </h3>
                        </div>
                        <UploadedDocumentsTable
                            documents={rate.rateRevision.formData.rateDocuments}
                            caption="Rate certification"
                            documentCategory="Rate certification"
                            multipleDocumentsAllowed={false}
                            isInitialSubmission
                            previousSubmissionDate={null}
                            hideDynamicFeedback
                        />
                        <UploadedDocumentsTable
                            documents={
                                rate.rateRevision.formData.supportingDocuments
                            }
                            caption="Rate supporting documents"
                            documentCategory="Rate supporting"
                            isSupportingDocuments
                            isInitialSubmission
                            previousSubmissionDate={null}
                            hideDynamicFeedback
                        />
                    </SectionCard>
                ) : (
                    <SectionCard
                        id={`ilos-external-rate-${rate.externalRate.id}`}
                        key={rate.externalRate.id}
                        data-testid="ilos-external-rate"
                    >
                        <div className={styles.rateNameContainer}>
                            <h3 className={styles.rateName}>
                                {externalRateTitle(
                                    contract.stateCode,
                                    rate.externalRate
                                )}
                            </h3>
                        </div>
                        <dl>
                            <MultiColumnGrid columns={2}>
                                <DataDetail
                                    id={`rateControlName-${index}`}
                                    label="Control name"
                                    children={
                                        rate.externalRate.rateControlName ||
                                        'Not provided'
                                    }
                                />
                                <DataDetail
                                    id={`externalRatingPeriod-${index}`}
                                    label="Rating period"
                                    explainMissingData={explainMissingData}
                                    children={formatRatingPeriod(
                                        rate.externalRate
                                    )}
                                />
                            </MultiColumnGrid>
                        </dl>
                    </SectionCard>
                )
            )}
        </SectionCard>
    )
}
