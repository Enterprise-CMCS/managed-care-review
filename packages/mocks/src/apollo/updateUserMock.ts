import { MockLink } from '@apollo/client/testing'
import { GraphQLError } from 'graphql'
import {
    UpdateDivisionAssignmentDocument,
    UpdateDivisionAssignmentMutation,
} from '../gen/gqlClient'
import type { UpdateDivisionAssignmentInput } from '../gen/gqlSchema'

const updateDivisionMockSuccess = (
    updateInput: UpdateDivisionAssignmentInput
): MockLink.MockedResponse<UpdateDivisionAssignmentMutation> => {
    return {
        request: {
            query: UpdateDivisionAssignmentDocument,
            variables: { input: updateInput },
        },
        result: {
            data: {
                updateDivisionAssignment: {
                    __typename: 'UpdateCMSUserPayload',
                    user: {
                        __typename: 'CMSUser',
                        id: updateInput.cmsUserID,
                        email: 'zuko@example.com',
                        role: 'CMS_USER',
                        familyName: 'foo',
                        givenName: 'bar',
                        stateAssignments: [],
                        divisionAssignment:
                            updateInput.divisionAssignment ?? null,
                    },
                },
            },
        },
    }
}

const updateDivisionMockError = (
    updateInput: UpdateDivisionAssignmentInput
): MockLink.MockedResponse<UpdateDivisionAssignmentMutation> => {
    const graphQLError = new GraphQLError('Error attempting to unlock.', {
        extensions: {
            code: 'NOT_FOUND',
        },
    })

    return {
        request: {
            query: UpdateDivisionAssignmentDocument,
            variables: { input: updateInput },
        },
        result: {
            errors: [graphQLError],
        },
    }
}

export { updateDivisionMockSuccess, updateDivisionMockError }
