import { typedStatePrograms } from '@mc-review/submissions'
import type { StateUserFragmentFragment } from '../gen/gqlClient'
import type { State } from '../gen/gqlSchema'

function stateResponse(state: State) {
    return {
        ...state,
        __typename: 'State',
        programs: state.programs.map((program) => ({
            ...program,
            __typename: 'Program' as const,
            deprecatedByProgramId: program.deprecatedByProgramId ?? null,
        })),
    } satisfies StateUserFragmentFragment['state']
}

function mockStateData(stateCode: string) {
    const stateData = typedStatePrograms.states.find(
        (state) => state.code === stateCode
    )

    if (!stateData) {
        throw new Error(`Can't find state data for state code: ${stateCode}`)
    }

    return stateResponse({
        name: stateData.name,
        code: stateData.code,
        programs: stateData.programs,
    })
}

function mockMNState() {
    return mockStateData('MN')
}

export { mockMNState, mockStateData, stateResponse }
