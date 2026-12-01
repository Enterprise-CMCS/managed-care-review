import React, { useEffect, useState } from 'react'
import { matchPath, useLocation, useNavigate } from 'react-router-dom'
import { Form, Fieldset, FormGroup, Label } from '@trussworks/react-uswds'
import { Formik, FormikErrors, getIn } from 'formik'
import { RoutesRecord, RouteT } from '@mc-review/constants'
import { formatUserInputDate } from '@mc-review/dates'
import {
    DynamicStepIndicator,
    ErrorSummary,
    FileUpload,
    FileItemT,
    FormContainer,
    FormNotificationContainer,
    LinkWithLogging,
    PageActions,
    PoliteErrorMessage,
    ProgramSelect,
} from '../../../../components'
import { CustomDateRangePicker } from '../../../../components/Form/CustomDateRangePicker/CustomDateRangePicker'
import { ACCEPTED_SUBMISSION_FILE_TYPES } from '../../../../components/FileUpload'
import { ContactSupportLink } from '../../../../components/ErrorAlert/ContactSupportLink'
import {
    ErrorOrLoadingPage,
    PageBannerAlerts,
} from '../../SharedSubmissionComponents'
import { useFormFlow, useRouteParams } from '../../../../hooks'
import { useErrorSummary } from '../../../../hooks/useErrorSummary'
import { useFocusOnRender } from '../../../../hooks/useFocusOnRender'
import { useContractForm } from '../../../../hooks/useContractForm'
import { usePage } from '../../../../contexts/PageContext'
import { useAuth } from '../../../../contexts/AuthContext'
import { useS3 } from '../../../../contexts/S3Context'
import { formatForForm } from '../../../../formHelpers'
import {
    formatDocumentsForForm,
    formatDocumentsForGQL,
    formatFormDateForGQL,
} from '../../../../formHelpers/formatters'
import {
    type ContractFormPageProps,
    formattedDateMinusOneDay,
    formattedDatePlusOneDay,
    renameKey,
} from '../../submissionUtils'
import styles from '../../StateSubmissionForm.module.scss'
import {
    ContractDraftRevisionFormDataInput,
    CreateContractInput,
    UpdateContractDraftRevisionInput,
} from '../../../../gen/gqlClient'
import { getSubmissionPath } from '../../../../routeHelpers'
import { ILOSActuarialReportFormSchema } from './ILOSActuarialReportSchema'

export type ILOSActuarialReportFormValues = {
    ilosDocuments: FileItemT[]
    programIDs: string[]
    ilosRateDateStart: string
    ilosRateDateEnd: string
}

// First page of the ILOS submission form. Creates the ILOS draft on a new
// submission and updates it when editing an existing draft.
export const ILOSActuarialReport = ({
    showValidations = false,
}: ContractFormPageProps): React.ReactElement => {
    const navigate = useNavigate()
    const location = useLocation()
    const { updateActiveMainContent } = usePage()
    const { id } = useRouteParams()
    const { loggedInUser } = useAuth()
    const { getKey, handleUploadFile, handleScanFile } = useS3()
    const { setFocusErrorSummaryHeading, errorSummaryHeadingRef } =
        useErrorSummary()
    const {
        createDraft,
        updateDraft,
        draftSubmission,
        interimState,
        showPageErrorMessage,
    } = useContractForm(id)
    const [shouldValidate, setShouldValidate] = useState(showValidations)
    const [draftSaved, setDraftSaved] = useState(false)
    useFocusOnRender(draftSaved, '[data-testid="saveAsDraftSuccessBanner"]')

    const isNewSubmission = Boolean(
        matchPath(
            RoutesRecord.SUBMISSIONS_NEW_SUBMISSION_FORM,
            location.pathname
        )
    )

    const activeMainContentId = 'submissionDetailsPageMainContent'

    // Set the active main content to focus when click the Skip to main content button.
    useEffect(() => {
        updateActiveMainContent(activeMainContentId)
    }, [activeMainContentId, updateActiveMainContent])

    // Step list and titles come from the ILOS form flow
    const { stepIndicatorProps } = useFormFlow('SUBMISSIONS_TYPE')

    if (interimState) {
        return <ErrorOrLoadingPage state={interimState} />
    }

    const formData = draftSubmission?.draftRevision.formData

    const initialValues: ILOSActuarialReportFormValues = {
        ilosDocuments: formatDocumentsForForm({
            documents: formData?.ilosDocuments,
            getKey,
        }),
        programIDs: formData?.programIDs ?? [],
        ilosRateDateStart: formatForForm(formData?.ilosRateDateStart),
        ilosRateDateEnd: formatForForm(formData?.ilosRateDateEnd),
    }

    const showFieldErrors = (
        fieldName: keyof ILOSActuarialReportFormValues,
        errors: FormikErrors<ILOSActuarialReportFormValues>
    ): string | undefined => {
        if (!shouldValidate) return undefined
        return getIn(errors, fieldName)
    }

    const handleFormSubmit = async (
        values: ILOSActuarialReportFormValues,
        setSubmitting: (isSubmitting: boolean) => void, // formik setSubmitting
        options: {
            type: 'SAVE_AS_DRAFT' | 'CONTINUE'
            redirectPath?: RouteT
        }
    ) => {
        if (options.type === 'SAVE_AS_DRAFT' && draftSaved) {
            setDraftSaved(false)
        }

        const ilosDocuments = formatDocumentsForGQL(values.ilosDocuments) || []
        const ilosRateDateStart = formatFormDateForGQL(values.ilosRateDateStart)
        const ilosRateDateEnd = formatFormDateForGQL(values.ilosRateDateEnd)

        if (isNewSubmission) {
            // ILOS pins submissionType and contractType, and has no description field.
            // The API requires every ILOS field on create, which the form schema guarantees.
            const input: CreateContractInput = {
                contractSubmissionType: 'ILOS',
                submissionType: 'CONTRACT_AND_RATES',
                contractType: 'BASE',
                submissionDescription: '',
                programIDs: values.programIDs,
                ilosRateDateStart,
                ilosRateDateEnd,
                ilosDocuments: ilosDocuments.map((doc) => ({
                    name: doc.name,
                    s3URL: doc.s3URL,
                    sha256: doc.sha256,
                })),
            }

            const newDraft = await createDraft(input)
            if (newDraft instanceof Error) {
                // useContractForm sets showPageErrorMessage, which shows the error banner
                setSubmitting(false) // unblock submit button to allow resubmit
                console.info(
                    'Log: creating new submission failed with server error',
                    newDraft
                )
                return
            }

            if (options.redirectPath) {
                navigate(
                    getSubmissionPath(options.redirectPath, 'ILOS', newDraft.id)
                )
            }
            return
        }

        if (!draftSubmission) {
            console.info(
                'Error updating draft submission. draftSubmission was undefined.'
            )
            setSubmitting(false)
            return
        }

        // Remove __typename from the fetched formData so existing data from other pages is kept.
        // oxlint-disable-next-line no-unused-vars
        const { __typename, ...existingFormData } =
            draftSubmission.draftRevision.formData

        const updatedFormData: ContractDraftRevisionFormDataInput = {
            ...existingFormData,
            programIDs: values.programIDs,
            ilosDocuments,
            ilosRateDateStart,
            ilosRateDateEnd,
        }

        const updatedContract: UpdateContractDraftRevisionInput = {
            formData: updatedFormData,
            contractID: draftSubmission.id,
            lastSeenUpdatedAt: draftSubmission.draftRevision.updatedAt,
        }

        const updatedDraft = await updateDraft(updatedContract)
        if (updatedDraft instanceof Error) {
            setSubmitting(false)
            console.info('Error updating draft submission: ', updatedDraft)
        } else if (options.type === 'SAVE_AS_DRAFT') {
            setDraftSaved(true)
            setSubmitting(false)
        } else if (options.redirectPath) {
            navigate(
                getSubmissionPath(
                    options.redirectPath,
                    'ILOS',
                    draftSubmission.id
                )
            )
        }
    }

    return (
        <div id={activeMainContentId}>
            <FormNotificationContainer>
                <DynamicStepIndicator {...stepIndicatorProps} />
                <PageBannerAlerts
                    loggedInUser={loggedInUser}
                    unlockedInfo={draftSubmission?.draftRevision.unlockInfo}
                    showPageErrorMessage={showPageErrorMessage}
                    draftSaved={draftSaved}
                />
            </FormNotificationContainer>
            <FormContainer id="ILOSActuarialReport">
                <Formik
                    initialValues={initialValues}
                    onSubmit={(values, { setSubmitting }) =>
                        handleFormSubmit(values, setSubmitting, {
                            type: 'CONTINUE',
                            redirectPath:
                                'SUBMISSIONS_ASSOCIATED_RATE_CERTIFICATIONS',
                        })
                    }
                    validationSchema={ILOSActuarialReportFormSchema}
                >
                    {({
                        values,
                        errors,
                        handleSubmit,
                        isSubmitting,
                        setSubmitting,
                        setFieldValue,
                    }) => (
                        <Form
                            className={styles.formContainer}
                            id="ILOSActuarialReportForm"
                            aria-label={
                                isNewSubmission
                                    ? 'New ILOS Submission Form'
                                    : 'ILOS Actuarial Report Form'
                            }
                            onSubmit={(e: React.FormEvent<HTMLFormElement>) => {
                                setShouldValidate(true)
                                setFocusErrorSummaryHeading(true)
                                handleSubmit(e)
                            }}
                            noValidate
                        >
                            <fieldset className="usa-fieldset">
                                <legend className="srOnly">
                                    ILOS actuarial report
                                </legend>

                                {shouldValidate && (
                                    <ErrorSummary
                                        // ProgramSelect is a react-select combobox, so its key needs a # prefix for the summary link to reach it
                                        errors={renameKey(
                                            renameKey(
                                                renameKey(
                                                    errors,
                                                    'programIDs',
                                                    '#programIDs'
                                                ),
                                                'ilosRateDateStart',
                                                '#ilosRateDateStart'
                                            ),
                                            'ilosRateDateEnd',
                                            '#ilosRateDateEnd'
                                        )}
                                        headingRef={errorSummaryHeadingRef}
                                    />
                                )}

                                <FormGroup
                                    error={Boolean(
                                        showFieldErrors('ilosDocuments', errors)
                                    )}
                                    className="margin-top-0"
                                >
                                    <FileUpload
                                        id="ilosDocuments"
                                        name="ilosDocuments"
                                        label="Upload documents"
                                        aria-required
                                        error={showFieldErrors(
                                            'ilosDocuments',
                                            errors
                                        )}
                                        hint={
                                            <span
                                                className={
                                                    styles.guidanceTextBlock
                                                }
                                            >
                                                <LinkWithLogging
                                                    aria-label="Document definitions and requirements (opens in new window)"
                                                    href={
                                                        '/resources/help#key-documents'
                                                    }
                                                    variant="external"
                                                    target="_blank"
                                                >
                                                    Document definitions and
                                                    requirements
                                                </LinkWithLogging>
                                                <span className="mcr-note padding-top-05">
                                                    Upload all of your ILOS
                                                    actuarial cost reports,
                                                    including supporting
                                                    documentation. Don't upload
                                                    transition plans or other
                                                    ILOS documents.
                                                </span>
                                                <span className="usa-hint padding-top-1">
                                                    This input only accepts PDF,
                                                    CSV, DOC, DOCX, XLS, XLSX
                                                    files.
                                                </span>
                                            </span>
                                        }
                                        accept={ACCEPTED_SUBMISSION_FILE_TYPES}
                                        initialItems={
                                            initialValues.ilosDocuments
                                        }
                                        uploadFile={(file) =>
                                            handleUploadFile(
                                                file,
                                                'HEALTH_PLAN_DOCS'
                                            )
                                        }
                                        scanFile={(key) =>
                                            handleScanFile(
                                                key,
                                                'HEALTH_PLAN_DOCS'
                                            )
                                        }
                                        onFileItemsUpdate={({ fileItems }) =>
                                            setFieldValue(
                                                'ilosDocuments',
                                                fileItems
                                            )
                                        }
                                    />
                                </FormGroup>

                                <FormGroup
                                    error={Boolean(
                                        showFieldErrors('programIDs', errors)
                                    )}
                                >
                                    <Label htmlFor="programIDs">
                                        Programs this report covers
                                    </Label>
                                    <div role="note">
                                        <span
                                            className={
                                                styles.requiredOptionalText
                                            }
                                        >
                                            Required
                                        </span>
                                        <ContactSupportLink
                                            alternateText="Contact the Help Desk to edit state programs list"
                                            variant="external"
                                        />
                                    </div>
                                    {showFieldErrors('programIDs', errors) && (
                                        <PoliteErrorMessage formFieldLabel="Programs this report covers">
                                            {showFieldErrors(
                                                'programIDs',
                                                errors
                                            )}
                                        </PoliteErrorMessage>
                                    )}
                                    <ProgramSelect
                                        name="programIDs"
                                        inputId="programIDs"
                                        programIDs={values.programIDs}
                                        contractProgramsOnly
                                        aria-label="Programs this report covers (required)"
                                        label="Programs this report covers"
                                    />
                                </FormGroup>

                                <FormGroup>
                                    <Fieldset legend="ILOS rating period">
                                        <span
                                            className={
                                                styles.requiredOptionalText
                                            }
                                        >
                                            Required
                                        </span>
                                        <span
                                            className="usa-hint"
                                            data-testid="ilosRatingPeriodHint"
                                        >
                                            Enter the rating period this ILOS
                                            report covers. ILOS actuarial
                                            reports should be retrospective and
                                            reflect an annual period from
                                            two-years prior per 42 CFR
                                            438.16(c)(5).
                                        </span>
                                        <CustomDateRangePicker
                                            className={styles.dateRangePicker}
                                            startDateHint="mm/dd/yyyy"
                                            startDateLabel="Start date"
                                            startDateError={showFieldErrors(
                                                'ilosRateDateStart',
                                                errors
                                            )}
                                            startDatePickerProps={{
                                                id: 'ilosRateDateStart',
                                                name: 'ilosRateDateStart',
                                                'aria-required': true,
                                                disabled: false,
                                                defaultValue:
                                                    values.ilosRateDateStart,
                                                maxDate:
                                                    formattedDateMinusOneDay(
                                                        values.ilosRateDateEnd
                                                    ),
                                                onChange: (val) =>
                                                    setFieldValue(
                                                        'ilosRateDateStart',
                                                        formatUserInputDate(val)
                                                    ),
                                            }}
                                            endDateHint="mm/dd/yyyy"
                                            endDateLabel="End date"
                                            endDateError={showFieldErrors(
                                                'ilosRateDateEnd',
                                                errors
                                            )}
                                            endDatePickerProps={{
                                                id: 'ilosRateDateEnd',
                                                name: 'ilosRateDateEnd',
                                                'aria-required': true,
                                                disabled: false,
                                                defaultValue:
                                                    values.ilosRateDateEnd,
                                                minDate:
                                                    formattedDatePlusOneDay(
                                                        values.ilosRateDateStart
                                                    ),
                                                onChange: (val) =>
                                                    setFieldValue(
                                                        'ilosRateDateEnd',
                                                        formatUserInputDate(val)
                                                    ),
                                            }}
                                        />
                                    </Fieldset>
                                </FormGroup>
                            </fieldset>

                            <PageActions
                                pageVariant={
                                    isNewSubmission ? 'FIRST' : 'EDIT_FIRST'
                                }
                                backOnClick={() =>
                                    navigate(RoutesRecord.DASHBOARD_SUBMISSIONS)
                                }
                                continueOnClick={() => {
                                    setShouldValidate(true)
                                    setFocusErrorSummaryHeading(true)
                                }}
                                saveAsDraftOnClick={async () => {
                                            setSubmitting(true)
                                            await handleFormSubmit(
                                        values,
                                        setSubmitting,
                                        { type: 'SAVE_AS_DRAFT' }
                                    )
                                }}
                                disableContinue={
                                    shouldValidate &&
                                    !!Object.keys(errors).length
                                }
                                actionInProgress={isSubmitting}
                                backOnClickUrl={
                                    RoutesRecord.DASHBOARD_SUBMISSIONS
                                }
                                continueOnClickUrl={
                                    RoutesRecord.SUBMISSIONS_ASSOCIATED_RATE_CERTIFICATIONS
                                }
                            />
                        </Form>
                    )}
                </Formik>
            </FormContainer>
        </div>
    )
}
