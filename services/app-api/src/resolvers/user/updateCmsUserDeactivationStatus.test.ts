import { UpdateCmsUserDeactivationStatusDocument } from '../../gen/gqlClient'
import {
    constructTestPostgresServer,
    executeGraphQLOperation,
} from '../../testHelpers/gqlHelpers'
import { sharedTestPrismaClient } from '../../testHelpers/storeHelpers'
import {
    testAdminUser,
    testBusinessOwnerUser,
    testCMSApproverUser,
    testCMSUser,
    testHelpdeskUser,
    testReadOnlyUser,
    testStateUser,
} from '../../testHelpers/userFactories'

const mutation = (cmsUserID: string, isDeactivated = true) => ({
    query: UpdateCmsUserDeactivationStatusDocument,
    variables: { input: { cmsUserID, isDeactivated } },
})

describe('updateCmsUserDeactivationStatus', () => {
    it.each([testCMSUser(), testCMSApproverUser()])(
        'allows an admin to deactivate and reactivate a $role',
        async (target) => {
            const client = await sharedTestPrismaClient()
            const admin = testAdminUser()
            const server = await constructTestPostgresServer({
                context: { user: admin },
            })
            await client.user.create({
                data: { ...target, stateAssignments: undefined },
            })
            for (const status of [true, false]) {
                const response = await executeGraphQLOperation(
                    server,
                    mutation(target.id, status)
                )
                expect(response.errors).toBeUndefined()
                expect(
                    response.data?.updateCmsUserDeactivationStatus.user
                ).toMatchObject({
                    id: target.id,
                    isDeactivated: status,
                })
            }
            expect(
                await client.userAudit.count({
                    where: {
                        modifiedUserId: target.id,
                        updatedByUserId: admin.id,
                        action: 'CHANGED_DEACTIVATION_STATUS',
                    },
                })
            ).toBe(2)
        }
    )

    it.each([
        testCMSUser(),
        testCMSApproverUser(),
        testStateUser(),
        testHelpdeskUser(),
        testBusinessOwnerUser(),
        testReadOnlyUser(),
    ])('denies a $role before calling the store', async (user) => {
        const update = vi.fn()
        const server = await constructTestPostgresServer({
            context: { user },
            store: { updateCmsUserDeactivationStatus: update },
        })
        const result = await executeGraphQLOperation(
            server,
            mutation(testCMSUser().id)
        )
        expect(result.errors?.[0].extensions?.code).toBe('FORBIDDEN')
        expect(update).not.toHaveBeenCalled()
    })

    it('denies OAuth requests even for an admin', async () => {
        const update = vi.fn()
        const server = await constructTestPostgresServer({
            context: {
                user: testAdminUser(),
                oauthClient: {
                    clientId: 'test-client',
                    grants: ['client_credentials'],
                    iss: 'mcreview-test',
                    scopes: [],
                    isDelegatedUser: false,
                },
            },
            store: { updateCmsUserDeactivationStatus: update },
        })
        const result = await executeGraphQLOperation(
            server,
            mutation(testCMSUser().id)
        )
        expect(result.errors?.[0].extensions).toMatchObject({
            code: 'FORBIDDEN',
            cause: 'INSUFFICIENT_OAUTH_GRANTS',
        })
        expect(update).not.toHaveBeenCalled()
    })

    it('rejects missing and non-CMS targets', async () => {
        const admin = testAdminUser()
        const server = await constructTestPostgresServer({
            context: { user: admin },
        })
        for (const id of [testCMSUser().id, admin.id]) {
            const result = await executeGraphQLOperation(server, mutation(id))
            expect(result.errors?.[0].extensions).toMatchObject({
                code: 'BAD_USER_INPUT',
                argumentName: 'cmsUserID',
                argumentValues: id,
            })
        }
    })

    it('returns a generic error if the store fails', async () => {
        const server = await constructTestPostgresServer({
            context: { user: testAdminUser() },
            store: {
                updateCmsUserDeactivationStatus: async () =>
                    new Error('internal details'),
            },
        })
        const result = await executeGraphQLOperation(
            server,
            mutation(testCMSUser().id)
        )
        expect(result.errors?.[0].extensions).toMatchObject({
            code: 'INTERNAL_SERVER_ERROR',
            cause: 'DB_ERROR',
        })
        expect(result.errors?.[0].message).not.toContain('internal details')
    })
})
