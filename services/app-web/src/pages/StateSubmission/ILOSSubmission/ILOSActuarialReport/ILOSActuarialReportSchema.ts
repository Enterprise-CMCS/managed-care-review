import * as Yup from 'yup'
import dayjs from 'dayjs'
import {
    validateFileItemsList,
    validateDateFormat,
} from '../../../../formHelpers'

Yup.addMethod(Yup.date, 'validateDateFormat', validateDateFormat)

// Errors in the error summary are ordered by the position of each key in the yup object,
// so keep these in the same order as the fields on the page.
export const ILOSActuarialReportFormSchema = () =>
    Yup.object().shape({
        ilosDocuments: validateFileItemsList({ required: true }),
        programIDs: Yup.array().min(1, 'You must select at least one program'),
        ilosRateDateStart: Yup.date()
            // @ts-ignore-next-line
            .validateDateFormat('YYYY-MM-DD', true)
            .typeError(
                'The start date must be in MM/DD/YYYY format, like 01/01/2030'
            )
            .defined('You must enter a start date'),
        ilosRateDateEnd: Yup.date()
            // @ts-ignore-next-line
            .validateDateFormat('YYYY-MM-DD', true)
            .typeError(
                'The end date must be in MM/DD/YYYY format, like 01/01/2030'
            )
            .defined('You must enter an end date')
            .when(
                // ilosRateDateEnd must be at minimum the day after start
                'ilosRateDateStart',
                (
                    [ilosRateDateStart]: [Date | undefined],
                    schema: Yup.DateSchema
                ) => {
                    const startDate = dayjs(ilosRateDateStart)
                    return ilosRateDateStart && startDate.isValid()
                        ? schema.min(
                              startDate.add(1, 'day'),
                              'The end date must come after the start date'
                          )
                        : schema
                }
            ),
    })
