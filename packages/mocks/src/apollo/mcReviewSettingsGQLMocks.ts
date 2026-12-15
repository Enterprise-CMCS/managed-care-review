import { MockLink } from '@apollo/client/testing'
import {
    FetchMcReviewSettingsDocument,
    FetchMcReviewSettingsPayload,
    EmailConfiguration,
    StateAssignment,
    FetchMcReviewSettingsQuery,
} from '../gen/gqlClient'
import { mockMNState } from './stateMock'
import { v4 as uuidv4 } from 'uuid'
import { GraphQLError } from 'graphql/index'

const fetchMcReviewSettingsMock =
    (): MockLink.MockedResponse<FetchMcReviewSettingsQuery> => {
        return {
            request: {
                query: FetchMcReviewSettingsDocument,
                variables: {},
            },
            result: {
                data: {
                    fetchMcReviewSettings: {
                        ...({
                            __typename: 'FetchMcReviewSettingsPayload',
                        } satisfies Pick<
                            FetchMcReviewSettingsPayload,
                            '__typename'
                        >),
                        emailConfiguration: {
                            ...({
                                __typename: 'EmailConfiguration',
                            } satisfies Pick<EmailConfiguration, '__typename'>),
                            emailSource: 'local@example.com',
                            devReviewTeamEmails: ['test@example.com'],
                            cmsReviewHelpEmailAddress: 'mcog@example.com',
                            cmsRateHelpEmailAddress: 'rates@example.com',
                            helpDeskEmail: 'helpdesk@example.com',
                            oactEmails: ['testOact@example.com'],
                            dmcpReviewEmails: ['testDmcpReview@example.com'],
                            dmcpSubmissionEmails: [
                                'testDmcpSubmission@example.com',
                            ],
                            dmcoEmails: ['testDmco@example.com'],
                        },
                        stateAssignments: [
                            {
                                ...({
                                    __typename: 'StateAssignment',
                                } satisfies Pick<
                                    StateAssignment,
                                    '__typename'
                                >),
                                stateCode: 'MN' as const,
                                name: 'Minnesota',
                                assignedCMSUsers: [
                                    {
                                        __typename: 'CMSUser' as const,
                                        id: uuidv4(),
                                        role: 'CMS_USER',
                                        givenName: 'cmsUser1',
                                        familyName: 'cmsUser1',
                                        email: 'testMN@example.com',
                                        divisionAssignment: 'DMCO',
                                        stateAssignments: [
                                            mockMNState(),
                                            {
                                                code: 'OH',
                                                name: 'Ohio',
                                                programs: [],
                                            },
                                        ],
                                    },
                                    {
                                        __typename: 'CMSApproverUser' as const,
                                        id: uuidv4(),
                                        role: 'CMS_APPROVER_USER',
                                        givenName: 'cmsApproverUser1',
                                        familyName: 'cmsApproverUser1',
                                        email: 'cmsApproverUser1@dmas.mn.gov',
                                        divisionAssignment: 'DMCO',
                                        stateAssignments: [mockMNState()],
                                    },
                                ],
                            },
                            {
                                ...({
                                    __typename: 'StateAssignment',
                                } satisfies Pick<
                                    StateAssignment,
                                    '__typename'
                                >),
                                stateCode: 'OH' as const,
                                name: 'Ohio',
                                assignedCMSUsers: [
                                    {
                                        __typename: 'CMSUser' as const,
                                        id: uuidv4(),
                                        role: 'CMS_USER',
                                        givenName: 'cmsUser2',
                                        familyName: 'cmsUser2',
                                        email: 'cmsUser2@dmas.mn.gov',
                                        divisionAssignment: 'DMCO',
                                        stateAssignments: [
                                            mockMNState(),
                                            {
                                                code: 'OH',
                                                name: 'Ohio',
                                                programs: [],
                                            },
                                        ],
                                    },
                                    {
                                        __typename: 'CMSApproverUser' as const,
                                        id: uuidv4(),
                                        role: 'CMS_APPROVER_USER',
                                        givenName: 'cmsApproverUser2',
                                        familyName: 'cmsApproverUser2',
                                        email: 'cmsApproverUser2@dmas.mn.gov',
                                        divisionAssignment: 'DMCO',
                                        stateAssignments: [
                                            mockMNState(),
                                            {
                                                code: 'OH',
                                                name: 'Ohio',
                                                programs: [],
                                            },
                                        ],
                                    },
                                ],
                            },
                            {
                                ...({
                                    __typename: 'StateAssignment',
                                } satisfies Pick<
                                    StateAssignment,
                                    '__typename'
                                >),
                                stateCode: 'FL' as const,
                                name: 'Florida',
                                assignedCMSUsers: [],
                            },
                        ],
                    },
                },
            },
        }
    }

const fetchMcReviewSettingsFailMock =
    (): MockLink.MockedResponse<GraphQLError> => {
        const graphQLError = new GraphQLError(
            'Error fetching mc-review settings data.',
            {
                extensions: {
                    code: 'INTERNAL_SERVER_ERROR',
                    cause: 'DB Error',
                },
            }
        )
        return {
            request: {
                query: FetchMcReviewSettingsDocument,
                variables: {},
            },
            result: {
                data: null,
                errors: [graphQLError],
            },
        }
    }

export { fetchMcReviewSettingsMock, fetchMcReviewSettingsFailMock }
