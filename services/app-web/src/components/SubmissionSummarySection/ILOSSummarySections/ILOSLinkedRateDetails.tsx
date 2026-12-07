import React from 'react'
import { formatCalendarDate } from '@mc-review/dates'
import {
    ActuaryCommunicationRecord,
    RateRevisionWithIsLinked,
} from '@mc-review/submissions'
import { ActuaryContact, Program } from '../../../gen/gqlClient'
import { DataDetail, DataDetailContactField } from '../../DataDetail'
import { DocumentHeader } from '../../DocumentHeader/DocumentHeader'
import { MultiColumnGrid } from '../../MultiColumnGrid'
import { SectionCard } from '../../SectionCard'
import { NavLinkWithLogging } from '../../TealiumLogging'
import { formattedProgramNames } from '../../../formHelpers'
import { UploadedDocumentsTable } from '../UploadedDocumentsTable'
import styles from '../SubmissionSummarySection.module.scss'

export type ILOSLinkedRateDetailsProps = {
    rateRevision: RateRevisionWithIsLinked
    statePrograms: Program[]
    linkTitle: boolean // CMS users link to the rate summary; state users have no access to it
    renderZipLink: boolean
}

const formatDatePeriod = (
    startDate: Date | null | undefined,
    endDate: Date | null | undefined
): string | undefined =>
    startDate && endDate
        ? `${formatCalendarDate(startDate, 'UTC')} to ${formatCalendarDate(endDate, 'UTC')}`
        : undefined

const hasActuaryDetails = (actuary?: ActuaryContact): boolean =>
    !!(actuary?.name && actuary?.email)

/**
 * A rate associated with an ILOS submission, shown with the same fields and
 * documents as a rate on a health plan submission (RateDetailsSummarySection).
 *
 * The rate was submitted elsewhere and can't be edited from the ILOS form, so
 * like linked rates on health plan submissions it never asks for missing data
 * and shows no revision change tags.
 */
export const ILOSLinkedRateDetails = ({
    rateRevision,
    statePrograms,
    linkTitle,
    renderZipLink,
}: ILOSLinkedRateDetailsProps): React.ReactElement => {
    const formData = rateRevision.formData
    const name = formData.rateCertificationName ?? ''
    const isAmendment = formData.rateType === 'AMENDMENT'

    // Rate programs changed in summer 2024: older rates only have the
    // deprecated program field, so show that when there are no current ones
    const showLegacyPrograms =
        formData.rateProgramIDs.length === 0 &&
        formData.deprecatedRateProgramIDs.length > 0

    const rateCertificationType =
        formData.rateType === 'AMENDMENT'
            ? 'Amendment to prior rate certification'
            : formData.rateType === 'NEW'
              ? 'New rate certification'
              : undefined

    const rateCapitationType = formData.rateCapitationType
        ? formData.rateCapitationType === 'RATE_CELL'
            ? 'Certification of capitation rates specific to each rate cell'
            : 'Certification of rate ranges of capitation rates per rate cell'
        : undefined

    const rateDocumentCount =
        formData.rateDocuments.length + formData.supportingDocuments.length

    return (
        <SectionCard
            id={`rate-details-${rateRevision.id}`}
            data-testid="ilos-linked-rate"
        >
            <div className={styles.rateNameContainer}>
                <h3 aria-label={`Rate ID: ${name}`} className={styles.rateName}>
                    {linkTitle ? (
                        <NavLinkWithLogging
                            to={`/rates/${rateRevision.rateID}`}
                        >
                            {name}
                        </NavLinkWithLogging>
                    ) : (
                        name
                    )}
                </h3>
            </div>
            <dl>
                <MultiColumnGrid columns={2}>
                    <DataDetail
                        id={
                            showLegacyPrograms
                                ? 'historicRatePrograms'
                                : 'ratePrograms'
                        }
                        label={
                            showLegacyPrograms
                                ? 'Programs this rate certification covers'
                                : 'Rates this rate certification covers'
                        }
                        children={formattedProgramNames(
                            statePrograms,
                            showLegacyPrograms
                                ? formData.deprecatedRateProgramIDs
                                : formData.rateProgramIDs
                        )}
                    />
                    <DataDetail
                        id="rateType"
                        label="Rate certification type"
                        children={rateCertificationType}
                    />
                </MultiColumnGrid>
                <MultiColumnGrid columns={2}>
                    <DataDetail
                        id="ratingPeriod"
                        label={
                            isAmendment
                                ? 'Rating period of original rate certification'
                                : 'Rating period'
                        }
                        children={formatDatePeriod(
                            formData.rateDateStart,
                            formData.rateDateEnd
                        )}
                    />
                    <DataDetail
                        id="dateCertified"
                        label={
                            formData.amendmentEffectiveDateStart
                                ? 'Date certified for rate amendment'
                                : 'Date certified'
                        }
                        children={
                            formData.rateDateCertified
                                ? formatCalendarDate(
                                      formData.rateDateCertified,
                                      'UTC'
                                  )
                                : undefined
                        }
                    />
                    {isAmendment && (
                        <DataDetail
                            id="effectiveRatingPeriod"
                            label="Rate amendment effective dates"
                            children={formatDatePeriod(
                                formData.amendmentEffectiveDateStart,
                                formData.amendmentEffectiveDateEnd
                            )}
                        />
                    )}
                    <DataDetail
                        id="rateCapitationType"
                        label="Does the actuary certify capitation rates specific to each rate cell or a rate range?"
                        children={rateCapitationType}
                    />
                    <DataDetail
                        id="certifyingActuary"
                        label="Certifying actuary"
                        children={
                            hasActuaryDetails(
                                formData.certifyingActuaryContacts[0]
                            ) && (
                                <DataDetailContactField
                                    contact={
                                        formData.certifyingActuaryContacts[0]
                                    }
                                />
                            )
                        }
                    />
                    {formData.addtlActuaryContacts.map((contact, index) => (
                        <DataDetail
                            key={`addtlCertifyingActuary-${index}`}
                            id={`addtlCertifyingActuary-${index}`}
                            label="Certifying actuary"
                            children={
                                hasActuaryDetails(contact) && (
                                    <DataDetailContactField contact={contact} />
                                )
                            }
                        />
                    ))}
                </MultiColumnGrid>
                <MultiColumnGrid columns={1}>
                    <DataDetail
                        id="communicationPreference"
                        label="Actuaries’ communication preference"
                        children={
                            formData.actuaryCommunicationPreference &&
                            ActuaryCommunicationRecord[
                                formData.actuaryCommunicationPreference
                            ]
                        }
                    />
                </MultiColumnGrid>
            </dl>
            <DocumentHeader
                type="RATE"
                documentZipPackages={
                    rateRevision.documentZipPackages ?? undefined
                }
                documentCount={rateDocumentCount}
                removeTopBorder
                renderZipLink={renderZipLink}
            />
            <UploadedDocumentsTable
                documents={formData.rateDocuments}
                caption="Rate certification"
                documentCategory="Rate certification"
                multipleDocumentsAllowed={false}
                isInitialSubmission
                previousSubmissionDate={null}
                hideDynamicFeedback
            />
            <UploadedDocumentsTable
                documents={formData.supportingDocuments}
                caption="Rate supporting documents"
                documentCategory="Rate supporting"
                isSupportingDocuments
                isInitialSubmission
                previousSubmissionDate={null}
                hideDynamicFeedback
            />
        </SectionCard>
    )
}
