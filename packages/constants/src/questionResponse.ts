import type { ConsolidatedContractStatus } from './gen/gqlSchema'

const adminResponseAllowedStatuses: ConsolidatedContractStatus[] = [
    'UNLOCKED',
    'SUBMITTED',
    'RESUBMITTED',
    'APPROVED',
] as const

const isAdminQuestionResponseAllowedStatus = (
    status: string | undefined | null
): boolean =>
    !!status &&
    adminResponseAllowedStatuses.some(
        (allowedStatus) => allowedStatus === status
    )

export { adminResponseAllowedStatuses, isAdminQuestionResponseAllowedStatus }
