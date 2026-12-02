import * as Yup from 'yup'
import { dayjs } from '@mc-review/dates'
import { validateDateFormat } from '../../../../formHelpers'

Yup.addMethod(Yup.date, 'validateDateFormat', validateDateFormat)

// Rate control name is optional, so it has no rule here.
const ILOSAssociatedRateCertificationsSchema = Yup.object().shape({
    rateForms: Yup.array().of(
        Yup.object().shape({
            rateSubmittedViaMCReview: Yup.string().required(
                'You must select yes or no'
            ),
            linkRateSelect: Yup.string().when('rateSubmittedViaMCReview', {
                is: 'YES',
                then: (schema) =>
                    schema.required('You must select a rate certification'),
            }),
            // The rating period is asked only for a rate certification outside MC-Review
            rateDateStart: Yup.date().when('rateSubmittedViaMCReview', {
                is: 'NO',
                then: (schema) =>
                    schema
                        // @ts-ignore-next-line
                        .validateDateFormat('YYYY-MM-DD', true)
                        .defined('You must enter a start date')
                        .typeError(
                            'The start date must be in MM/DD/YYYY format, like 01/01/2030'
                        ),
            }),
            rateDateEnd: Yup.date().when('rateSubmittedViaMCReview', {
                is: 'NO',
                then: (schema) =>
                    schema
                        // @ts-ignore-next-line
                        .validateDateFormat('YYYY-MM-DD', true)
                        .defined('You must enter an end date')
                        .typeError(
                            'The end date must be in MM/DD/YYYY format, like 01/01/2030'
                        )
                        .when(
                            // The end date must be at least the day after the start date
                            'rateDateStart',
                            (
                                [rateDateStart]: [Date | undefined],
                                endDateSchema: Yup.DateSchema
                            ) => {
                                // dayjs reads a missing start date as today, so the start date is checked first
                                const startDate = dayjs(rateDateStart)
                                return rateDateStart && startDate.isValid()
                                    ? endDateSchema.min(
                                          startDate.add(1, 'day'),
                                          'The end date must come after the start date'
                                      )
                                    : endDateSchema
                            }
                        ),
            }),
        })
    ),
})

export { ILOSAssociatedRateCertificationsSchema }
