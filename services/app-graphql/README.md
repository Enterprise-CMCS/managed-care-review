# app-graphql

This service holds the schema for GraphQL communication between [`app-web`](../app-web) and [`app-api`](../app-web). It is a dependency to run either of those services successfully.

## Significant dependencies

-   [GraphQL Code Generator](https://www.graphql-code-generator.com/docs/getting-started/index)
-   [GraphQL](https://graphql.org/learn/queries/)

## Useful scripts

### gqlgen

Generates TypeScript types from the GraphQL schema and queries for clients and resolvers. Generated client types use the wire formats: `Date` is a `YYYY-MM-DD` string and `DateTime` is an ISO timestamp string. Convert to a JavaScript `Date` where code needs to work with an instant; server resolver types are configured separately.

## Organization and important files

-   `codegen.yml` configures the gitignored `gen/` directories. Client targets generate schema types in `gqlSchema` and operation results and typed documents in `gqlClient`. Existing `gqlClient` imports still work because it re-exports the schema types. Do not edit generated files directly.
-   `src/queries` and `src/mutations` contain files in the [GraphQL query language](https://graphql.org/learn/queries/).
-   `src/fragments` directory contains common block of fields as [fragments](https://graphql.org/learn/queries/#fragments). They can be reused in `queries` and `mutations`.
-   The repo root level [`./dev`](../../dev) script has calls to `gqlgen` in both app-api and app-web.
