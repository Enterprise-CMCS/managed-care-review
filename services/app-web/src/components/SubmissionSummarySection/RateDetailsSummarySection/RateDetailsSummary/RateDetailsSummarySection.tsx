import React from 'react'
import {
    Rate,
    Contract,
    UnlockedContract,
    ContractRevision,
    Program,
    RateRevision,
    RateFormData,
    HealthPlanPackageStatus,
    ActuaryContact,
    RevisionDiffFragmentFragment,
} from '../../../../gen/gqlClient'
import { formatCalendarDate } from '@mc-review/dates'
import { featureFlags } from '@mc-review/common-code'
import {
    ActuaryCommunicationRecord,
    RateMedicaidPopulationsRecord,
    RateRevisionWithIsLinked,
    getIndexFromRevisionVersion,
    getLastContractSubmission,
    getPackageSubmissionAtIndex,
    getVisibleLatestRateRevisions,
} from '@mc-review/submissions'
import { hasCMSUserPermissions } from '@mc-review/helpers'
import { MultiColumnGrid } from '../../../MultiColumnGrid'
import { UploadedDocumentsTable } from '../..'
import { usePreviousSubmission } from '../../../../hooks'
import { GenericErrorPage } from '../../../../pages/Errors/GenericErrorPage'
import { SectionCard } from '../../../SectionCard'
import { useAuth } from '../../../../contexts/AuthContext'
import { useParams } from 'react-router-dom'
import { InfoTag, NewTag, ChangeTagType } from '../../../InfoTag'
import { useLDClient } from 'launchdarkly-react-client-sdk'
import { DocumentHeader } from '../../../DocumentHeader/DocumentHeader'
import {
    DataDetail,
    DataDetailCheckboxList,
    DataDetailMissingField,
    DataDetailContactField,
} from '../../../DataDetail'
import { SectionHeader } from '../../../SectionHeader'
import styles from '../../SubmissionSummarySection.module.scss'
import { NavLinkWithLogging } from '../../../TealiumLogging'
import { formattedProgramNames } from '../../../../formHelpers'
import {
    fieldChangeTag,
    changedListItemTags,
} from '../../revisionDiffTagHelpers'

export type RateDetailsSummarySectionProps = {
    contract: Contract | UnlockedContract
    contractRev?: ContractRevision
    rateRevisions?: RateRevisionWithIsLinked[]
    editNavigateTo?: string
    isCMSUser?: boolean
    submissionName: string
    statePrograms: Program[]
    onDocumentError?: (error: true) => void
    explainMissingData?: boolean
    revisionDiff?: RevisionDiffFragmentFragment // present only on the latest resubmission when tags should display
    headerText?: string // Section heading, defaults to 'Rate details'
    additionalRates?: React.ReactNode // Rates kept outside MC-Review (ILOS external rates), shown after the rates above
}

export type SharedRateCertDisplay = {
    packageId?: string
    packageName?: string
}
type PackageNameType = string
type PackageNamesLookupType = {
    [id: string]: {
        packageName: PackageNameType
        status: HealthPlanPackageStatus
    }
}

export const RateDetailsSummarySection = ({
    contract,
    contractRev,
    rateRevisions,
    editNavigateTo,
    statePrograms,
    onDocumentError,
    explainMissingData,
    revisionDiff,
    headerText = 'Rate details',
    additionalRates,
}: RateDetailsSummarySectionProps): React.ReactElement => {
    const { loggedInUser } = useAuth()
    const { revisionVersion } = useParams()
    const ldClient = useLDClient()
    const isSubmitted =
        contract.status === 'SUBMITTED' || contract.status === 'RESUBMITTED'
    const isCMSUser = hasCMSUserPermissions(loggedInUser)
    const isStateUser = loggedInUser?.role === 'STATE_USER'
    const isSubmittedOrCMSUser = isSubmitted || isCMSUser
    const isEditing = !isSubmittedOrCMSUser && editNavigateTo !== undefined
    const isPreviousSubmission = usePreviousSubmission()
    const isInitialSubmission = contract.packageSubmissions.length === 1
    const isDsnpEnabled = ldClient?.variation(
        featureFlags.DSNP.flag,
        featureFlags.DSNP.defaultValue
    )

    const rateRevs = rateRevisions
        ? rateRevisions
        : getVisibleLatestRateRevisions(contract, isEditing)

    const withdrawnRateRevisions: RateRevision[] =
        contract.withdrawnRates?.reduce((acc, rate) => {
            const latestRevision = rate.packageSubmissions?.[0].rateRevision
            if (rate.consolidatedStatus === 'WITHDRAWN' && latestRevision) {
                acc.push(latestRevision)
            }
            return acc
        }, [] as RateRevision[]) ?? []

    // Calculate last submitted data for document upload tables
    const lastSubmittedIndex = getIndexFromRevisionVersion(
        contract,
        Number(revisionVersion)
    )
    const lastSubmittedDate = isPreviousSubmission
        ? getPackageSubmissionAtIndex(contract, lastSubmittedIndex)?.submitInfo
              .updatedAt
        : (getLastContractSubmission(contract)?.submitInfo.updatedAt ?? null)
    const [packageNamesLookup] = React.useState<PackageNamesLookupType | null>(
        null
    )

    // For show deprecated shared rates across packages when the submission for historical data
    // if submission is being edited, don't show this UI
    const refreshPackagesWithSharedRateCert = (
        rateFormData: RateFormData
    ): SharedRateCertDisplay[] | undefined => {
        return rateFormData.packagesWithSharedRateCerts?.map(
            ({ packageId, packageName }) => {
                const refreshedName =
                    packageId &&
                    packageNamesLookup &&
                    packageNamesLookup[packageId]?.packageName

                return {
                    packageId,
                    packageName: refreshedName ?? `${packageName}`,
                }
            }
        )
    }

    const rateCapitationType = (rate: Rate | RateRevision) => {
        const rateFormData = getRateFormData(rate)
        if (!rateFormData) return <GenericErrorPage />
        return rateFormData.rateCapitationType
            ? rateFormData.rateCapitationType === 'RATE_CELL'
                ? 'Certification of capitation rates specific to each rate cell'
                : 'Certification of rate ranges of capitation rates per rate cell'
            : ''
    }

    const ratePrograms = (
        rate: Rate | RateRevision,
        useHistoricPrograms: boolean
    ) => {
        /* if we have rateProgramIDs, use them, otherwise use programIDs */
        let programIDs = [] as string[]
        const rateFormData = getRateFormData(rate)
        if (!rateFormData) return <GenericErrorPage />
        if (useHistoricPrograms) {
            programIDs = rateFormData.deprecatedRateProgramIDs
        } else if (
            rateFormData.rateProgramIDs &&
            rateFormData.rateProgramIDs.length > 0
        ) {
            programIDs = rateFormData.rateProgramIDs
        }
        return programIDs
            ? formattedProgramNames(statePrograms, programIDs)
            : undefined
    }

    const rateCertificationType = (rate: Rate | RateRevision) => {
        const rateFormData = getRateFormData(rate)
        if (!rateFormData) return <GenericErrorPage />
        if (rateFormData.rateType === 'AMENDMENT') {
            return 'Amendment to prior rate certification'
        }
        if (rateFormData.rateType === 'NEW') {
            return 'New rate certification'
        }
    }

    const formatDatePeriod = (
        startDate: string | null | undefined,
        endDate: string | null | undefined
    ): string | undefined => {
        if (!startDate || !endDate) {
            return undefined
        }
        return `${formatCalendarDate(startDate, 'UTC')} to ${formatCalendarDate(endDate, 'UTC')}`
    }

    const getRateFormData = (rate: Rate | RateRevision): RateFormData => {
        const isRateRev = 'formData' in rate
        if (!isRateRev) {
            // TODO: make this support an unlocked child rate.
            if (rate.status === 'DRAFT') {
                return rate.draftRevision!.formData
            } else {
                return rate.revisions[0]?.formData
            }
        } else {
            return rate.formData
        }
    }

    const validateActuary = (actuary: ActuaryContact): boolean => {
        return !(!actuary?.name || !actuary?.email)
    }

    const noRatesMessage = () => {
        if (isStateUser) {
            return isSubmitted
                ? 'You must contact your CMS point of contact and request an unlock.'
                : 'You must add a rate certification before you can resubmit.'
        }

        if (isCMSUser) {
            return 'You must unlock the submission so the state can add a rate certification.'
        }

        return 'CMS must unlock the submission so the state can add a rate certification.'
    }

    const rateCertificationNameHeader = (
        rateId: string,
        rateCertificationName: string | null | undefined
    ): React.ReactElement | string => {
        const nameDisplay = rateCertificationName ?? ''

        if (!isStateUser) {
            return (
                <NavLinkWithLogging to={`/rates/${rateId}`}>
                    {nameDisplay}
                </NavLinkWithLogging>
            )
        }

        return nameDisplay
    }

    return (
        <SectionCard id="rateDetails" className={styles.summarySection}>
            <SectionHeader
                header={headerText}
                editNavigateTo={editNavigateTo}
                hideBorderTop
                hideBorderBottom
                headingLevel="h2"
            />
            {rateRevs && rateRevs.length > 0
                ? rateRevs.map((rateRev) => {
                      const rateFormData = getRateFormData(rateRev)
                      // Revision-history tags: added rates get one NEW tag at the
                      // top per design; revised rates get per-field tags.
                      const isAddedRate = revisionDiff?.rateChanges.added.some(
                          (addedRate) => addedRate.rateID === rateRev.rateID
                      )
                      const revisedRate =
                          revisionDiff?.rateChanges.revised.find(
                              (revised) => revised.rateID === rateRev.rateID
                          )
                      const rateFieldChanges = revisedRate?.fieldChanges
                      const rateDocumentDiffFor = (listChanges?: {
                          added: string[]
                          removed: string[]
                      }) =>
                          revisionDiff && listChanges ? listChanges : undefined
                      const actuaryChangeTag = (
                          changes:
                              | RevisionDiffFragmentFragment['rateChanges']['revised'][number]['certifyingActuaryContactChanges']
                              | undefined,
                          index: number
                      ): ChangeTagType | undefined => {
                          const change = changes?.find(
                              (actuaryChange) => actuaryChange.index === index
                          )
                          if (!change) return undefined
                          return change.changeType === 'ADDED'
                              ? 'NEW'
                              : 'UPDATED'
                      }
                      const hasDeprecatedRatePrograms =
                          rateFormData.deprecatedRateProgramIDs.length > 0
                      const hasNoRatePrograms =
                          rateFormData.rateProgramIDs.length === 0
                      const isLinkedRate = rateRev.isLinked
                      const medicaidPopulations =
                          (rateFormData.rateMedicaidPopulations ??
                              []) as string[]
                      const contractIsDsnp =
                          (contractRev?.formData?.dsnpContract ??
                              contract.draftRevision?.formData?.dsnpContract ??
                              contract.packageSubmissions[0]?.contractRevision
                                  ?.formData?.dsnpContract) === true
                      const rateDocumentCount =
                          rateFormData.supportingDocuments &&
                          rateFormData.rateDocuments &&
                          rateFormData.supportingDocuments.length +
                              rateFormData.rateDocuments.length
                      const documentZipPackage = rateRev?.documentZipPackages
                          ? rateRev.documentZipPackages
                          : undefined
                      /**
                    Rate programs switched in summer 2024. We still show deprecated program field values when
                    - there's no new field values present and CMS user is viewing
                    - theres no new field values present and contract is locked and state user viewing
                    - theres no new field values present and the contract unlocked and the rate being displayed as a linked rate

                    otherwise use new fields values going forward
                    **/

                      const showLegacyRatePrograms =
                          hasDeprecatedRatePrograms &&
                          hasNoRatePrograms &&
                          (isSubmittedOrCMSUser || isLinkedRate)

                      return (
                          <SectionCard
                              id={`rate-details-${rateRev.id}`}
                              key={rateRev.id}
                          >
                              {isAddedRate && (
                                  <div>
                                      <NewTag />
                                  </div>
                              )}
                              <div className={styles.rateNameContainer}>
                                  <h3
                                      aria-label={`Rate ID: ${rateFormData.rateCertificationName}`}
                                      className={styles.rateName}
                                  >
                                      {rateCertificationNameHeader(
                                          rateRev.rateID,
                                          rateFormData.rateCertificationName
                                      )}
                                  </h3>
                              </div>
                              <dl>
                                  <MultiColumnGrid columns={2}>
                                      {showLegacyRatePrograms ? (
                                          <DataDetail
                                              id="historicRatePrograms"
                                              label="Programs this rate certification covers"
                                              explainMissingData={
                                                  false // this is a deprecated field, we never need to explain if its missing
                                              }
                                              children={ratePrograms(
                                                  rateRev,
                                                  true
                                              )}
                                          />
                                      ) : (
                                          <DataDetail
                                              id="ratePrograms"
                                              label="Rates this rate certification covers"
                                              changeTag={fieldChangeTag(
                                                  rateFieldChanges,
                                                  'rateProgramIDs'
                                              )}
                                              explainMissingData={
                                                  isLinkedRate
                                                      ? false
                                                      : explainMissingData
                                              }
                                              children={ratePrograms(
                                                  rateRev,
                                                  false
                                              )}
                                          />
                                      )}
                                      {isDsnpEnabled && contractIsDsnp && (
                                          <DataDetail
                                              id="medicaidPop"
                                              label="Medicaid populations included in this rate certification"
                                              explainMissingData={
                                                  isLinkedRate
                                                      ? false
                                                      : explainMissingData &&
                                                        rateRev.formData
                                                            .rateMedicaidPopulations
                                                            ?.length === 0
                                              }
                                              children={
                                                  <DataDetailCheckboxList
                                                      list={medicaidPopulations}
                                                      dict={
                                                          RateMedicaidPopulationsRecord
                                                      }
                                                      itemTags={changedListItemTags(
                                                          rateFieldChanges,
                                                          'rateMedicaidPopulations'
                                                      )}
                                                      displayEmptyList={
                                                          !explainMissingData
                                                      }
                                                  />
                                              }
                                          />
                                      )}
                                      <DataDetail
                                          id="rateType"
                                          changeTag={fieldChangeTag(
                                              rateFieldChanges,
                                              'rateType'
                                          )}
                                          label="Rate certification type"
                                          explainMissingData={
                                              isLinkedRate
                                                  ? false
                                                  : explainMissingData
                                          }
                                          children={rateCertificationType(
                                              rateRev
                                          )}
                                      />
                                  </MultiColumnGrid>
                                  <MultiColumnGrid columns={2}>
                                      <DataDetail
                                          id="ratingPeriod"
                                          changeTag={
                                              fieldChangeTag(
                                                  rateFieldChanges,
                                                  'rateDateStart'
                                              ) ??
                                              fieldChangeTag(
                                                  rateFieldChanges,
                                                  'rateDateEnd'
                                              )
                                          }
                                          label={
                                              rateFormData.rateType ===
                                              'AMENDMENT'
                                                  ? 'Rating period of original rate certification'
                                                  : 'Rating period'
                                          }
                                          explainMissingData={
                                              isLinkedRate
                                                  ? false
                                                  : explainMissingData
                                          }
                                          children={formatDatePeriod(
                                              rateFormData.rateDateStart,
                                              rateFormData.rateDateEnd
                                          )}
                                      />
                                      <DataDetail
                                          id="dateCertified"
                                          changeTag={fieldChangeTag(
                                              rateFieldChanges,
                                              'rateDateCertified'
                                          )}
                                          label={
                                              rateFormData.amendmentEffectiveDateStart
                                                  ? 'Date certified for rate amendment'
                                                  : 'Date certified'
                                          }
                                          explainMissingData={
                                              isLinkedRate
                                                  ? false
                                                  : explainMissingData
                                          }
                                          children={formatCalendarDate(
                                              rateFormData.rateDateCertified,
                                              'UTC'
                                          )}
                                      />
                                      {rateFormData.rateType === 'AMENDMENT' ? (
                                          <DataDetail
                                              id="effectiveRatingPeriod"
                                              changeTag={
                                                  fieldChangeTag(
                                                      rateFieldChanges,
                                                      'amendmentEffectiveDateStart'
                                                  ) ??
                                                  fieldChangeTag(
                                                      rateFieldChanges,
                                                      'amendmentEffectiveDateEnd'
                                                  )
                                              }
                                              label="Rate amendment effective dates"
                                              explainMissingData={
                                                  isLinkedRate
                                                      ? false
                                                      : explainMissingData
                                              }
                                              children={formatDatePeriod(
                                                  rateFormData.amendmentEffectiveDateStart,
                                                  rateFormData.amendmentEffectiveDateEnd
                                              )}
                                          />
                                      ) : null}
                                      <DataDetail
                                          id="rateCapitationType"
                                          changeTag={fieldChangeTag(
                                              rateFieldChanges,
                                              'rateCapitationType'
                                          )}
                                          label="Does the actuary certify capitation rates specific to each rate cell or a rate range?"
                                          explainMissingData={
                                              isLinkedRate
                                                  ? false
                                                  : explainMissingData
                                          }
                                          children={rateCapitationType(rateRev)}
                                      />
                                      <DataDetail
                                          id="certifyingActuary"
                                          label="Certifying actuary"
                                          changeTag={actuaryChangeTag(
                                              revisedRate?.certifyingActuaryContactChanges,
                                              0
                                          )}
                                          changeTagPlacement="label"
                                          explainMissingData={
                                              isLinkedRate
                                                  ? false
                                                  : explainMissingData
                                          }
                                          children={
                                              validateActuary(
                                                  rateFormData
                                                      .certifyingActuaryContacts[0]
                                              ) && (
                                                  <DataDetailContactField
                                                      contact={
                                                          rateFormData
                                                              .certifyingActuaryContacts[0]
                                                      }
                                                  />
                                              )
                                          }
                                      />
                                      {rateFormData.addtlActuaryContacts.map(
                                          (contact, addtlContactIndex) => (
                                              <DataDetail
                                                  key={`addtlCertifyingActuary-${addtlContactIndex}`}
                                                  id={`addtlCertifyingActuary-${addtlContactIndex}`}
                                                  label="Certifying actuary"
                                                  changeTag={actuaryChangeTag(
                                                      revisedRate?.addtlActuaryContactChanges,
                                                      addtlContactIndex
                                                  )}
                                                  changeTagPlacement="label"
                                                  explainMissingData={
                                                      isLinkedRate
                                                          ? false
                                                          : explainMissingData
                                                  }
                                                  children={
                                                      validateActuary(
                                                          contact
                                                      ) && (
                                                          <DataDetailContactField
                                                              contact={contact}
                                                          />
                                                      )
                                                  }
                                              />
                                          )
                                      )}
                                  </MultiColumnGrid>
                                  <MultiColumnGrid columns={1}>
                                      <DataDetail
                                          id="communicationPreference"
                                          changeTag={fieldChangeTag(
                                              rateFieldChanges,
                                              'actuaryCommunicationPreference'
                                          )}
                                          label="Actuaries’ communication preference"
                                          children={
                                              rateFormData.actuaryCommunicationPreference &&
                                              ActuaryCommunicationRecord[
                                                  rateFormData
                                                      .actuaryCommunicationPreference
                                              ]
                                          }
                                          explainMissingData={
                                              isLinkedRate
                                                  ? false
                                                  : explainMissingData
                                          }
                                      />
                                  </MultiColumnGrid>
                              </dl>
                              <DocumentHeader
                                  type={'RATE'}
                                  documentZipPackages={documentZipPackage}
                                  documentCount={rateDocumentCount}
                                  onDocumentError={onDocumentError}
                                  removeTopBorder
                                  renderZipLink={
                                      !!(
                                          isSubmittedOrCMSUser &&
                                          !isPreviousSubmission &&
                                          !editNavigateTo
                                      )
                                  }
                              />
                              {rateFormData.rateDocuments && (
                                  <UploadedDocumentsTable
                                      documents={rateFormData.rateDocuments}
                                      packagesWithSharedRateCerts={
                                          isEditing
                                              ? undefined
                                              : refreshPackagesWithSharedRateCert(
                                                    rateFormData
                                                )
                                      }
                                      multipleDocumentsAllowed={false}
                                      caption="Rate certification"
                                      documentDiff={rateDocumentDiffFor(
                                          revisedRate?.rateDocuments
                                      )}
                                      documentCategory="Rate certification"
                                      isInitialSubmission={isInitialSubmission}
                                      previousSubmissionDate={
                                          isInitialSubmission && isCMSUser
                                              ? undefined
                                              : lastSubmittedDate
                                      }
                                      hideDynamicFeedback={isSubmittedOrCMSUser}
                                  />
                              )}
                              {rateFormData.supportingDocuments && (
                                  <UploadedDocumentsTable
                                      documents={
                                          rateFormData.supportingDocuments
                                      }
                                      isInitialSubmission={isInitialSubmission}
                                      previousSubmissionDate={
                                          isInitialSubmission && isCMSUser
                                              ? undefined
                                              : lastSubmittedDate
                                      }
                                      packagesWithSharedRateCerts={
                                          isEditing
                                              ? undefined
                                              : refreshPackagesWithSharedRateCert(
                                                    rateFormData
                                                )
                                      }
                                      caption="Rate supporting documents"
                                      documentDiff={rateDocumentDiffFor(
                                          revisedRate?.supportingRateDocuments
                                      )}
                                      documentCategory="Rate-supporting"
                                      isSupportingDocuments
                                      hideDynamicFeedback={isSubmittedOrCMSUser}
                                  />
                              )}
                          </SectionCard>
                      )
                  })
                : !additionalRates &&
                  (isSubmitted || isStateUser) && (
                      <DataDetailMissingField requiredText={noRatesMessage()} />
                  )}
            {additionalRates}
            {withdrawnRateRevisions.length > 0 &&
                withdrawnRateRevisions.map((rateRev) => (
                    <SectionCard
                        className={styles.summarySection}
                        id={`withdrawn-rate-${rateRev.id}`}
                        key={rateRev.id}
                    >
                        <h3
                            aria-label={`Rate ID: ${rateRev.formData.rateCertificationName}`}
                            className={styles.rateNameWithdrawn}
                        >
                            <InfoTag color="gray">WITHDRAWN</InfoTag> <br />
                            {rateCertificationNameHeader(
                                rateRev.rateID,
                                rateRev.formData.rateCertificationName
                            )}
                        </h3>
                    </SectionCard>
                ))}
        </SectionCard>
    )
}
