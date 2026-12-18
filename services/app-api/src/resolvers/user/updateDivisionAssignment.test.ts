import {
    constructTestPostgresServer,
    executeGraphQLOperation,
} from '../../testHelpers/gqlHelpers'
import {
    FetchMcReviewSettingsDocument,
    type FetchMcReviewSettingsQuery,
    IndexUsersDocument,
    UpdateDivisionAssignmentDocument,
} from '../../gen/gqlClient'
import type { UserEdge } from '../../gen/gqlServer'
import type { InsertUserArgsType } from '../../postgres'
import { NewPostgresStore } from '../../postgres'
import { v4 as uuidv4 } from 'uuid'
import { sharedTestPrismaClient } from '../../testHelpers/storeHelpers'
import { assertAnError, assertAnErrorCode } from '../../testHelpers'
import { AuditAction, type Division } from '../../generated/client'
import {
    iterableCmsUsersMockData,
    testAdminUser,
} from '../../testHelpers/userHelpers'

describe('updateDivisionAssignment', () => {
    describe.each(iterableCmsUsersMockData)(
        'updateDivisionAssignment $userRole tests',
        ({ mockUser }) => {
            it('changes and clears CMS users division assignments and audits each update', async () => {
                const firstDivisionAssignment: Division = 'DMCO'
                const secondDivisionAssignment: Division = 'DMCP'
                const adminUser = testAdminUser()

                const prismaClient = await sharedTestPrismaClient()
                const postgresStore = NewPostgresStore(prismaClient)
                const server = await constructTestPostgresServer({
                    store: postgresStore,
                    context: {
                        user: adminUser,
                    },
                })

                const cmsUserID = uuidv4()
                const userToInsert: InsertUserArgsType = {
                    userID: cmsUserID,
                    ...mockUser({ id: cmsUserID, divisionAssignment: null }),
                }

                const newUser = await postgresStore.insertUser(userToInsert)
                if (newUser instanceof Error) {
                    throw newUser
                }

                // make the first update to the division assignment
                const firstUpdateRes = await executeGraphQLOperation(server, {
                    query: UpdateDivisionAssignmentDocument,
                    variables: {
                        input: {
                            cmsUserID: cmsUserID,
                            divisionAssignment: firstDivisionAssignment,
                        },
                    },
                })

                expect(firstUpdateRes.data).toBeDefined()
                expect(firstUpdateRes.errors).toBeUndefined()

                if (!firstUpdateRes.data) {
                    throw new Error('no data')
                }

                const firstUpdateToUser =
                    firstUpdateRes.data.updateDivisionAssignment.user
                expect(firstUpdateToUser.email).toBe(newUser.email)
                // division assignment should now be set
                expect(firstUpdateToUser.divisionAssignment).toBe(
                    firstDivisionAssignment
                )

                // make the second update to the division assignment
                const secondUpdateRes = await executeGraphQLOperation(server, {
                    query: UpdateDivisionAssignmentDocument,
                    variables: {
                        input: {
                            cmsUserID: cmsUserID,
                            divisionAssignment: secondDivisionAssignment,
                        },
                    },
                })

                expect(secondUpdateRes.data).toBeDefined()
                expect(secondUpdateRes.errors).toBeUndefined()

                if (!secondUpdateRes.data) {
                    throw new Error('no data')
                }

                const secondUpdateToUser =
                    secondUpdateRes.data.updateDivisionAssignment.user
                expect(secondUpdateToUser.email).toBe(newUser.email)
                expect(secondUpdateToUser.divisionAssignment).toBe(
                    secondDivisionAssignment
                )

                const clearResult = await executeGraphQLOperation(server, {
                    query: UpdateDivisionAssignmentDocument,
                    variables: {
                        input: { cmsUserID, divisionAssignment: null },
                    },
                })

                expect(clearResult.errors).toBeUndefined()
                expect(
                    clearResult.data?.updateDivisionAssignment.user
                        .divisionAssignment
                ).toBeNull()

                const storedUser = await prismaClient.user.findUniqueOrThrow({
                    where: { id: cmsUserID },
                })
                expect(storedUser.divisionAssignment).toBeNull()

                const indexResult = await executeGraphQLOperation(server, {
                    query: IndexUsersDocument,
                })
                expect(indexResult.errors).toBeUndefined()
                const indexedUser = indexResult.data?.indexUsers.edges.find(
                    ({ node }: UserEdge) => node.id === cmsUserID
                )?.node
                expect(indexedUser).toMatchObject({ divisionAssignment: null })

                const auditLogs = await prismaClient.userAudit.findMany({
                    where: { modifiedUserId: cmsUserID },
                    orderBy: { createdAt: 'asc' },
                })

                expect(auditLogs).toHaveLength(3)

                expect(auditLogs[0].action).toBe(
                    AuditAction.CHANGED_DIVISION_ASSIGNMENT
                )
                // we changed from null to a value, so priorValue should be null
                expect(auditLogs[0].priorValue).toBe(JSON.stringify(null))
                expect(auditLogs[0].updatedByUserId).toBe(adminUser.id)

                expect(auditLogs[1].action).toBe(
                    AuditAction.CHANGED_DIVISION_ASSIGNMENT
                )
                expect(auditLogs[1].priorValue).toBe(
                    JSON.stringify(firstDivisionAssignment)
                )
                expect(auditLogs[1].updatedByUserId).toBe(adminUser.id)

                expect(auditLogs[2]).toMatchObject({
                    action: AuditAction.CHANGED_DIVISION_ASSIGNMENT,
                    priorValue: JSON.stringify(secondDivisionAssignment),
                    updatedByUserId: adminUser.id,
                })
            })

            //State assignment cleanup: Change from DMCO to another division or null clears state assignments
            it.each([
                {
                    originalDivision: 'DMCO',
                    nextDivision: null,
                    clearsStates: true,
                },
                {
                    originalDivision: 'DMCO',
                    nextDivision: 'DMCP',
                    clearsStates: true,
                },
                {
                    originalDivision: 'DMCO',
                    nextDivision: 'OACT',
                    clearsStates: true,
                },
                {
                    originalDivision: 'DMCO',
                    nextDivision: 'DMCO',
                    clearsStates: false,
                },
                {
                    originalDivision: 'OACT',
                    nextDivision: null,
                    clearsStates: false,
                },
                {
                    originalDivision: 'OACT',
                    nextDivision: 'DMCP',
                    clearsStates: false,
                },
            ] as const)(
                'applies state assignment cleanup for $originalDivision to $nextDivision',
                async ({ originalDivision, nextDivision, clearsStates }) => {
                    const adminUser = testAdminUser()
                    const prismaClient = await sharedTestPrismaClient()
                    const postgresStore = NewPostgresStore(prismaClient)
                    const server = await constructTestPostgresServer({
                        store: postgresStore,
                        context: { user: adminUser },
                    })
                    const cmsUserID = uuidv4()
                    const user = await postgresStore.insertUser({
                        userID: cmsUserID,
                        ...mockUser({
                            id: cmsUserID,
                            divisionAssignment: originalDivision,
                        }),
                    })
                    if (user instanceof Error) throw user

                    const userBeforeUpdate = await prismaClient.user.update({
                        where: { id: cmsUserID },
                        data: {
                            stateAssignments: {
                                connect: [
                                    { stateCode: 'CA' },
                                    { stateCode: 'VA' },
                                ],
                            },
                        },
                        include: { stateAssignments: true },
                    })
                    const expectedStates = clearsStates ? [] : ['CA', 'VA']

                    const result = await executeGraphQLOperation(server, {
                        query: UpdateDivisionAssignmentDocument,
                        variables: {
                            input: {
                                cmsUserID,
                                divisionAssignment: nextDivision,
                            },
                        },
                    })
                    expect(result.errors).toBeUndefined()
                    expect(
                        result.data?.updateDivisionAssignment.user
                            .divisionAssignment
                    ).toBe(nextDivision)

                    const storedUser =
                        await prismaClient.user.findUniqueOrThrow({
                            where: { id: cmsUserID },
                            include: { stateAssignments: true },
                        })
                    expect(storedUser.divisionAssignment).toBe(nextDivision)
                    expect(
                        storedUser.stateAssignments
                            .map(({ stateCode }) => stateCode)
                            .sort()
                    ).toEqual(expectedStates)

                    const settings = await executeGraphQLOperation(server, {
                        query: FetchMcReviewSettingsDocument,
                    })
                    expect(settings.errors).toBeUndefined()
                    const stateRows:
                        | FetchMcReviewSettingsQuery['fetchMcReviewSettings']['stateAssignments']
                        | undefined =
                        settings.data?.fetchMcReviewSettings.stateAssignments
                    expect(
                        stateRows
                            ?.filter(({ assignedCMSUsers }) =>
                                assignedCMSUsers.some(
                                    ({ id }) => id === cmsUserID
                                )
                            )
                            .map(({ stateCode }) => stateCode)
                            .sort()
                    ).toEqual(expectedStates)

                    const auditLogs = await prismaClient.userAudit.findMany({
                        where: { modifiedUserId: cmsUserID },
                    })
                    expect(
                        auditLogs.find(
                            ({ action }) =>
                                action ===
                                AuditAction.CHANGED_DIVISION_ASSIGNMENT
                        )
                    ).toMatchObject({
                        priorValue: JSON.stringify(originalDivision),
                        updatedByUserId: adminUser.id,
                    })
                    const stateAudit = auditLogs.find(
                        ({ action }) =>
                            action === AuditAction.CHANGED_STATE_ASSIGNMENT
                    )
                    if (clearsStates) {
                        expect(stateAudit).toMatchObject({
                            priorValue: JSON.stringify(
                                userBeforeUpdate.stateAssignments
                            ),
                            updatedByUserId: adminUser.id,
                        })
                    } else {
                        expect(stateAudit).toBeUndefined()
                    }
                }
            )

            it('errors if called by a CMS user', async () => {
                const prismaClient = await sharedTestPrismaClient()
                const postgresStore = NewPostgresStore(prismaClient)
                const server = await constructTestPostgresServer({
                    store: postgresStore,
                    context: {
                        user: mockUser(),
                    },
                })

                // setup a user in the db for us to modify
                const cmsUserID = uuidv4()

                const updateRes = await executeGraphQLOperation(server, {
                    query: UpdateDivisionAssignmentDocument,
                    variables: {
                        input: {
                            cmsUserID: cmsUserID,
                            divisionAssignment: 'OACT',
                        },
                    },
                })

                expect(assertAnError(updateRes).message).toContain(
                    'user not authorized to modify assignments'
                )
                expect(assertAnErrorCode(updateRes)).toBe('FORBIDDEN')
            })
        }
    )

    it('errors if the target is not a CMS user', async () => {
        const prismaClient = await sharedTestPrismaClient()
        const postgresStore = NewPostgresStore(prismaClient)
        const server = await constructTestPostgresServer({
            store: postgresStore,
            context: {
                user: testAdminUser(),
            },
        })

        // setup a user in the db for us to modify
        const cmsUserID = uuidv4()
        const userToInsert: InsertUserArgsType = {
            userID: cmsUserID,
            role: 'STATE_USER',
            givenName: 'Zuko',
            familyName: 'Firebender',
            email: 'zuko@example.com',
            stateCode: 'VA',
        }

        const newUser = await postgresStore.insertUser(userToInsert)
        if (newUser instanceof Error) {
            throw newUser
        }

        const updateRes = await executeGraphQLOperation(server, {
            query: UpdateDivisionAssignmentDocument,
            variables: {
                input: {
                    cmsUserID: cmsUserID,
                    divisionAssignment: 'OACT',
                },
            },
        })

        expect(assertAnError(updateRes).message).toContain(
            'cmsUserID does not exist'
        )
        expect(assertAnErrorCode(updateRes)).toBe('BAD_USER_INPUT')
    })

    it('errors if the userID doesnt exist', async () => {
        const prismaClient = await sharedTestPrismaClient()
        const postgresStore = NewPostgresStore(prismaClient)
        const server = await constructTestPostgresServer({
            store: postgresStore,
            context: {
                user: testAdminUser(),
            },
        })

        // setup a user in the db for us to modify
        const cmsUserID = uuidv4()

        const updateRes = await executeGraphQLOperation(server, {
            query: UpdateDivisionAssignmentDocument,
            variables: {
                input: {
                    cmsUserID: cmsUserID,
                    divisionAssignment: 'OACT',
                },
            },
        })

        expect(assertAnError(updateRes).message).toContain(
            'cmsUserID does not exist'
        )
        expect(assertAnErrorCode(updateRes)).toBe('BAD_USER_INPUT')
    })

    it('errors if called by a state user', async () => {
        const prismaClient = await sharedTestPrismaClient()
        const postgresStore = NewPostgresStore(prismaClient)
        const server = await constructTestPostgresServer({
            store: postgresStore,
        })

        // setup a user in the db for us to modify
        const cmsUserID = uuidv4()

        const updateRes = await executeGraphQLOperation(server, {
            query: UpdateDivisionAssignmentDocument,
            variables: {
                input: {
                    cmsUserID: cmsUserID,
                    divisionAssignment: 'OACT',
                },
            },
        })

        expect(assertAnError(updateRes).message).toContain(
            'user not authorized to modify assignments'
        )
        expect(assertAnErrorCode(updateRes)).toBe('FORBIDDEN')
    })
})
