import { typedStatePrograms } from '@mc-review/submissions'
import type { State, StateUserFragmentFragment } from '../gen/gqlClient'

function stateResponse(state: State) {
    return {
        ...state,
        programs: state.programs.map((program) => ({
            ...program,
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
