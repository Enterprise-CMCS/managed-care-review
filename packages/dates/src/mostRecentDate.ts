const isDate = (item: Date | undefined): item is Date => {
    return !!item
}

// Accept Date objects from domain code and ISO timestamps from GraphQL.
const mostRecentDate = (
    dates: ReadonlyArray<Date | string | null | undefined>
): Date | undefined => {
    const times = dates
        .filter((date) => date != null)
        .map((date) => new Date(date).getTime())
        .filter(Number.isFinite)
    if (times.length === 0) {
        console.error('Cannot calculate most recent date. No valid dates')
        return undefined
    }
    return new Date(Math.max(...times))
}

export { mostRecentDate, isDate }
