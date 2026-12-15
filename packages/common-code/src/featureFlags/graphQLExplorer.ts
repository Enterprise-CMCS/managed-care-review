/**
 * Decides whether the GraphQL explorer tooling is available. Prod is always
 * off no matter what the graph-ql-explorer-tool flag says; an unknown stage
 * is treated as off.
 */
const isGraphQLExplorerEnabled = (
    stageName: string | undefined,
    flagValue: unknown
): boolean => {
    if (stageName === undefined || stageName === 'prod') {
        return false
    }
    return flagValue === true
}

export { isGraphQLExplorerEnabled }
