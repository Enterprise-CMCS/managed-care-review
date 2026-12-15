import type {
    CmsUserFragmentFragment,
    CmsUsersUnion,
    FetchCurrentUserQuery,
    OauthUserFragmentFragment,
    OAuthUser,
    StateUser,
    StateUserFragmentFragment,
    User,
} from '../gen/gqlClient'
import { mockMNState, stateResponse } from './stateMock'

function cmsUserResponse(user: CmsUsersUnion) {
    const fields = {
        ...user,
        divisionAssignment: user.divisionAssignment ?? null,
        stateAssignments: user.stateAssignments.map(stateResponse),
    } satisfies Omit<CmsUserFragmentFragment, '__typename'>
    const typename =
        user.__typename ??
        (user.role === 'CMS_APPROVER_USER' ? 'CMSApproverUser' : 'CMSUser')
    return { ...fields, __typename: typename }
}

function stateUserResponse(user: StateUser) {
    return {
        ...user,
        __typename: 'StateUser',
        state: stateResponse(user.state),
    } satisfies StateUserFragmentFragment & Pick<StateUser, '__typename'>
}

function oauthUserResponse(user: OAuthUser): OauthUserFragmentFragment {
    return 'stateAssignments' in user
        ? cmsUserResponse(user)
        : { ...user, __typename: 'AdminUser' }
}

const typenameByRole = new Map<string, NonNullable<User['__typename']>>([
    ['ADMIN_USER', 'AdminUser'],
    ['BUSINESSOWNER_USER', 'BusinessOwnerUser'],
    ['HELPDESK_USER', 'HelpdeskUser'],
    ['READONLY_USER', 'ReadOnlyUser'],
    ['CMS_USER', 'CMSUser'],
    ['CMS_APPROVER_USER', 'CMSApproverUser'],
    ['STATE_USER', 'StateUser'],
])

// Keep partial overrides usable without returning an incomplete current user.
function userResponse(
    user: Partial<User>
): FetchCurrentUserQuery['fetchCurrentUser'] {
    const fields = {
        id: user.id ?? 'foo-id',
        email: user.email ?? 'bob@dmas.mn.gov',
        givenName: user.givenName ?? 'bob',
        familyName: user.familyName ?? 'ddmas',
    }
    const role = user.role
    const __typename =
        user.__typename ??
        (role ? typenameByRole.get(role) : undefined) ??
        ('stateAssignments' in user ? 'CMSUser' : 'StateUser')
    switch (__typename) {
        case 'AdminUser':
            return { ...fields, __typename, role: role ?? 'ADMIN_USER' }
        case 'BusinessOwnerUser':
            return { ...fields, __typename, role: role ?? 'BUSINESSOWNER_USER' }
        case 'HelpdeskUser':
            return { ...fields, __typename, role: role ?? 'HELPDESK_USER' }
        case 'ReadOnlyUser':
            return { ...fields, __typename, role: role ?? 'READONLY_USER' }
        case 'CMSUser':
        case 'CMSApproverUser':
            return cmsUserResponse({
                ...fields,
                __typename,
                role:
                    role ??
                    (__typename === 'CMSApproverUser'
                        ? 'CMS_APPROVER_USER'
                        : 'CMS_USER'),
                stateAssignments:
                    'stateAssignments' in user
                        ? (user.stateAssignments ?? [])
                        : [],
                divisionAssignment:
                    'divisionAssignment' in user
                        ? user.divisionAssignment
                        : null,
            })
        case 'StateUser':
            return stateUserResponse({
                ...fields,
                role: role ?? 'STATE_USER',
                state:
                    'state' in user && user.state ? user.state : mockMNState(),
            })
    }
}

export { cmsUserResponse, oauthUserResponse, stateUserResponse, userResponse }
