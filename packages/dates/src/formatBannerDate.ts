import { formatToPacificTime } from './calendarDate'

export const formatBannerDate = (date?: Date | string | null) =>
    date ? `${formatToPacificTime(date)}` : 'Not available'
