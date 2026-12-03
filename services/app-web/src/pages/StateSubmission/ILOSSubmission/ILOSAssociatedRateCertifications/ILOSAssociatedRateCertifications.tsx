import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Fieldset, Form as UswdsForm } from '@trussworks/react-uswds'
import { FieldArray, FieldArrayRenderProps, Formik, FormikErrors } from 'formik'
import { useMutation } from '@apollo/client/react'
import { RoutesRecord } from '@mc-review/constants'
import { recordJSException } from '@mc-review/otel'
import {
    ButtonWithLogging,
    DynamicStepIndicator,
    ErrorSummary,
    FormContainer,
    FormNotificationContainer,
    PageActions,
    SectionCard,
} from '../../../../components'
import {
    ErrorOrLoadingPage,
    PageBannerAlerts,
} from '../../SharedSubmissionComponents'
import { useFocus, useFormFlow, useRouteParams } from '../../../../hooks'
import { useContractForm } from '../../../../hooks/useContractForm'
import { useErrorSummary } from '../../../../hooks/useErrorSummary'
import { useFocusOnRender } from '../../../../hooks/useFocusOnRender'
import { usePage } from '../../../../contexts/PageContext'
import { useAuth } from '../../../../contexts/AuthContext'
import { useS3 } from '../../../../contexts/S3Context'
import { UpdateDraftContractRatesDocument } from '../../../../gen/gqlClient'
import type { ContractFormPageProps } from '../../submissionUtils'
import styles from '../../StateSubmissionForm.module.scss'
import { ILOSAssociatedRateFields } from './ILOSAssociatedRateFields'
import { ILOSAssociatedRateCertificationsSchema } from './ILOSAssociatedRateCertificationsSchema'
import {
    convertILOSRatesToRateForms,
    generateILOSUpdatedRates,
    newILOSAssociatedRateForm,
    type ILOSAssociatedRatesFormValues,
} from './ilosAssociatedRatesHelpers'

const fieldNamePrefix = (index: number) => `rateForms.${index}`

const generateErrorSummaryErrors = (
    errors: FormikErrors<ILOSAssociatedRatesFormValues>
): { [field: string]: string } => {
    const errorObject: { [field: string]: string } = {}
    const rateErrors = errors.rateForms
    if (!rateErrors || !Array.isArray(rateErrors)) return errorObject

    rateErrors.forEach((rateError, index) => {
        if (!rateError) return
        Object.entries(rateError).forEach(([field, value]) => {
            if (typeof value !== 'string') return
            // react-select and the date picker keep their name on a hidden input, so these fields are linked by ID, which ErrorSummary reads from a key starting with #
            const errorKey =
                field === 'linkRateSelect' ||
                field === 'rateDateStart' ||
                field === 'rateDateEnd'
                    ? `#${fieldNamePrefix(index)}.${field}`
                    : `${fieldNamePrefix(index)}.${field}`
            errorObject[errorKey] = value
        })
    })

    return errorObject
}

export const ILOSAssociatedRateCertifications = ({
    showValidations = false,
}: ContractFormPageProps): React.ReactElement => {
    const navigate = useNavigate()
    const { id } = useRouteParams()
    const { updateActiveMainContent } = usePage()
    const { loggedInUser } = useAuth()
    const { getKey } = useS3()

    const [shouldValidate, setShouldValidate] = useState(showValidations)
    const [showAPIErrorBanner, setShowAPIErrorBanner] = useState(false)
    const [draftSaved, setDraftSaved] = useState(false)
    useFocusOnRender(draftSaved, '[data-testid="saveAsDraftSuccessBanner"]')
    const { setFocusErrorSummaryHeading, errorSummaryHeadingRef } =
        useErrorSummary()
    // Index of the rate certification just added, its question takes focus
    const [newRateIndex, setNewRateIndex] = useState<number | undefined>(
        undefined
    )
    const [newRateButtonRef, setNewRateButtonFocus] = useFocus() // This ref.current is always the same element

    const { draftSubmission, interimState } = useContractForm(id)
    const [updateDraftContractRates] = useMutation(
        UpdateDraftContractRatesDocument
    )

    const activeMainContentId = 'associatedRateCertificationsPageMainContent'

    // Set the active main content to focus when click the Skip to main content button.
    useEffect(() => {
        updateActiveMainContent(activeMainContentId)
    }, [activeMainContentId, updateActiveMainContent])

    // Pages before and after this one come from the ILOS form flow
    const { previousPath, nextPath, stepIndicatorProps } = useFormFlow(
        'SUBMISSIONS_ASSOCIATED_RATE_CERTIFICATIONS'
    )

    if (interimState || !draftSubmission)
        return <ErrorOrLoadingPage state={interimState || 'GENERIC_ERROR'} />

    const initialValues: ILOSAssociatedRatesFormValues = {
        rateForms: convertILOSRatesToRateForms(
            draftSubmission.draftRates,
            draftSubmission.draftRevision.formData.ilosExternalRates,
            getKey
        ),
    }

    const handleFormSubmit = async (
        values: ILOSAssociatedRatesFormValues,
        setSubmitting: (isSubmitting: boolean) => void,
        options: {
            type: 'SAVE_AS_DRAFT' | 'CONTINUE'
        }
    ) => {
        setShowAPIErrorBanner(false)
        if (options.type === 'SAVE_AS_DRAFT' && draftSaved) {
            setDraftSaved(false)
        }

        try {
            await updateDraftContractRates({
                variables: {
                    input: {
                        contractID: draftSubmission.id,
                        lastSeenUpdatedAt:
                            draftSubmission.draftRevision.updatedAt,
                        updatedRates: generateILOSUpdatedRates(
                            values.rateForms
                        ),
                    },
                },
                fetchPolicy: 'network-only',
            })
            if (options.type === 'SAVE_AS_DRAFT') {
                setDraftSaved(true)
            } else if (nextPath) {
                await navigate(nextPath)
            }
        } catch (err) {
            recordJSException(
                `ILOSAssociatedRateCertifications: Apollo error reported. Error message: Failed to update rates ${err}`
            )
            setShowAPIErrorBanner(true)
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <div id={activeMainContentId}>
            <FormNotificationContainer>
                <DynamicStepIndicator {...stepIndicatorProps} />
                <PageBannerAlerts
                    loggedInUser={loggedInUser}
                    unlockedInfo={draftSubmission.draftRevision.unlockInfo}
                    showPageErrorMessage={showAPIErrorBanner}
                    draftSaved={draftSaved}
                />
            </FormNotificationContainer>
            <FormContainer id="associatedRateCertifications">
                <Formik
                    initialValues={initialValues}
                    onSubmit={(values, { setSubmitting }) =>
                        handleFormSubmit(values, setSubmitting, {
                            type: 'CONTINUE',
                        })
                    }
                    validationSchema={ILOSAssociatedRateCertificationsSchema}
                >
                    {({
                        values: { rateForms },
                        errors,
                        handleSubmit,
                        isSubmitting,
                        setSubmitting,
                    }) => (
                        <UswdsForm
                            className={styles.formContainer}
                            id="ILOSAssociatedRateCertificationsForm"
                            onSubmit={(e: React.FormEvent<HTMLFormElement>) => {
                                setShouldValidate(true)
                                setFocusErrorSummaryHeading(true)
                                handleSubmit(e)
                            }}
                            noValidate
                        >
                            <fieldset className="usa-fieldset with-sections">
                                <legend className="srOnly">
                                    Associated rate certifications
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
                                                (rateForm, index) => (
                                                    <SectionCard
                                                        key={rateForm.key}
                                                    >
                                                        <h3
                                                            className={
                                                                styles.rateName
                                                            }
                                                        >
                                                            Associated rate
                                                            certification{' '}
                                                            {index + 1}
                                                        </h3>
                                                        <Fieldset data-testid="associated-rate-certification-form">
                                                            <ILOSAssociatedRateFields
                                                                fieldNamePrefix={fieldNamePrefix(
                                                                    index
                                                                )}
                                                                index={index}
                                                                shouldValidate={
                                                                    shouldValidate
                                                                }
                                                                focusQuestion={
                                                                    index ===
                                                                    newRateIndex
                                                                }
                                                                resetRateForm={(
                                                                    rateForm
                                                                ) =>
                                                                    replace(
                                                                        index,
                                                                        rateForm
                                                                    )
                                                                }
                                                            />
                                                            {index > 0 && (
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
                                                                        setNewRateIndex(
                                                                            undefined
                                                                        )
                                                                        setNewRateButtonFocus()
                                                                    }}
                                                                >
                                                                    Remove rate
                                                                    certification
                                                                </ButtonWithLogging>
                                                            )}
                                                        </Fieldset>
                                                    </SectionCard>
                                                )
                                            )}
                                            <SectionCard>
                                                <h3>
                                                    Additional associated rate
                                                    certification
                                                </h3>
                                                <button // using button element so ref works.
                                                    type="button"
                                                    className={`usa-button usa-button--outline ${styles.addRateBtn}`}
                                                    onClick={() => {
                                                        push(
                                                            newILOSAssociatedRateForm()
                                                        )
                                                        setNewRateIndex(
                                                            rateForms.length
                                                        )
                                                    }}
                                                    ref={newRateButtonRef}
                                                >
                                                    Add another associated rate
                                                    certification
                                                </button>
                                            </SectionCard>
                                        </>
                                    )}
                                </FieldArray>
                            </fieldset>
                            <PageActions
                                backOnClick={() => {
                                    if (previousPath) navigate(previousPath)
                                }}
                                saveAsDraftOnClick={async () => {
                                    // Save as draft skips the Formik submit, so the page actions are locked here
                                    setSubmitting(true)
                                    await handleFormSubmit(
                                        { rateForms },
                                        setSubmitting,
                                        { type: 'SAVE_AS_DRAFT' }
                                    )
                                }}
                                disableContinue={
                                    shouldValidate &&
                                    !!Object.keys(errors).length
                                }
                                actionInProgress={isSubmitting}
                                backOnClickUrl={previousPath}
                                saveAsDraftOnClickUrl={
                                    RoutesRecord.DASHBOARD_SUBMISSIONS
                                }
                                continueOnClickUrl={nextPath}
                            />
                        </UswdsForm>
                    )}
                </Formik>
            </FormContainer>
        </div>
    )
}
