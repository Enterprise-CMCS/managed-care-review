import React, { useEffect, useRef, useState } from 'react'
import { Fieldset, Form as UswdsForm } from '@trussworks/react-uswds'
import { FieldArray, FieldArrayRenderProps, Formik, FormikErrors } from 'formik'
import { generatePath, useNavigate } from 'react-router-dom'

import styles from '../../StateSubmissionForm.module.scss'
import {
    ButtonWithLogging,
    DynamicStepIndicator,
    ErrorSummary,
    FormNotificationContainer,
    SectionCard,
    PageActions,
} from '../../../../components'
import { RateDetailsFormSchema } from './RateDetailsSchema'

import { useS3 } from '../../../../contexts/S3Context'
import {
    FileItemT,
    hasNoFileErrors,
    hasNoLoadingFiles,
    isLoadingOrHasFileErrors,
} from '../../../../components/FileUpload'
import { RouteT, RoutesRecord } from '@mc-review/constants'
import { activeFormPages } from '../../submissionUtils'
import {
    HealthPlanPackageStatus,
    Rate,
    RateRevision,
    FetchContractDocument,
    FetchRateDocument,
    SubmitRateDocument,
    UpdateDraftContractRatesDocument,
} from '../../../../gen/gqlClient'
import { SingleRateFormFields } from './SingleRateFormFields'
import { useFocus, useRouteParams } from '../../../../hooks'
import { useErrorSummary } from '../../../../hooks/useErrorSummary'
import { useAuth } from '../../../../contexts/AuthContext'
import {
    ErrorOrLoadingPage,
    handleAndReturnErrorState,
    PageBannerAlerts,
} from '../../SharedSubmissionComponents'
import { featureFlags } from '@mc-review/common-code'
import { useLDClient } from 'launchdarkly-react-client-sdk'
import { recordJSException } from '@mc-review/otel'
import {
    convertGQLRateToRateForm,
    convertRateFormToGQLRateFormData,
    generateUpdatedRates,
} from './rateDetailsHelpers'
import { LinkYourRates } from '../../../LinkYourRates/LinkYourRates'
import { LinkedRateSummary } from './LinkedRateSummary'
import { usePage } from '../../../../contexts/PageContext'
import { InfoTag } from '../../../../components'
import { useFocusOnRender } from '../../../../hooks/useFocusOnRender'
import type { ErrorLike } from '@apollo/client'
import { useMutation, useQuery } from '@apollo/client/react'
import { AccessibleAlertBanner } from '../../../../components/Banner/AccessibleAlertBanner/AccessibleAlertBanner'

export type FormikRateForm = {
    formKey: string // stable within the form, even before a rate has a server ID
    id?: string // no id if its a new rate
    status?: HealthPlanPackageStatus // need to track status to know if this is a direct child or linked rate
    rateCertificationName?: string // need to know rate name if this rate is a linked rate
    rateType: RateRevision['formData']['rateType']
    rateCapitationType: RateRevision['formData']['rateCapitationType']
    rateDateStart: string
    rateDateEnd: string
    rateDateCertified: string
    effectiveDateStart: string
    effectiveDateEnd: string
    rateProgramIDs: RateRevision['formData']['rateProgramIDs']
    rateDocuments: FileItemT[]
    linkedRateDocuments: RateRevision['formData']['rateDocuments']
    supportingDocuments: FileItemT[]
    rateMedicaidPopulations?: RateRevision['formData']['rateMedicaidPopulations']
    actuaryContacts: RateRevision['formData']['certifyingActuaryContacts']
    addtlActuaryContacts: RateRevision['formData']['addtlActuaryContacts']
    actuaryCommunicationPreference: RateRevision['formData']['actuaryCommunicationPreference']
    packagesWithSharedRateCerts: RateRevision['formData']['packagesWithSharedRateCerts']
    ratePreviouslySubmitted?: 'YES' | 'NO'
    initiallySubmittedAt?: Date
    linkRateSelect?: string
}

// We have a list of rates to enable multi-rate behavior
export type RateDetailFormConfig = {
    rateForms: FormikRateForm[]
}

type RateDetailsProps = {
    type: 'SINGLE' | 'MULTI'
    showValidations?: boolean
}
const RateDetails = ({
    showValidations = false,
    type,
}: RateDetailsProps): React.ReactElement => {
    const navigate = useNavigate()
    const { getKey } = useS3()
    const displayAsStandaloneRate = type === 'SINGLE'
    const { loggedInUser } = useAuth()
    const ldClient = useLDClient()
    const { updateActiveMainContent } = usePage()

    const useEditUnlockRate = ldClient?.variation(
        featureFlags.RATE_EDIT_UNLOCK.flag,
        featureFlags.RATE_EDIT_UNLOCK.defaultValue
    )

    const hideSupportingDocs = ldClient?.variation(
        featureFlags.HIDE_SUPPORTING_DOCS_PAGE.flag,
        featureFlags.HIDE_SUPPORTING_DOCS_PAGE.defaultValue
    )

    const showProcurementAttestation = ldClient?.variation(
        featureFlags.PROCUREMENT_ATTESTATION.flag,
        featureFlags.PROCUREMENT_ATTESTATION.defaultValue
    )

    const dsnpEnabled = ldClient?.variation(
        featureFlags.DSNP.flag,
        featureFlags.DSNP.defaultValue
    )

    const showNewContactNameFields = ldClient?.variation(
        featureFlags.CONTACT_MODEL_UPDATE.flag,
        featureFlags.CONTACT_MODEL_UPDATE.defaultValue
    )

    const [showAPIErrorBanner, setShowAPIErrorBanner] = useState<
        boolean | string
    >(false) // string is a custom error message, defaults to generic message when true
    const [draftSaved, setDraftSaved] = useState(false)
    const [draftSaveWarning, setDraftSaveWarning] = useState<string>()
    const savedCertificateRows = useRef(new Set<string>())
    useFocusOnRender(draftSaved, '[data-testid="saveAsDraftSuccessBanner"]')

    // Form validation
    const [shouldValidate, setShouldValidate] = useState(showValidations)

    const { setFocusErrorSummaryHeading, errorSummaryHeadingRef } =
        useErrorSummary()

    // Multi-rates state management
    const [focusNewRate, setFocusNewRate] = useState(false)
    const [rateSummaryLoading, setRateSummaryLoading] = useState<
        boolean | undefined
    >(undefined)
    const [rateSummaryError, setRateSummaryError] = useState<
        ErrorLike | undefined
    >(undefined)

    const newRateNameRef = React.useRef<HTMLElement | null>(null)
    const [newRateButtonRef, setNewRateButtonFocus] = useFocus() // This ref.current is always the same element
    const { id, contractSubmissionType } = useRouteParams()

    // API requests
    const {
        data: fetchContractData,
        loading: fetchContractLoading,
        error: fetchContractError,
    } = useQuery(FetchContractDocument, {
        variables: {
            input: {
                contractID: id ?? 'unknown-contract',
            },
        },
        skip: displayAsStandaloneRate,
    })

    const {
        data: fetchRateData,
        loading: fetchRateLoading,
        error: fetchRateError,
    } = useQuery(FetchRateDocument, {
        variables: {
            input: {
                rateID: id ?? 'unknown-rate',
            },
        },
        skip: !displayAsStandaloneRate,
    })

    useEffect(() => {
        if (focusNewRate) {
            newRateNameRef?.current?.focus()
            setFocusNewRate(false)
            newRateNameRef.current = null
        }
    }, [focusNewRate])

    // Set up data for form. Either based on contract API (for multi rate) or rates API (for edit and submit of standalone rate)
    const contract = fetchContractData?.fetchContract.contract
    const contractDraftRevision = contract?.draftRevision
    const ratesFromContract = contract?.draftRates
    const initialRequestLoading = fetchContractLoading || fetchRateLoading
    const initialRequestError = fetchContractError || fetchRateError
    const withdrawnRateRevisions: RateRevision[] =
        contract?.withdrawnRates?.reduce((acc, rate) => {
            const latestRevision = rate.packageSubmissions?.[0].rateRevision
            if (rate.consolidatedStatus === 'WITHDRAWN' && latestRevision) {
                acc.push(latestRevision)
            }
            return acc
        }, [] as RateRevision[]) ?? []
    const activeMainContentId = 'rateDetailsMainContent'

    // Set the active main content to focus when click the Skip to main content button.
    useEffect(() => {
        updateActiveMainContent(activeMainContentId)
    }, [activeMainContentId, updateActiveMainContent])

    const [updateDraftContractRates] = useMutation(
        UpdateDraftContractRatesDocument
    )
    const [submitRate] = useMutation(SubmitRateDocument)
    const isDSNP = contract?.draftRevision?.formData?.dsnpContract === true

    const nextFormPage: RouteT =
        showProcurementAttestation &&
        contract?.draftRevision?.formData?.contractType === 'BASE'
            ? 'SUBMISSIONS_ATTESTATIONS'
            : 'SUBMISSIONS_CONTACTS'
    const rateDetailsFormSchema = RateDetailsFormSchema(
        {
            'rate-edit-unlock': useEditUnlockRate,
            dsnp: dsnpEnabled,
            [featureFlags.CONTACT_MODEL_UPDATE.flag]: showNewContactNameFields,
        },
        !displayAsStandaloneRate,
        isDSNP
    )
    // Set up initial rate form values for Formik
    const initialRates: Rate[] = React.useMemo(
        () =>
            // if contract rates exist, use those (relevant for multi rate forms)
            ratesFromContract ??
            // if standalone rates exist, use those (for a standalone rate edits)
            (fetchRateData?.fetchRate.rate && [
                fetchRateData?.fetchRate.rate,
            ]) ??
            [],
        [ratesFromContract, fetchRateData]
    )

    const initialRateForm: FormikRateForm[] =
        initialRates.length > 0
            ? initialRates.map((rate) =>
                  convertGQLRateToRateForm(getKey, rate, contract?.id)
              )
            : [convertGQLRateToRateForm(getKey)]

    const initialValues: RateDetailFormConfig = {
        rateForms: initialRateForm,
    }

    // Display any full page interim state resulting from the initial fetch API requests
    if (initialRequestLoading) {
        return <ErrorOrLoadingPage state="LOADING" />
    }

    if (initialRequestError) {
        return (
            <ErrorOrLoadingPage
                state={handleAndReturnErrorState(initialRequestError)}
            />
        )
    }
    // Redirect if in standalone rate workflow and rate not editable
    if (displayAsStandaloneRate && initialRates[0].status !== 'UNLOCKED') {
        navigate(`/rates/${id}`)
    }

    const handlePageAction = async (
        rateForms: FormikRateForm[],
        setSubmitting: (isSubmitting: boolean) => void, // formik setSubmitting
        options: {
            type: 'SAVE_AS_DRAFT' | 'CANCEL' | 'CONTINUE'
            redirectPath?: RouteT
        }
    ) => {
        setShowAPIErrorBanner(false)
        const dsnpPopulated =
            contract?.draftRevision?.formData?.dsnpContract != null &&
            contract?.draftRevision?.formData?.dsnpContract
        setDraftSaveWarning(undefined)
        if (options.type === 'SAVE_AS_DRAFT') {
            setDraftSaved(false)
            const filesStillLoading = rateForms.some(
                ({ rateDocuments, supportingDocuments }) =>
                    !hasNoLoadingFiles(rateDocuments) ||
                    !hasNoLoadingFiles(supportingDocuments)
            )
            if (filesStillLoading) {
                setDraftSaveWarning(
                    'Wait for rate documents to finish uploading and scanning, then save again.'
                )
                return
            }

            // A single-file upload replaces the saved certificate in the form.
            // Do not send an empty document list when that replacement failed.
            const hasFailedReplacement = rateForms.some(
                ({ formKey, id, rateDocuments }) =>
                    !hasNoFileErrors(
                        rateDocuments.filter(({ file }) => file)
                    ) &&
                    (savedCertificateRows.current.has(formKey) ||
                        initialRates.some(
                            (rate) =>
                                rate.id === id &&
                                !!rate.draftRevision?.formData.rateDocuments
                                    .length
                        ))
            )
            if (hasFailedReplacement) {
                setDraftSaveWarning(
                    'Retry or replace the failed rate certificate upload. To save without a certificate, remove the failed file first.'
                )
                return
            }
        }
        if (options.type === 'CONTINUE') {
            const fileErrorsNeedAttention = rateForms.some((rateForm) =>
                isLoadingOrHasFileErrors(
                    rateForm.supportingDocuments.concat(rateForm.rateDocuments)
                )
            )

            if (fileErrorsNeedAttention) {
                // make inline field errors visible so user can correct documents, direct user focus to errors, and manually exit formik submit
                setShouldValidate(true)
                setFocusErrorSummaryHeading(true)
                setSubmitting(false)
                return
            }
        }

        if (displayAsStandaloneRate && options.type === 'CONTINUE') {
            try {
                await submitRate({
                    variables: {
                        input: {
                            rateID: id ?? 'no-id',
                            formData: convertRateFormToGQLRateFormData(
                                rateForms[0],
                                dsnpPopulated
                            ), // only grab the first rate in the array for standalone rate submission
                        },
                    },
                    fetchPolicy: 'network-only',
                })

                if (options.redirectPath) {
                    navigate(
                        generatePath(RoutesRecord[options.redirectPath], {
                            id,
                            contractSubmissionType,
                        })
                    )
                }
            } catch (err) {
                recordJSException(
                    `RateDetails: Apollo error reported. Error message: Failed to create form data ${err}`
                )
                setShowAPIErrorBanner(true)
            } finally {
                setSubmitting(false)
            }
        } else if (
            !displayAsStandaloneRate &&
            (options.type === 'CONTINUE' || options.type === 'SAVE_AS_DRAFT')
        ) {
            setSubmitting(true)
            try {
                if (!contractDraftRevision) {
                    throw new Error('Missing draft revision when saving rates')
                }
                const formattedRateForms = rateForms.filter((rate) => {
                    if (rate.ratePreviouslySubmitted === 'YES') {
                        return rate.id
                    } else {
                        return rate
                    }
                })
                const updatedRates = generateUpdatedRates(
                    formattedRateForms,
                    dsnpPopulated
                )
                await updateDraftContractRates({
                    variables: {
                        input: {
                            contractID: id ?? 'no-id',
                            lastSeenUpdatedAt: contractDraftRevision.updatedAt,
                            updatedRates,
                        },
                    },
                    fetchPolicy: 'network-only',
                })
                // Formik keeps the form open after saving, so new rows may not
                // have a server ID in the form yet. Track what this save wrote
                // using the same row keys that keep uploads mounted.
                savedCertificateRows.current = new Set(
                    formattedRateForms.flatMap(({ formKey }, index) =>
                        updatedRates[index].formData?.rateDocuments.length
                            ? [formKey]
                            : []
                    )
                )
                if (options.type !== 'SAVE_AS_DRAFT' && options.redirectPath) {
                    navigate(
                        generatePath(RoutesRecord[options.redirectPath], {
                            id,
                            contractSubmissionType,
                        })
                    )
                }
                setDraftSaved(true)
            } catch (err) {
                recordJSException(
                    `RateDetails: Apollo error reported. Error message: Failed to create form data ${err}`
                )
                setShowAPIErrorBanner(true)
            } finally {
                setSubmitting(false)
            }
            // At this point know there was a back or cancel page action - we are just redirecting
        } else {
            if (options.redirectPath) {
                navigate(
                    generatePath(RoutesRecord[options.redirectPath], {
                        id,
                        contractSubmissionType,
                    })
                )
            }
        }
    }

    // Due to multi-rates we have extra handling around how error summary appears
    // Error summary object keys will be used as DOM focus point from error-summary. Must be valid html selector
    // Error summary object values will be used as messages displays in error summary
    const generateErrorSummaryErrors = (
        errors: FormikErrors<RateDetailFormConfig>
    ) => {
        const rateErrors = errors.rateForms
        const errorObject: { [field: string]: string } = {}
        if (rateErrors && Array.isArray(rateErrors)) {
            rateErrors.forEach((rateError, index) => {
                if (!rateError) return
                Object.entries(rateError).forEach(([field, value]) => {
                    if (typeof value === 'string') {
                        // select dropdown component error messages needs a # proceeding the key name because this is the only way to be able to link to react-select based components. See comments in ErrorSummaryMessage component.
                        const errorKey =
                            field === 'rateProgramIDs' ||
                            field === 'linkRateSelect'
                                ? `#rateForms.${index}.${field}`
                                : `rateForms.${index}.${field}`
                        errorObject[errorKey] = value
                    }
                    // If the field is actuaryContacts then the value should be an array with at least one object of errors
                    if (
                        field === 'actuaryContacts' &&
                        Array.isArray(value) &&
                        Array.length > 0
                    ) {
                        // Rate certifications only have 1 certifying actuary contact
                        const actuaryContact = value[0]
                        Object.entries(actuaryContact).forEach(
                            ([contactField, contactValue]) => {
                                if (typeof contactValue === 'string') {
                                    const errorKey = `rateForms.${index}.actuaryContacts.0.${contactField}`
                                    errorObject[errorKey] = contactValue
                                }
                            }
                        )
                    }

                    // If the field is addtlActuaryContacts, then it should be an array.
                    if (
                        field === 'addtlActuaryContacts' &&
                        Array.isArray(value)
                    ) {
                        // Loops through every additional certifying actuary and adds each actuary field with an error to
                        // the errorObject.
                        value.forEach((contact, contactIndex) => {
                            if (!contact) return

                            Object.entries(contact).forEach(
                                ([field, value]) => {
                                    const errorKey = `rateForms.${index}.addtlActuaryContacts.${contactIndex}.${field}`
                                    if (typeof value === 'string') {
                                        errorObject[errorKey] = value
                                    }
                                }
                            )
                        })
                    }
                })
            })
        }

        return errorObject
    }

    const fieldNamePrefix = (idx: number) => `rateForms.${idx}`

    const displayRemoveRateBtn = (index: number, rateForm: FormikRateForm) => {
        if (index >= 1 && !displayAsStandaloneRate) {
            //We expect to display the button regardless of status if the rate is a linked rate otherwise only display the button if it is a draft rate
            if (
                rateForm.ratePreviouslySubmitted === 'YES' ||
                rateForm.status === 'DRAFT' ||
                rateForm.status === undefined
            ) {
                return true
            }
        }

        return false
    }

    const disableRateLinkRadios = (rateForm: FormikRateForm) => {
        //Expect the `Was this rate certification included with another submission?`
        //radio buttons to be disabled for any rate that is not a linked rate or in a draft state
        if (
            rateForm.ratePreviouslySubmitted === 'YES' ||
            rateForm.status === 'DRAFT' ||
            rateForm.status === undefined
        ) {
            return false
        }

        return true
    }

    return (
        <div id={activeMainContentId}>
            <FormNotificationContainer>
                {!displayAsStandaloneRate && (
                    <DynamicStepIndicator
                        formPages={activeFormPages(
                            contract?.draftRevision?.formData,
                            hideSupportingDocs,
                            showProcurementAttestation
                        )}
                        currentFormPage="SUBMISSIONS_RATE_DETAILS"
                    />
                )}
                {!displayAsStandaloneRate && (
                    <PageBannerAlerts
                        loggedInUser={loggedInUser}
                        unlockedInfo={
                            contract?.draftRevision?.unlockInfo ||
                            fetchRateData?.fetchRate.rate.draftRevision
                                ?.unlockInfo
                        }
                        showPageErrorMessage={showAPIErrorBanner}
                        draftSaved={draftSaved}
                    />
                )}
            </FormNotificationContainer>

            <Formik
                initialValues={initialValues}
                onSubmit={(rateFormValues, { setSubmitting }) =>
                    handlePageAction(rateFormValues.rateForms, setSubmitting, {
                        type: 'CONTINUE',
                        redirectPath: displayAsStandaloneRate
                            ? 'DASHBOARD_SUBMISSIONS'
                            : nextFormPage,
                    })
                }
                validationSchema={rateDetailsFormSchema}
            >
                {({
                    values: { rateForms },
                    errors,
                    dirty,
                    handleSubmit,
                    isSubmitting,
                    setSubmitting,
                }) => {
                    return (
                        <>
                            <UswdsForm
                                className={styles.formContainer}
                                id="RateDetailsForm"
                                onSubmit={(
                                    e: React.FormEvent<HTMLFormElement>
                                ) => {
                                    setShouldValidate(true)
                                    setFocusErrorSummaryHeading(true)
                                    handleSubmit(e)
                                }}
                                noValidate
                            >
                                <fieldset className="usa-fieldset with-sections">
                                    <legend className="srOnly">
                                        Rate Details
                                    </legend>
                                    {shouldValidate && (
                                        <ErrorSummary
                                            errors={generateErrorSummaryErrors(
                                                errors
                                            )}
                                            headingRef={errorSummaryHeadingRef}
                                        />
                                    )}
                                    <FieldArray name="rateForms">
                                        {({
                                            remove,
                                            push,
                                            replace,
                                        }: FieldArrayRenderProps) => (
                                            <>
                                                {rateForms.map(
                                                    (rateForm, index = 0) => (
                                                        <SectionCard
                                                            key={
                                                                rateForm.formKey
                                                            }
                                                        >
                                                            <h3
                                                                className={
                                                                    styles.rateName
                                                                }
                                                            >
                                                                {displayAsStandaloneRate
                                                                    ? `Rate certification`
                                                                    : `Rate certification ${index + 1}`}
                                                            </h3>
                                                            <Fieldset
                                                                data-testid={`rate-certification-form`}
                                                            >
                                                                {!displayAsStandaloneRate && (
                                                                    <LinkYourRates
                                                                        fieldNamePrefix={fieldNamePrefix(
                                                                            index
                                                                        )}
                                                                        index={
                                                                            index
                                                                        }
                                                                        autofill={(
                                                                            filledRate: FormikRateForm,
                                                                            autoFillLoading?:
                                                                                | boolean
                                                                                | undefined,
                                                                            autoFillError?:
                                                                                | ErrorLike
                                                                                | undefined
                                                                        ) => {
                                                                            if (
                                                                                autoFillLoading
                                                                            )
                                                                                setRateSummaryLoading(
                                                                                    autoFillLoading
                                                                                )
                                                                            if (
                                                                                autoFillError
                                                                            )
                                                                                setRateSummaryError(
                                                                                    autoFillError
                                                                                )

                                                                            return replace(
                                                                                index,
                                                                                {
                                                                                    ...filledRate,
                                                                                    formKey:
                                                                                        rateForm.formKey,
                                                                                }
                                                                            )
                                                                        }}
                                                                        shouldValidate={
                                                                            shouldValidate
                                                                        }
                                                                        disableRadioBtns={disableRateLinkRadios(
                                                                            rateForm
                                                                        )}
                                                                    />
                                                                )}
                                                                {!displayAsStandaloneRate &&
                                                                    rateForm.ratePreviouslySubmitted ===
                                                                        'YES' &&
                                                                    rateForm.id && (
                                                                        <LinkedRateSummary
                                                                            rateForm={
                                                                                rateForm
                                                                            }
                                                                            loading={
                                                                                rateSummaryLoading
                                                                            }
                                                                            apiError={
                                                                                rateSummaryError
                                                                            }
                                                                        />
                                                                    )}

                                                                {(displayAsStandaloneRate ||
                                                                    rateForm.ratePreviouslySubmitted ===
                                                                        'NO') && (
                                                                    <SingleRateFormFields
                                                                        rateForm={
                                                                            rateForm
                                                                        }
                                                                        index={
                                                                            index
                                                                        }
                                                                        fieldNamePrefix={fieldNamePrefix(
                                                                            index
                                                                        )}
                                                                        shouldValidate={
                                                                            shouldValidate
                                                                        }
                                                                        contract={
                                                                            contract
                                                                        }
                                                                    />
                                                                )}
                                                                {displayRemoveRateBtn(
                                                                    index,
                                                                    rateForm
                                                                ) && (
                                                                    <ButtonWithLogging
                                                                        type="button"
                                                                        unstyled
                                                                        className={
                                                                            styles.removeContactBtn
                                                                        }
                                                                        onClick={() => {
                                                                            remove(
                                                                                index
                                                                            )
                                                                            setNewRateButtonFocus()
                                                                        }}
                                                                    >
                                                                        Remove
                                                                        rate
                                                                        certification
                                                                    </ButtonWithLogging>
                                                                )}
                                                            </Fieldset>
                                                        </SectionCard>
                                                    )
                                                )}
                                                {!displayAsStandaloneRate && (
                                                    <SectionCard>
                                                        <h3>
                                                            Additional rate
                                                            certification
                                                        </h3>
                                                        <button // using button element so ref works.
                                                            type="button"
                                                            className={`usa-button usa-button--outline ${styles.addRateBtn}`}
                                                            onClick={() => {
                                                                const newRate =
                                                                    convertGQLRateToRateForm(
                                                                        getKey
                                                                    ) // empty rate

                                                                push(newRate)
                                                                setFocusNewRate(
                                                                    true
                                                                )
                                                            }}
                                                            ref={
                                                                newRateButtonRef
                                                            }
                                                        >
                                                            Add another rate
                                                            certification
                                                        </button>
                                                    </SectionCard>
                                                )}
                                                {withdrawnRateRevisions.length >
                                                    0 &&
                                                    withdrawnRateRevisions.map(
                                                        (rateRev) => (
                                                            <SectionCard
                                                                className={
                                                                    styles.summarySection
                                                                }
                                                                id={`withdrawn-rate-${rateRev.id}`}
                                                                key={rateRev.id}
                                                            >
                                                                <h3
                                                                    aria-label={`Rate ID: ${rateRev.formData.rateCertificationName}`}
                                                                    className={
                                                                        styles.rateName
                                                                    }
                                                                >
                                                                    <InfoTag color="gray">
                                                                        WITHDRAWN
                                                                    </InfoTag>{' '}
                                                                    {
                                                                        rateRev
                                                                            .formData
                                                                            .rateCertificationName
                                                                    }
                                                                </h3>
                                                            </SectionCard>
                                                        )
                                                    )}
                                            </>
                                        )}
                                    </FieldArray>
                                </fieldset>
                                {draftSaveWarning && (
                                    <AccessibleAlertBanner
                                        role="alert"
                                        type="warning"
                                        heading="Draft not saved"
                                        headingLevel="h4"
                                    >
                                        {draftSaveWarning}
                                    </AccessibleAlertBanner>
                                )}
                                <PageActions
                                    pageVariant={
                                        displayAsStandaloneRate
                                            ? 'STANDALONE'
                                            : undefined
                                    }
                                    backOnClick={async () => {
                                        if (dirty) {
                                            await handlePageAction(
                                                rateForms,
                                                setSubmitting,
                                                {
                                                    type: 'CANCEL',
                                                    redirectPath:
                                                        displayAsStandaloneRate
                                                            ? 'DASHBOARD_SUBMISSIONS'
                                                            : 'SUBMISSIONS_CONTRACT_DETAILS',
                                                }
                                            )
                                        } else {
                                            navigate(
                                                displayAsStandaloneRate
                                                    ? RoutesRecord.DASHBOARD_SUBMISSIONS
                                                    : '../contract-details'
                                            )
                                        }
                                    }}
                                    saveAsDraftOnClick={
                                        displayAsStandaloneRate
                                            ? () => undefined
                                            : async () => {
                                                  await handlePageAction(
                                                      rateForms,
                                                      setSubmitting,
                                                      {
                                                          type: 'SAVE_AS_DRAFT',
                                                      }
                                                  )
                                              }
                                    }
                                    disableContinue={
                                        shouldValidate &&
                                        !!Object.keys(errors).length
                                    }
                                    actionInProgress={isSubmitting}
                                    backOnClickUrl={
                                        displayAsStandaloneRate
                                            ? RoutesRecord.DASHBOARD_SUBMISSIONS
                                            : generatePath(
                                                  RoutesRecord.SUBMISSIONS_CONTRACT_DETAILS,
                                                  {
                                                      id,
                                                      contractSubmissionType,
                                                  }
                                              )
                                    }
                                    saveAsDraftOnClickUrl={
                                        RoutesRecord.DASHBOARD_SUBMISSIONS
                                    }
                                    continueOnClickUrl={
                                        displayAsStandaloneRate
                                            ? RoutesRecord.DASHBOARD_SUBMISSIONS
                                            : generatePath(
                                                  RoutesRecord[nextFormPage],
                                                  {
                                                      id,
                                                      contractSubmissionType,
                                                  }
                                              )
                                    }
                                />
                            </UswdsForm>
                        </>
                    )
                }}
            </Formik>
        </div>
    )
}
export { RateDetails }
