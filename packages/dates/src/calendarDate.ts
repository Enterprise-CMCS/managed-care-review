import { dayjs } from './dayjs'

const isCalendarDate = (date: Date | string) =>
    typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)

// GraphQL Date represents a day, not an instant. Use UTC for parsing and
// display so a calendar day never changes with the viewer's time zone.
const parseCalendarDate = (date: Date | string) =>
    isCalendarDate(date) ? dayjs.utc(date, 'YYYY-MM-DD', true) : dayjs(date)

/**
 * We store calendar dates in UTC for consistency. This formats a date time into 'MM/DD/YYYY' based on timezone.
 * @param date date to be formatted
 * @param timeZone Timezone formatted date should be in.
 * "UTC" is usually for displaying user inputted calendar dates like contract start/end dates.
 * "America/Los_Angeles" is usually for displaying app generated timestamps, where timezones are important. This should be
 * only used for display and not saving. We have decided to show these types of dates in "America/Los_Angeles" in the app.
 */
function formatCalendarDate(
    date: Date | string | null | undefined,
    timeZone: 'UTC' | 'America/Los_Angeles'
): string {
    if (!date) return ''
    const parsed = parseCalendarDate(date)
    if (!parsed.isValid()) return ''

    const displayDate = isCalendarDate(date) ? parsed : parsed.tz(timeZone)
    return displayDate.format('MM/DD/YYYY')
}

/**
 * We store calendar dates in UTC for consistency. This formats a date time into 'MM/DD/YYYY h:mma timezone'.
 * "America/Los_Angeles" (PT) is usually for displaying app generated timestamps, where timezones are important. This should
 * be only used for display and not saving. We have decided to show these types of dates in "America/Los_Angeles" in the app
 * @param date date to be formatted
 */
function formatToPacificTime(date: Date | string | null | undefined): string {
    if (!date || !dayjs(date).isValid()) {
        return ''
    }
    const formattedDate = dayjs(date)
        .tz('America/Los_Angeles')
        .format('MM/DD/YYYY h:mma')
    return `${formattedDate} PT`
}

function formatRateNameDate(date: Date | string | null | undefined): string {
    const parsed = date ? parseCalendarDate(date) : undefined
    return parsed?.isValid() ? parsed.utc().format('YYYYMMDD') : ''
}

function formatUserInputDate(initialValue?: string): string | undefined {
    if (!initialValue) return initialValue
    if (!isValidDateString(initialValue)) return initialValue

    const dayjsValue = dayjs(initialValue)
    return initialValue && dayjsValue.isValid()
        ? dayjs(initialValue).format('YYYY-MM-DD')
        : initialValue
}

//checks user's date entry for completenes and date logic compliance
function isValidDateString(value: string): boolean {
    if (!value) return false

    // already in internal YYYY-MM-DD format
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return dayjs(value, 'YYYY-MM-DD', true).isValid()
    }

    // must match MM/DD/YYYY or M/D/YYYY user input format
    if (!/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(value)) return false

    // strict parse and cross-check to catch impossible dates like 2/30 or 14/15
    //const parsed = dayjs(value, 'M/D/YYYY', true)
    const parsed = dayjs(value, ['M/D/YYYY', 'MM/DD/YYYY'], true)
    if (!parsed.isValid()) return false

    const [month, day, year] = value.split('/').map((p) => parseInt(p, 10))
    return (
        parsed.month() === month - 1 &&
        parsed.date() === day &&
        parsed.year() === year
    )
}

export {
    formatCalendarDate,
    formatRateNameDate,
    formatToPacificTime,
    formatUserInputDate,
    isValidDateString,
}
