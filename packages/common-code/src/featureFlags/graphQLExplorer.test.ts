import { isGraphQLExplorerEnabled } from './graphQLExplorer'

describe('isGraphQLExplorerEnabled', () => {
    it.each([
        { stageName: 'prod', flagValue: true, expected: false },
        { stageName: 'prod', flagValue: false, expected: false },
        { stageName: undefined, flagValue: true, expected: false },
        { stageName: 'val', flagValue: true, expected: true },
        { stageName: 'val', flagValue: false, expected: false },
        { stageName: 'dev', flagValue: undefined, expected: false },
        { stageName: 'local', flagValue: 'true', expected: false },
        { stageName: 'local', flagValue: true, expected: true },
    ])(
        'returns $expected for stage $stageName with flag $flagValue',
        ({ stageName, flagValue, expected }) => {
            expect(isGraphQLExplorerEnabled(stageName, flagValue)).toBe(
                expected
            )
        }
    )
})
