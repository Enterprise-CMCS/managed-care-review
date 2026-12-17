import type { StateCodeType } from '@mc-review/submissions'
import type { Division } from '../../generated/client'
import { AuditAction } from '../../generated/client'
import type { CMSUsersUnionType } from '../../domain-models'
import { domainUserFromPrismaUser } from './prismaDomainUser'
import { NotFoundError, UserInputPostgresError } from '../postgresErrors'
import type { ExtendedPrismaClient } from '../prismaClient'
import { runTransactionWithRowLock } from '../prismaHelpers'

export async function updateCmsUserProperties(
    client: ExtendedPrismaClient,
    userID: string,
    idOfUserPerformingUpdate: string,
    stateCodes?: StateCodeType[],
    divisionAssignment?: Division | null,
    description?: string | null
): Promise<CMSUsersUnionType | Error> {
    if (stateCodes?.length === 0) {
        return new UserInputPostgresError(
            'cannot update stateAssignments with empty assignment array.'
        )
    }

    return runTransactionWithRowLock({
        client,
        operationName: 'updateCmsUserProperties',
        table: 'User',
        id: userID,
        transaction: async (tx) => {
            const userBeforeUpdate = await tx.user.findUnique({
                where: {
                    id: userID,
                    role: {
                        in: ['CMS_USER', 'CMS_APPROVER_USER'],
                    },
                },
                include: {
                    stateAssignments: true,
                },
            })

            if (!userBeforeUpdate) {
                return new NotFoundError('user to update was not found')
            }

            const hasDivisionUpdate = divisionAssignment !== undefined
            const leavesDmco =
                userBeforeUpdate.divisionAssignment === 'DMCO' &&
                hasDivisionUpdate &&
                divisionAssignment !== 'DMCO'

            // Clears state assignments when CMS user is unassigned from DMCO division
            const statesWithCode = leavesDmco
                ? []
                : stateCodes?.map((stateCode) => ({ stateCode }))

            const updatedUser = await tx.user.update({
                where: {
                    id: userID,
                },
                data: {
                    stateAssignments: statesWithCode && {
                        set: statesWithCode,
                    },
                    divisionAssignment,
                },
                include: {
                    stateAssignments: {
                        orderBy: {
                            stateCode: 'asc',
                        },
                    },
                },
            })

            const priorStateAssignments = JSON.stringify(
                userBeforeUpdate.stateAssignments
            )
            const auditEntries = [
                {
                    modifiedUserId: userID,
                    updatedByUserId: idOfUserPerformingUpdate,
                    action: hasDivisionUpdate
                        ? AuditAction.CHANGED_DIVISION_ASSIGNMENT
                        : AuditAction.CHANGED_STATE_ASSIGNMENT,
                    priorValue: hasDivisionUpdate
                        ? JSON.stringify(userBeforeUpdate.divisionAssignment)
                        : priorStateAssignments,
                    description,
                },
            ]
            if (leavesDmco && userBeforeUpdate.stateAssignments.length) {
                auditEntries.push({
                    modifiedUserId: userID,
                    updatedByUserId: idOfUserPerformingUpdate,
                    action: AuditAction.CHANGED_STATE_ASSIGNMENT,
                    priorValue: priorStateAssignments,
                    description: 'Cleared state assignments after leaving DMCO',
                })
            }
            await tx.userAudit.createMany({ data: auditEntries })

            const domainUser = domainUserFromPrismaUser(updatedUser)
            if (domainUser instanceof Error) {
                return domainUser
            }
            if (
                domainUser.role !== 'CMS_USER' &&
                domainUser.role !== 'CMS_APPROVER_USER'
            ) {
                return new Error(
                    'UNEXPECTED EXCEPTION: should have gotten a CMS user back'
                )
            }
            return domainUser
        },
    })
}
