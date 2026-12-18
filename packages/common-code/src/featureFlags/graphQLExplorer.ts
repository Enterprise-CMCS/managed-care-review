import type { FlagValue } from './flags'

/**
 * Decides whether the GraphQL explorer tooling is available: the explorer page
 * in app-web, and the Apollo landing page and introspection in app-api.
 *
 * Prod is always off regardless of the flag. A missing stage is treated as off.
 *
 * @param stageName - Deployment stage, e.g. 'local', 'dev', 'val', 'prod'.
 * @param flagValue - Value of the graph-ql-explorer-tool LaunchDarkly flag, as
 *   LaunchDarkly returns it. Any value that is not a boolean, including
 *   undefined, defaults to false.
 * @returns true only when the stage is not prod and the flag is boolean true.
 */
const isGraphQLExplorerEnabled = (
    stageName: string | undefined,
    flagValue: FlagValue | undefined
): boolean => {
    if (stageName === undefined || stageName === 'prod') {
        return false
    }
    return typeof flagValue === 'boolean' && flagValue
}

export { isGraphQLExplorerEnabled }
