import type {
    StateUserType,
    CMSUserType,
    UserType,
    AdminUserType,
    HelpdeskUserType,
    BusinessOwnerUserType,
    CMSApproverUserType,
    ReadOnlyUserType,
    UserRoles,
} from './UserType'
import type { User as PrismaUser } from '../generated/client'

function isUser(user: unknown): user is UserType {
    if (user && typeof user === 'object') {
        if ('role' in user) {
            const roleUser = user as { role: unknown }
            if (typeof roleUser.role === 'string') {
                if (
                    roleUser.role === 'STATE_USER' ||
                    roleUser.role === 'CMS_USER'
                ) {
                    return true
                }
            }
        }
    }

    return false
}

function isStateUser(user: UserType): user is StateUserType {
    return user.role === 'STATE_USER'
}

function isCMSUser(user: UserType): user is CMSUserType {
    return user.role === 'CMS_USER'
}

function isCMSApproverUser(user: UserType): user is CMSUserType {
    return user.role === 'CMS_APPROVER_USER'
}

function isAdminUser(user: UserType): user is AdminUserType {
    return user.role === 'ADMIN_USER'
}

function isHelpdeskUser(user: UserType): user is HelpdeskUserType {
    return user.role === 'HELPDESK_USER'
}

function isBusinessOwnerUser(user: UserType): user is BusinessOwnerUserType {
    return user.role === 'BUSINESSOWNER_USER'
}

function isReadOnlyUser(user: UserType): user is ReadOnlyUserType {
    return user.role === 'READONLY_USER'
}

function toDomainUser(user: PrismaUser): UserType {
    switch (user.role) {
        case 'ADMIN_USER':
            return user as AdminUserType
        case 'HELPDESK_USER':
            return user as HelpdeskUserType
        case 'BUSINESSOWNER_USER':
            return user as BusinessOwnerUserType
        case 'READONLY_USER':
            return user as ReadOnlyUserType
        case 'CMS_USER':
            return {
                id: user.id,
                role: 'CMS_USER',
                email: user.email,
                givenName: user.givenName,
                familyName: user.familyName,
                divisionAssignment: user.divisionAssignment,
                isDeactivated: user.isDeactivated,
                stateAssignments: [],
            } as CMSUserType
        case 'CMS_APPROVER_USER':
            return {
                id: user.id,
                role: 'CMS_APPROVER_USER',
                email: user.email,
                givenName: user.givenName,
                familyName: user.familyName,
                divisionAssignment: user.divisionAssignment,
                isDeactivated: user.isDeactivated,
                stateAssignments: [],
            } as CMSApproverUserType
        case 'STATE_USER':
            return user as StateUserType
    }
}

// Users with CMS reviewer and approver permissions
function hasCMSPermissions(
    user: UserType
): user is CMSUserType | CMSApproverUserType {
    const authorizedCMSUsers: UserRoles[] = ['CMS_USER', 'CMS_APPROVER_USER']

    return authorizedCMSUsers.includes(user.role)
}

// Users with admin permissions
function hasAdminPermissions(
    user: UserType
): user is AdminUserType | HelpdeskUserType | BusinessOwnerUserType {
    const authorizedAdmins: UserRoles[] = [
        'ADMIN_USER',
        'HELPDESK_USER',
        'BUSINESSOWNER_USER',
    ]

    return authorizedAdmins.includes(user.role)
}

// Users allowed to view (read) submissions and other non-admin data.
// This is the CMS-level read surface plus the dedicated read-only role.
// It intentionally does NOT grant any mutation ability — mutations gate on
// hasCMSPermissions / hasAdminPermissions / isStateUser, none of which
// include READONLY_USER.
function hasReadPermissions(user: UserType): boolean {
    return (
        hasCMSPermissions(user) ||
        hasAdminPermissions(user) ||
        isReadOnlyUser(user)
    )
}

export {
    isUser,
    isCMSUser,
    isCMSApproverUser,
    isStateUser,
    isAdminUser,
    toDomainUser,
    isHelpdeskUser,
    isBusinessOwnerUser,
    isReadOnlyUser,
    hasAdminPermissions,
    hasCMSPermissions,
    hasReadPermissions,
}
