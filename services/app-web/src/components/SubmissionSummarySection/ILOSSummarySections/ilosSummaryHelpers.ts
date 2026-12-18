import { formatCalendarDate } from '@mc-review/dates'

// Rating periods on the ILOS summary sections read "07/01/2023 - 06/30/2024".
// Returns undefined when either date is missing, so DataDetail can flag it.
const formatILOSRatingPeriod = (
    startDate: string | null | undefined,
    endDate: string | null | undefined
): string | undefined =>
    startDate && endDate
        ? `${formatCalendarDate(startDate, 'UTC')} - ${formatCalendarDate(endDate, 'UTC')}`
        : undefined

export { formatILOSRatingPeriod }
