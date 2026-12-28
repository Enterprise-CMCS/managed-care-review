import type { UpdateInformationFieldsFragment } from '../gen/gqlClient'

type UpdatedBy = UpdateInformationFieldsFragment['updatedBy']

export function mockUpdatedBy(overrides: Partial<UpdatedBy> = {}): UpdatedBy {
    return {
        __typename: 'UpdatedBy',
        email: 'example@state.com',
        role: 'STATE_USER',
        givenName: 'John',
        familyName: 'Vila',
        ...overrides,
    }
}

export function updateInfoMock({
    updatedAt,
    updatedReason,
    updatedBy = mockUpdatedBy(),
}: {
    updatedAt: string
    updatedReason: string
    updatedBy?: UpdatedBy
}): UpdateInformationFieldsFragment {
    return {
        __typename: 'UpdateInformation',
        updatedAt,
        updatedBy,
        updatedReason,
    }
}
