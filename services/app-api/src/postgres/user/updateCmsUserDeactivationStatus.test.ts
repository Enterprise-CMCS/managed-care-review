import { v4 as uuidv4 } from 'uuid'
import { sharedTestPrismaClient } from '../../testHelpers/storeHelpers'
import {
    testAdminUser,
    testCMSUser,
    testCMSApproverUser,
    testStateUser,
} from '../../testHelpers/userFactories'
import { NewPostgresStore, NotFoundError } from '../index'

describe('updateCmsUserDeactivationStatus', () => {
    it.each([testCMSUser(), testCMSApproverUser()])(
        'audits only status changes and preserves assignments for $role',
        async (user) => {
            const client = await sharedTestPrismaClient()
            const store = NewPostgresStore(client)
            const admin = await client.user.create({ data: testAdminUser() })
            const state = await client.state.create({
                data: { name: 'Test state' },
            })
            await client.user.create({
                data: {
                    ...user,
                    stateAssignments: {
                        connect: { stateCode: state.stateCode },
                    },
                },
            })

            for (const isDeactivated of [true, true, false]) {
                const result = await store.updateCmsUserDeactivationStatus(
                    user.id,
                    admin.id,
                    isDeactivated
                )
                expect(result).toMatchObject({ id: user.id, isDeactivated })
                expect(await store.findUser(user.id)).toMatchObject({
                    isDeactivated,
                    divisionAssignment: user.divisionAssignment,
                    stateAssignments: [{ stateCode: state.stateCode }],
                })
            }
            const audits = await client.userAudit.findMany({
                where: { modifiedUserId: user.id },
                orderBy: { createdAt: 'asc' },
            })
            expect(audits).toMatchObject(
                [false, true].map((priorValue) => ({
                    action: 'CHANGED_DEACTIVATION_STATUS',
                    updatedByUserId: admin.id,
                    priorValue,
                }))
            )
        }
    )

    it('rejects missing users and non-CMS roles without writing an audit', async () => {
        const client = await sharedTestPrismaClient()
        const store = NewPostgresStore(client)
        const admin = await client.user.create({ data: testAdminUser() })
        const stateUser = await client.user.create({ data: testStateUser() })
        for (const id of [uuidv4(), stateUser.id, admin.id]) {
            expect(
                await store.updateCmsUserDeactivationStatus(id, admin.id, true)
            ).toBeInstanceOf(NotFoundError)
        }
        expect(
            await client.userAudit.count({
                where: { updatedByUserId: admin.id },
            })
        ).toBe(0)
    })

    it('rolls back the status when the audit write fails', async () => {
        const client = await sharedTestPrismaClient()
        const admin = await client.user.create({ data: testAdminUser() })
        const user = await client.user.create({
            data: { ...testCMSUser(), stateAssignments: undefined },
        })
        const failingClient = client.$extends({
            query: {
                userAudit: {
                    create() {
                        throw new Error('Audit write failed')
                    },
                },
            },
        })
        const store = NewPostgresStore(failingClient)
        const result = await store.updateCmsUserDeactivationStatus(
            user.id,
            admin.id,
            true
        )
        expect(result).toEqual(new Error('Audit write failed'))
        expect(
            await client.user.findUniqueOrThrow({ where: { id: user.id } })
        ).toMatchObject({
            isDeactivated: false,
        })
    })
})
