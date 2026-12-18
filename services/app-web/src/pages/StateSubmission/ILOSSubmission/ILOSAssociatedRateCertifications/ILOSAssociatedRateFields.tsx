import React from 'react'
import { Fieldset, FormGroup, Label } from '@trussworks/react-uswds'
import { getIn, useFormikContext } from 'formik'
import { formatUserInputDate } from '@mc-review/dates'
import {
    FieldRadio,
    FieldTextInput,
    PoliteErrorMessage,
} from '../../../../components'
import { CustomDateRangePicker } from '../../../../components/Form/CustomDateRangePicker/CustomDateRangePicker'
import { LinkRateSelect } from '../../../LinkYourRates/LinkRateSelect/LinkRateSelect'
import styles from '../../StateSubmissionForm.module.scss'
import { LinkedRateSummary } from '../../HealthPlanSubmission/RateDetails/LinkedRateSummary'
import type {
    ILOSAssociatedRateForm,
    ILOSAssociatedRatesFormValues,
} from './ilosAssociatedRatesHelpers'

const SUBMITTED_VIA_MC_REVIEW_CONTEXT =
    'This actuarial cost report covers ILOS services included in a rate certification from two years ago.'
const SUBMITTED_VIA_MC_REVIEW_QUESTION =
    'Was that rate certification submitted through MC-Review?'
const SUBMITTED_VIA_MC_REVIEW_NO =
    'No, this rate certification was not submitted in MC-Review'
const SUBMITTED_VIA_MC_REVIEW_YES =
    'Yes, this rate certification was submitted in MC-Review'
const LINK_RATE_QUESTION = 'Which rate certification was it?'

type ILOSAssociatedRateFieldsProps = {
    fieldNamePrefix: string
    index: number
    shouldValidate: boolean
    // Move focus to the question when this rate certification is first shown
    focusQuestion: boolean
    // Replaces this rate certification's form values
    resetRateForm: (rateForm: ILOSAssociatedRateForm) => void
}

// Form fields for one associated rate certification on an ILOS submission.
export const ILOSAssociatedRateFields = ({
    fieldNamePrefix,
    index,
    shouldValidate,
    focusQuestion,
    resetRateForm,
}: ILOSAssociatedRateFieldsProps): React.ReactElement => {
    const { values, errors, setFieldValue } =
        useFormikContext<ILOSAssociatedRatesFormValues>()
    const rateForm = values.rateForms[index]

    const showFieldErrors = (
        fieldName:
            | 'rateSubmittedViaMCReview'
            | 'linkRateSelect'
            | 'rateDateStart'
            | 'rateDateEnd'
    ): string | undefined => {
        if (!shouldValidate) return undefined
        return getIn(errors, `${fieldNamePrefix}.${fieldName}`)
    }

    // Rate certifications already picked on this page are left out of the dropdown
    const selectedRateIDs = values.rateForms
        .map((rate) => rate.linkRateSelect)
        .filter((rateID) => rateID !== '')

    // Picking an answer resets the rate certification, the same as the health
    // plan rate details page. A saved external rate loses its ID, so the next
    // save replaces it.
    const answerSubmittedViaMCReview = (answer: 'YES' | 'NO') => {
        resetRateForm({
            key: rateForm.key,
            rateSubmittedViaMCReview: answer,
            linkRateSelect: '',
            rateDateStart: '',
            rateDateEnd: '',
            rateControlName: '',
        })
    }

    return (
        <>
            <FormGroup
                error={Boolean(
                    showFieldErrors('rateSubmittedViaMCReview') ||
                    showFieldErrors('linkRateSelect')
                )}
            >
                <Fieldset
                    role="radiogroup"
                    className={styles.radioGroup}
                    legend={
                        <div className={styles.capitationLegend}>
                            <p>{SUBMITTED_VIA_MC_REVIEW_CONTEXT}</p>
                            <p className="margin-bottom-0">
                                {SUBMITTED_VIA_MC_REVIEW_QUESTION}
                            </p>
                        </div>
                    }
                >
                    <span className={styles.requiredOptionalText}>
                        Required
                    </span>
                    <PoliteErrorMessage
                        formFieldLabel={SUBMITTED_VIA_MC_REVIEW_QUESTION}
                    >
                        {showFieldErrors('rateSubmittedViaMCReview')}
                    </PoliteErrorMessage>
                    <FieldRadio
                        id={`rateSubmittedViaMCReviewNo.${index}`}
                        name={`${fieldNamePrefix}.rateSubmittedViaMCReview`}
                        label={SUBMITTED_VIA_MC_REVIEW_NO}
                        value="NO"
                        onChange={() => answerSubmittedViaMCReview('NO')}
                        autoFocus={focusQuestion}
                        aria-required
                        list_position={1}
                        list_options={2}
                        radio_button_title={SUBMITTED_VIA_MC_REVIEW_NO}
                        parent_component_heading={
                            SUBMITTED_VIA_MC_REVIEW_QUESTION
                        }
                    />
                    <FieldRadio
                        id={`rateSubmittedViaMCReviewYes.${index}`}
                        name={`${fieldNamePrefix}.rateSubmittedViaMCReview`}
                        label={SUBMITTED_VIA_MC_REVIEW_YES}
                        value="YES"
                        onChange={() => answerSubmittedViaMCReview('YES')}
                        aria-required
                        list_position={2}
                        list_options={2}
                        radio_button_title={SUBMITTED_VIA_MC_REVIEW_YES}
                        parent_component_heading={
                            SUBMITTED_VIA_MC_REVIEW_QUESTION
                        }
                    />
                </Fieldset>
                {rateForm.rateSubmittedViaMCReview === 'YES' && (
                    <>
                        <Label htmlFor={`${fieldNamePrefix}.linkRateSelect`}>
                            {LINK_RATE_QUESTION}
                        </Label>
                        <span className={styles.requiredOptionalText}>
                            Required
                        </span>
                        <PoliteErrorMessage formFieldLabel={LINK_RATE_QUESTION}>
                            {showFieldErrors('linkRateSelect')}
                        </PoliteErrorMessage>
                        <LinkRateSelect
                            key={`rateOptions-${rateForm.key}`}
                            name={`${fieldNamePrefix}.linkRateSelect`}
                            initialValue={rateForm.linkRateSelect}
                            label={LINK_RATE_QUESTION}
                            alreadySelected={selectedRateIDs}
                            // The dropdown fetches the picked rate certification
                            // and hands it back. Clearing it hands back an empty rate.
                            autofill={(linkedRate) =>
                                resetRateForm({
                                    key: rateForm.key,
                                    rateSubmittedViaMCReview: 'YES',
                                    linkRateSelect: linkedRate.id ?? '',
                                    rateDateStart: '',
                                    rateDateEnd: '',
                                    rateControlName: '',
                                    linkedRate: linkedRate,
                                })
                            }
                        />
                    </>
                )}
                <br />
            </FormGroup>
            {rateForm.rateSubmittedViaMCReview === 'YES' &&
                rateForm.linkedRate?.id && (
                    <LinkedRateSummary
                        rateForm={rateForm.linkedRate}
                        // The rate certification is already loaded when the form takes it
                        loading={false}
                        apiError={undefined}
                        showDocuments={false}
                    />
                )}
            {rateForm.rateSubmittedViaMCReview === 'NO' && (
                <>
                    <FormGroup>
                        <Fieldset legend="Rating period this report covers">
                            <span className={styles.requiredOptionalText}>
                                Required
                            </span>
                            <CustomDateRangePicker
                                className={styles.dateRangePicker}
                                startDateHint="mm/dd/yyyy"
                                startDateLabel="Start date"
                                startDateError={showFieldErrors(
                                    'rateDateStart'
                                )}
                                startDatePickerProps={{
                                    disabled: false,
                                    id: `${fieldNamePrefix}.rateDateStart`,
                                    name: `${fieldNamePrefix}.rateDateStart`,
                                    'aria-required': true,
                                    defaultValue: rateForm.rateDateStart,
                                    onChange: (val) =>
                                        setFieldValue(
                                            `${fieldNamePrefix}.rateDateStart`,
                                            formatUserInputDate(val)
                                        ),
                                }}
                                endDateHint="mm/dd/yyyy"
                                endDateLabel="End date"
                                endDateError={showFieldErrors('rateDateEnd')}
                                endDatePickerProps={{
                                    disabled: false,
                                    id: `${fieldNamePrefix}.rateDateEnd`,
                                    name: `${fieldNamePrefix}.rateDateEnd`,
                                    'aria-required': true,
                                    defaultValue: rateForm.rateDateEnd,
                                    onChange: (val) =>
                                        setFieldValue(
                                            `${fieldNamePrefix}.rateDateEnd`,
                                            formatUserInputDate(val)
                                        ),
                                }}
                            />
                        </Fieldset>
                    </FormGroup>
                    <FieldTextInput
                        id={`${fieldNamePrefix}.rateControlName`}
                        name={`${fieldNamePrefix}.rateControlName`}
                        label="Rate control name"
                        hint={
                            <>
                                Enter the rate control name assigned to your
                                rate submission by CMS.
                                <br />
                                For example:
                                <br />
                                Washington_BHO_20200101-20201231_Certification_20191002
                            </>
                        }
                        showError={false}
                        type="text"
                    />
                </>
            )}
        </>
    )
}
