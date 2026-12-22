import {
    hasReadPermissions,
    isUser,
    isCMSUser,
    isStateUser,
    toDomainUser,
} from './'
import { cmsUsersUnionSchema } from './UserType'
import { domainUserFromPrismaUser } from '../postgres/user/prismaDomainUser'
import {
    testAdminUser,
    testBusinessOwnerUser,
    testCMSApproverUser,
    testCMSUser,
    testHelpdeskUser,
    testReadOnlyUser,
    testStateUser,
} from '../testHelpers/userFactories'

describe('user type assertions', () => {
    it('isUser returns as expected', () => {
        expect(
            isUser({
                email: 'burroughs@dusable.org',
                role: 'CMS_USER',
            })
        ).toBe(true)
        expect(
            isUser({
                email: 'burroughs@dusable.org',
                role: 'OTHER_OTHER_USER',
                stateCode: 'IL',
            })
        ).toBe(false)
        expect(
            isUser({
                email: 'burroughs@dusable.org',
            })
        ).toBe(false)
    })

    it('isCMSUser returns as expected', () => {
        expect(
            isCMSUser({
                id: '2df24781-409c-4c3a-a044-398e7cde3c32',
                email: 'burroughs@dusable.org',
                role: 'CMS_USER',
                givenName: 'Margaret',
                familyName: 'Burroughs',
                stateAssignments: [],
            })
        ).toBe(true)
        expect(
            isCMSUser({
                id: '2df24781-409c-4c3a-a044-398e7cde3c32',
                email: 'burroughs@dusable.org',
                role: 'STATE_USER',
                stateCode: 'IL',
                givenName: 'Margaret',
                familyName: 'Burroughs',
            })
        ).toBe(false)
    })

    it('isStateUser returns as expected', () => {
        expect(
            isStateUser({
                id: '80a23f24-b185-4609-b195-dfde95103691',
                email: 'burroughs@dusable.org',
                role: 'STATE_USER',
                stateCode: 'IL',
                givenName: 'Margaret',
                familyName: 'Burroughs',
            })
        ).toBe(true)
        expect(
            isStateUser({
                id: '80a23f24-b185-4609-b195-dfde95103691',
                email: 'burroughs@dusable.org',
                role: 'CMS_USER',
                givenName: 'Margaret',
                familyName: 'Burroughs',
                stateAssignments: [],
            })
        ).toBe(false)
    })

    it.each([
        ['CMS user', testCMSUser(), true],
        ['CMS approver user', testCMSApproverUser(), true],
        ['admin user', testAdminUser(), true],
        ['help desk user', testHelpdeskUser(), true],
        ['business owner user', testBusinessOwnerUser(), true],
        ['read-only user', testReadOnlyUser(), true],
        ['state user', testStateUser(), false],
    ])(
        'hasReadPermissions returns the expected result for a %s',
        (_role, user, expected) => {
            expect(hasReadPermissions(user)).toBe(expected)
        }
    )
})

// isDeactivated tests for CMS users
describe.each([testCMSUser(), testCMSApproverUser()])('$role', (user) => {
    it.each([true, false])('preserves isDeactivated=%s', (isDeactivated) => {
        const row = {
            ...user,
            createdAt: new Date(),
            updatedAt: new Date(),
            stateCode: null,
            stateAssignments: [],
            divisionAssignment: user.divisionAssignment ?? null,
            isDeactivated,
        }

        for (const result of [
            domainUserFromPrismaUser(row),
            toDomainUser(row),
        ]) {
            expect(cmsUsersUnionSchema.parse(result).isDeactivated).toBe(
                isDeactivated
            )
        }
    })
})
