import { MockLink } from '@apollo/client/testing'
import { ServerError } from '@apollo/client'
import {
    CmsUser,
    FetchCurrentUserDocument,
    FetchCurrentUserQuery,
    User as UserType,
    AdminUser,
    IndexUsersDocument,
    IndexUsersQuery,
    StateUser,
    HelpdeskUser,
    CmsApproverUser,
    BusinessOwnerUser,
    IndexUsersPayload,
    UserEdge,
    UpdateStateAssignmentsByStateMutation,
    UpdateStateAssignmentsByStateDocument,
    UpdateStateAssignmentsByStateMutationVariables,
} from '../gen/gqlClient'

import { userResponse } from './userResponseFixtures'
import { mockMNState } from './stateMock'
import { GraphQLError } from 'graphql/index'
function mockValidUser(userData?: Partial<StateUser>): StateUser {
    return Object.assign(
        {},
        {
            __typename: 'StateUser' as const,
            id: 'foo-id',
            state: mockMNState(),
            role: 'STATE_USER',
            givenName: 'bob',
            familyName: 'ddmas',
            email: 'bob@dmas.mn.gov',
        },
        userData
    )
}

const mockValidStateUser = (userData?: Partial<StateUser>): StateUser => {
    return mockValidUser(userData)
}

function mockValidCMSUser(userData?: Partial<CmsUser>): CmsUser {
    return Object.assign(
        {},
        {
            __typename: 'CMSUser' as const,
            id: 'bar-id',
            role: 'CMS_USER',
            givenName: 'bob',
            familyName: 'ddmas',
            email: 'bob@dmas.mn.gov',
            divisionAssignment: 'DMCO',
            stateAssignments: [],
        },
        userData
    )
}

function mockValidCMSApproverUser(
    userData?: Partial<CmsApproverUser>
): CmsApproverUser {
    return Object.assign(
        {},
        {
            __typename: 'CMSApproverUser' as const,
            id: 'bar-id',
            role: 'CMS_APPROVER_USER',
            givenName: 'bob',
            familyName: 'ddmas',
            email: 'bob@dmas.mn.gov',
            divisionAssignment: 'DMCO',
            stateAssignments: [],
            ...userData,
        },
        userData
    )
}

function mockValidAdminUser(userData?: Partial<AdminUser>): AdminUser {
    return Object.assign(
        {},
        {
            __typename: 'AdminUser' as const,
            id: 'bar-id',
            role: 'ADMIN_USER',
            givenName: 'bobadmin',
            familyName: 'ddmas',
            email: 'bobadmin@dmas.mn.gov',
        },
        userData
    )
}

function mockValidHelpDeskUser(userData?: Partial<HelpdeskUser>): HelpdeskUser {
    return Object.assign(
        {},
        {
            __typename: 'HelpdeskUser' as const,
            id: 'bar-id',
            role: 'HELPDESK_USER',
            givenName: 'bob',
            familyName: 'ddmas',
            email: 'bob@dmas.mn.gov',
            ...userData,
        },
        userData
    )
}

function mockValidBusinessOwnerUser(
    userData?: Partial<BusinessOwnerUser>
): BusinessOwnerUser {
    return {
        __typename: 'BusinessOwnerUser',
        id: 'bar-id',
        role: 'BUSINESSOWNER_USER',
        givenName: 'bob',
        familyName: 'ddmas',
        email: 'bob@dmas.mn.gov',
        ...userData,
    }
}

type fetchCurrentUserMockProps = {
    user?: UserType | Partial<UserType>
    statusCode: 200 | 403 | 500
}
const fetchCurrentUserMock = ({
    user = mockValidUser(), // defaults to logged in state user, we can override though from test
    statusCode,
}: fetchCurrentUserMockProps): MockLink.MockedResponse<FetchCurrentUserQuery> => {
    const mockError = (message: string, statusCode?: number) => {
        return new ServerError(message, {
            response: new Response('', { status: statusCode || 400 }),
            bodyText: '',
        })
    }
    switch (statusCode) {
        case 200:
            return {
                request: { query: FetchCurrentUserDocument },
                result: {
                    data: {
                        fetchCurrentUser: userResponse(user),
                    },
                },
            }
        case 403:
            return {
                request: { query: FetchCurrentUserDocument },
                error: mockError('You are not logged in', 403),
            }
        default:
            return {
                request: { query: FetchCurrentUserDocument },
                error: mockError('A network error occurred', 500),
            }
    }
}

const indexUsersQueryMock = (
    users?: UserType[]
): MockLink.MockedResponse<IndexUsersQuery> => {
    const indexUsers = {
        ...({ __typename: 'IndexUsersPayload' } satisfies Pick<
            IndexUsersPayload,
            '__typename'
        >),
        totalCount: users?.length ?? 1,
        edges: (
            users ?? [
                mockValidCMSUser({
                    id: '1',
                    familyName: 'Hotman',
                    givenName: 'Zuko',
                    divisionAssignment: null,
                    email: 'zuko@example.com',
                }),
            ]
        ).map((user) => ({
            ...({ __typename: 'UserEdge' } satisfies Pick<
                UserEdge,
                '__typename'
            >),
            node: userResponse(user),
        })),
    } satisfies IndexUsersQuery['indexUsers']

    return {
        request: {
            query: IndexUsersDocument,
        },
        result: {
            data: {
                indexUsers: indexUsers,
            },
        },
    }
}

const indexUsersQueryFailMock = (): MockLink.MockedResponse<GraphQLError> => {
    const graphQLError = new GraphQLError(
        'Error fetching email settings data.',
        {
            extensions: {
                code: 'INTERNAL_SERVER_ERROR',
                cause: 'DB Error',
            },
        }
    )
    return {
        request: {
            query: IndexUsersDocument,
        },
        result: {
            data: null,
            errors: [graphQLError],
        },
    }
}

// I could not figure out how to have more generic users work down here,
// I had to specify all the user data in the data: section. If it was typed at all
// the type checking would fail.
function updateStateAssignmentsMutationMockSuccess(
    stateCode: string = 'CA',
    userIDs: string[] = ['1', '2']
): MockLink.MockedResponse<
    UpdateStateAssignmentsByStateMutation,
    UpdateStateAssignmentsByStateMutationVariables
> {
    return {
        request: {
            query: UpdateStateAssignmentsByStateDocument,
            variables: {
                input: {
                    stateCode,
                    assignedUsers: userIDs,
                },
            },
        },
        result: {
            data: {
                updateStateAssignmentsByState: {
                    stateCode,
                    assignedUsers: userIDs.map((id) => ({
                        __typename: 'CMSUser',
                        role: 'CMS_USER',
                        id,
                        familyName: 'Hotman',
                        givenName: 'Zuko',
                        divisionAssignment: 'OACT',
                        email: 'zuko@example.com',
                        stateAssignments: [
                            {
                                __typename: 'State',
                                code: 'CA',
                                name: 'California',
                                programs: [],
                            },
                        ],
                    })),
                },
            },
        },
    }
}

function updateStateAssignmentsMutationMockFailure(
    stateCode: string = 'CA',
    userIDs: string[] = ['1', '2']
): MockLink.MockedResponse<GraphQLError> {
    const graphQLError = new GraphQLError(
        'Error fetching email settings data.',
        {
            extensions: {
                code: 'INTERNAL_SERVER_ERROR',
                cause: 'DB Error',
            },
        }
    )
    return {
        request: {
            query: UpdateStateAssignmentsByStateDocument,
            variables: {
                input: {
                    stateCode,
                    assignedUsers: userIDs,
                },
            },
        },
        result: {
            data: null,
            errors: [graphQLError],
        },
    }
}

const iterableCmsUsersMockData: {
    userRole: 'CMS_USER' | 'CMS_APPROVER_USER'
    mockUser: <T>(userData?: Partial<T>) => CmsUser | CmsApproverUser
}[] = [
    {
        userRole: 'CMS_USER',
        mockUser: mockValidCMSUser,
    },
    {
        userRole: 'CMS_APPROVER_USER',
        mockUser: mockValidCMSApproverUser,
    },
]

const iterableAdminUsersMockData: {
    userRole: 'HELPDESK_USER' | 'BUSINESSOWNER_USER' | 'ADMIN_USER'
    mockUser: <T>(
        userData?: Partial<T>
    ) => AdminUser | BusinessOwnerUser | HelpdeskUser
}[] = [
    {
        userRole: 'ADMIN_USER',
        mockUser: mockValidAdminUser,
    },
    {
        userRole: 'BUSINESSOWNER_USER',
        mockUser: mockValidBusinessOwnerUser,
    },
    {
        userRole: 'HELPDESK_USER',
        mockUser: mockValidHelpDeskUser,
    },
]

const iterableNonCMSUsersMockData: {
    userRole:
        'HELPDESK_USER' | 'BUSINESSOWNER_USER' | 'ADMIN_USER' | 'STATE_USER'
    mockUser: <T>(
        userData?: Partial<T>
    ) => AdminUser | BusinessOwnerUser | HelpdeskUser | StateUser
}[] = [
    {
        userRole: 'ADMIN_USER',
        mockUser: mockValidAdminUser,
    },
    {
        userRole: 'BUSINESSOWNER_USER',
        mockUser: mockValidBusinessOwnerUser,
    },
    {
        userRole: 'HELPDESK_USER',
        mockUser: mockValidHelpDeskUser,
    },
    {
        userRole: 'STATE_USER',
        mockUser: mockValidStateUser,
    },
]

export {
    fetchCurrentUserMock,
    mockValidStateUser,
    mockValidCMSUser,
    mockValidUser,
    mockValidAdminUser,
    indexUsersQueryMock,
    mockValidHelpDeskUser,
    mockValidCMSApproverUser,
    iterableCmsUsersMockData,
    mockValidBusinessOwnerUser,
    iterableAdminUsersMockData,
    indexUsersQueryFailMock,
    updateStateAssignmentsMutationMockSuccess,
    updateStateAssignmentsMutationMockFailure,
    iterableNonCMSUsersMockData,
}
