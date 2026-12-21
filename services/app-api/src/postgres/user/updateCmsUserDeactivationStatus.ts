import { hasCMSPermissions, type CMSUsersUnionType } from '../../domain-models'
import { AuditAction } from '../../generated/client'
import { NotFoundError } from '../postgresErrors'
import type { ExtendedPrismaClient } from '../prismaClient'
import { runTransactionWithRowLock } from '../prismaHelpers'
import { domainUserFromPrismaUser } from './prismaDomainUser'

export async function updateCmsUserDeactivationStatus(
    client: ExtendedPrismaClient,
    userID: string,
    idOfUserPerformingUpdate: string,
    isDeactivated: boolean
): Promise<CMSUsersUnionType | Error> {
    return runTransactionWithRowLock({
        client,
        operationName: 'updateCmsUserDeactivationStatus',
        table: 'User',
        id: userID,
        transaction: async (tx) => {
            const user = await tx.user.findUnique({
                where: { id: userID },
                include: {
                    stateAssignments: { orderBy: { stateCode: 'asc' } },
                },
            })
            if (!user) {
                return new NotFoundError('CMS user to update was not found')
            }

            const domainUser = domainUserFromPrismaUser(user)
            if (domainUser instanceof Error) return domainUser
            if (!hasCMSPermissions(domainUser)) {
                return new NotFoundError('CMS user to update was not found')
            }
            if (user.isDeactivated === isDeactivated) return domainUser

            const updated = await tx.user.update({
                where: { id: userID },
                data: { isDeactivated },
                select: { isDeactivated: true, updatedAt: true },
            })
            await tx.userAudit.create({
                data: {
                    modifiedUserId: userID,
                    updatedByUserId: idOfUserPerformingUpdate,
                    action: AuditAction.CHANGED_DEACTIVATION_STATUS,
                    priorValue: user.isDeactivated,
                    description: isDeactivated
                        ? 'Deactivated CMS user'
                        : 'Reactivated CMS user',
                },
            })

            return { ...domainUser, ...updated }
        },
    })
}
