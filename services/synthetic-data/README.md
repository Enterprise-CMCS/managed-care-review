# Synthetic data service

`@mc-review/synthetic-data` creates deterministic, identifiable test data through the deployed MC Review API. It uses the same OAuth, GraphQL, document-upload, persistence, and submission paths as an external client.

The service is intended for review environments and QA. It must not run against development, validation, or production.

This package generates data; it does not test App API functionality. Scenarios validate response IDs and timestamps needed for subsequent operations and accurate output, but do not fetch records back to assert persisted statuses, rate ownership, or revision/document history. Backend domain behavior belongs in App API tests. Result `status` and `submissionCount` fields describe the completed generation workflow, not independently verified persisted state.

## Current environment support

| Environment                 | Status    | Notes                                                                                                     |
| --------------------------- | --------- | --------------------------------------------------------------------------------------------------------- |
| Review branches             | Supported | Review deployment enables the API resources and exact-stage allowlist.                                    |
| QA                          | Supported | QA promotion enables the resources with local-only email delivery; a separate protected workflow runs it. |
| Local, main, dev, val, prod | Refused   | Both the API and CLI reject these stages.                                                                 |

After changes reach `main`, QA promotion deploys the actor credentials and bootstrap Lambda. Operators can run allowlisted append-only scenarios through the protected QA workflow.

## Implemented commands

### `preflight`

Authenticates both configured OAuth clients and calls `fetchCurrentUser`.

```bash
pnpm --filter @mc-review/synthetic-data preflight
```

Success is logged as `synthetic.preflight.succeeded` with the state and CMS actor IDs and roles.

### `seed-baseline-lite`

Runs the fixed `baseline-lite-v1` QA handoff profile:

```bash
pnpm --filter @mc-review/synthetic-data cli seed-baseline-lite \
  --seed salesforce-handoff-01
```

The profile creates 100 contracts using the existing API-backed scenario primitives:

| Contracts | Package shape                                                       |
| --------: | ------------------------------------------------------------------- |
|        40 | Submitted contract-only                                             |
|        10 | Submitted source contract with one owned rate                       |
|        20 | Submitted contract linked to a pool rate                            |
|        20 | Contract-only submission, then unlock, add first rate, and resubmit |
|        10 | Contract-only submission, then unlock, edit, and resubmit           |

Each of the ten pool rates remains parented to its source contract and is linked to two target contracts, so it appears in three submitted contracts. The command runs sequentially to keep the manifest deterministic and to rely on the API client's existing retry behavior.

Progress is checkpointed after every completed contract to `synthetic-baseline-manifest.json`. The review and QA workflows upload that file as an artifact, including when a later profile item fails.

The profile is append-only. Reusing a seed creates another dataset with the same markers; use a unique handoff seed for each run.

### `seed-contract-smoke`

Runs the `contract-submit-smoke-v1` scenario:

```bash
pnpm --filter @mc-review/synthetic-data cli seed-contract-smoke \
  --seed my-contract-smoke-01
```

The scenario:

1. Selects an active Minnesota contract program from the committed `@mc-review/submissions` state-program catalog.
2. Creates a contract-only health plan submission as a draft.
3. Requests an upload URL and uploads the small PDF fixture.
4. Updates the draft with complete contract form data.
5. Submits the contract and returns its ID and synthetic marker.

A successful run ends with `synthetic.contract-smoke.completed` and logs the contract ID, status, seed, and marker.

The marker format is:

```text
[SYNTHETIC:contract-submit-smoke-v1:contract-only:<seed>]
```

The command does not deduplicate or delete contracts. Reusing a seed creates another contract with the same marker. Use a distinct seed when separate runs need to be distinguishable.

### `seed-contract-linked-rate`

Runs the `contract-linked-rate-v1` scenario:

```bash
pnpm --filter @mc-review/synthetic-data cli seed-contract-linked-rate \
  --seed my-linked-rate-01
```

The state actor creates and submits a source contract with one owned rate, then creates a second contract that links the returned rate ID. The result includes both contract IDs and the shared rate ID.

The source and linked contract markers are:

```text
[SYNTHETIC:contract-linked-rate-v1:source:<seed>]
[SYNTHETIC:contract-linked-rate-v1:linked:<seed>]
```

### `seed-contract-unlock-add-rate`

Runs the `contract-unlock-add-rate-v1` scenario:

```bash
pnpm --filter @mc-review/synthetic-data cli seed-contract-unlock-add-rate \
  --seed my-add-rate-01
```

The state actor creates and submits a contract-only package. The CMS actor unlocks it, then the state actor changes the package to contract-and-rates, adds the first owned rate, and resubmits it. The result includes the contract ID and the new rate ID.

The initial and resubmitted markers are:

```text
[SYNTHETIC:contract-unlock-add-rate-v1:initial:<seed>]
[SYNTHETIC:contract-unlock-add-rate-v1:resubmitted:<seed>]
```

### `seed-contract-unlock-resubmit`

Runs the `contract-unlock-resubmit-v1` scenario:

```bash
pnpm --filter @mc-review/synthetic-data cli seed-contract-unlock-resubmit \
  --seed my-resubmission-01
```

The state actor creates and submits a marked contract-only package. The CMS actor unlocks it. The state actor changes provision answers, adds a supporting DOCX, and resubmits it with a reason. The result includes the contract ID and both synthetic markers.

The two revision markers are:

```text
[SYNTHETIC:contract-unlock-resubmit-v1:initial:<seed>]
[SYNTHETIC:contract-unlock-resubmit-v1:resubmitted:<seed>]
```

### Enrollment Broker scenarios

Run either scenario through **Seed Synthetic QA Data** (or the review workflow)
after the target API has the Enrollment Broker schema and contractor catalog.
No UI or UI feature flag is required.

| Workflow scenario                         | CLI command                                 | What it creates                                                                                                                                                                                    |
| ----------------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `enrollment-broker-base-v1`               | `seed-enrollment-broker-base`               | One submitted contract-only base package for a new broker. Prior-contract answers and amendment number are null.                                                                                   |
| `enrollment-broker-amendment-resubmit-v1` | `seed-enrollment-broker-amendment-resubmit` | One contract-only amendment for an existing broker. The CMS actor unlocks it and the state actor corrects the state-assigned identifier and resubmits, giving the reader two revisions to compare. |

```bash
pnpm --filter @mc-review/synthetic-data cli seed-enrollment-broker-base \
  --seed mulesoft-eb-01
pnpm --filter @mc-review/synthetic-data cli seed-enrollment-broker-amendment-resubmit \
  --seed mulesoft-eb-01
```

Both pick an active contractor from `fetchEBContractors` before writing,
use the Minnesota synthetic state actor, and attach a PDF fixture. The two
scenarios are independent; they do not link one contract to the other.
They are append-only: use a new seed for each QA handoff.

Share the contract IDs, contractor IDs, and markers from the workflow summaries
with MuleSoft. In GraphQL, `fetchContract` returns
`contractSubmissionType: ENROLLMENT_BROKER` and the EB answers under
`packageSubmissions.contractRevision.formData`. The contractor is exposed as
`ebContractor { id name isDeprecated }`. For the amendment,
`ebStateContractIdentifier` changes from `SYNTHETIC-EB-AMENDMENT-<seed>` to
`SYNTHETIC-EB-AMENDMENT-<seed>-CORRECTED`.

## How it works

```text
CLI
 ├─ State OAuth client
 │   ├─ create and update contracts and owned rates
 │   ├─ link submitted rates to other contracts
 │   ├─ generate upload URLs and upload documents
 │   └─ submit and resubmit contracts
 ├─ CMS OAuth client
 │   └─ unlock contract
 └─ External GraphQL endpoint and presigned S3 upload
```

### Synthetic infrastructure

When a review or QA App API stack is deployed with synthetic data enabled, CDK creates:

- Separate generated Secrets Manager secrets for the state and CMS OAuth clients.
- A bootstrap Lambda that upserts both dedicated users and OAuth clients.
- CloudFormation outputs for the API URL, bootstrap function name, and both credentials secret names.

The bootstrap Lambda creates or updates:

| Actor | User                                | Role                      | OAuth client                   |
| ----- | ----------------------------------- | ------------------------- | ------------------------------ |
| State | `synthetic-data-<stage>-state-user` | `STATE_USER` in Minnesota | `synthetic-data-<stage>-state` |
| CMS   | `synthetic-data-<stage>-cms-user`   | `CMS_USER`                | `synthetic-data-<stage>-cms`   |

Both clients use `client_credentials` and the narrowly allowlisted `SYNTHETIC_DATA_WRITE` scope.
OAuth access tokens are cached and refreshed before their reported expiration so long-running profiles do not continue with an expired credential.

The bootstrap invocation is idempotent. Invoke it again whenever CloudFormation replaces either credentials secret.

### API authorization

`SYNTHETIC_DATA_WRITE` is not a general write scope. The App API accepts it only when all of these conditions hold:

- `SYNTHETIC_DATA_ENABLED` is exactly `true`.
- The runtime stage exactly matches `SYNTHETIC_DATA_ALLOWED_STAGE`.
- The stage is not forbidden.
- The request uses the `client_credentials` grant.
- The OAuth client is not delegated.
- The requested operation is explicitly allowlisted.

The current mutation allowlist is:

- `createContract`
- `generateUploadURL`
- `updateContractDraftRevision`
- `updateDraftContractRates`
- `submitContract`
- `unlockContract`

Adding a scenario does not automatically grant it access to more mutations.

## Running through GitHub Actions

### Review environment

After `.github/workflows/seed-synthetic-review.yml` exists on the default branch:

1. Open **Actions**.
2. Select **Seed Synthetic Review Data**.
3. Select the review branch to test.
4. Select an allowlisted scenario.
5. Enter a seed containing only letters, numbers, `.`, `_`, or `-`.
6. Enter the confirmation `SEED_REVIEW`.
7. Run the workflow.

The workflow derives the normalized review stage from the branch, assumes the review CDK role, resolves stack outputs, bootstraps both actors, loads and masks both OAuth credentials, runs preflight, and executes the selected scenario.

The workflow refuses official stages, including QA.

### QA

After the QA promotion has deployed `app-api-qa-cdk`:

1. Open **Actions**.
2. Select **Seed Synthetic QA Data**.
3. Select `main`.
4. Select an allowlisted scenario.
5. Enter a unique seed containing only letters, numbers, `.`, `_`, or `-`.
6. Enter the confirmation `SEED_QA`.
7. Approve the protected `qa` environment if required.
8. Run the workflow.

The QA workflow accepts only `main`, validates its request before requesting QA credentials, serializes executions, bootstraps both actors, runs `preflight`, and executes the selected scenario. Single scenarios report their contract details; `baseline-lite-v1` reports aggregate counts and uploads its contract manifest.

The QA workflow is append-only. It does not reset or delete data.

## Running manually

### 1. Resolve deployed resources

Open the `app-api-<stage>-cdk` CloudFormation stack and record these outputs:

- `ApiGatewayUrl`
- `SyntheticDataBootstrapFunctionName`
- `SyntheticDataStateCredentialsSecretName`
- `SyntheticDataCMSCredentialsSecretName`

### 2. Bootstrap the actors

Invoke the bootstrap Lambda with:

```json
{
    "stage": "<stage>",
    "confirmation": "BOOTSTRAP_SYNTHETIC_DATA"
}
```

Expected shape:

```json
{
    "success": true,
    "stage": "<stage>",
    "actors": {
        "state": {
            "userId": "synthetic-data-<stage>-state-user",
            "clientId": "synthetic-data-<stage>-state"
        },
        "cms": {
            "userId": "synthetic-data-<stage>-cms-user",
            "clientId": "synthetic-data-<stage>-cms"
        }
    }
}
```

### 3. Configure the CLI

```bash
export SYNTHETIC_DATA_ENABLED=true
export SYNTHETIC_DATA_STAGE='<stage>'
export SYNTHETIC_DATA_API_URL='<ApiGatewayUrl>'
export SYNTHETIC_DATA_STATE_OAUTH_CLIENT_ID='<stateClientId>'
export SYNTHETIC_DATA_CMS_OAUTH_CLIENT_ID='<cmsClientId>'
export SYNTHETIC_DATA_MAX_ATTEMPTS=4
export SYNTHETIC_DATA_RETRY_BASE_DELAY_MS=250
```

Avoid putting either client secret in shell history:

```bash
read -s SYNTHETIC_DATA_STATE_OAUTH_CLIENT_SECRET
export SYNTHETIC_DATA_STATE_OAUTH_CLIENT_SECRET
echo
read -s SYNTHETIC_DATA_CMS_OAUTH_CLIENT_SECRET
export SYNTHETIC_DATA_CMS_OAUTH_CLIENT_SECRET
echo
```

Run the preflight before creating data:

```bash
pnpm --filter @mc-review/synthetic-data preflight
```

Then run a scenario:

```bash
pnpm --filter @mc-review/synthetic-data cli seed-contract-unlock-resubmit \
  --seed my-resubmission-01
```

Remove the secret from the shell when finished:

```bash
unset SYNTHETIC_DATA_STATE_OAUTH_CLIENT_SECRET
unset SYNTHETIC_DATA_CMS_OAUTH_CLIENT_SECRET
```

Never commit credentials, put them in command arguments, paste them into tickets or chat, or include them in fixtures.

## Project structure

```text
services/synthetic-data/
├── src/
│   ├── builders/       Pure GraphQL input builders and marker construction
│   ├── client/         OAuth, GraphQL, HTTP retry, and upload clients
│   ├── config/         Environment and command-input validation
│   ├── execution/      Reusable retry behavior
│   ├── fixtures/       Document fixture registry and loading
│   ├── gen/            Generated GraphQL client types and documents
│   ├── graphql/        Source GraphQL operations
│   ├── planning/       Deterministic seeded-random utility
│   ├── scenarios/      API-backed data-generation orchestration
│   ├── cli.ts          Command dispatch
│   └── logger.ts       Structured logging and secret redaction
└── tests/              Generator and client unit tests
```

Do not edit `src/gen/gqlClient.ts` manually.

## Building a scenario

A scenario should represent one observable business workflow, not a collection of unrelated records.

### 1. Define its contract

Choose:

- A stable, versioned scenario key such as `contract-submit-smoke-v1`.
- The actor and environment it requires.
- The records and documents it creates.
- The operation sequence and response IDs/timestamps needed to complete generation.
- A marker that makes generated data identifiable.

Prefer existing domain types and committed reference data. Do not hard-code identifiers that already have a canonical repository source.

### 2. Add GraphQL operations only when needed

Put scenario operations in `src/graphql/*.graphql`, then regenerate clients:

```bash
pnpm --filter app-graphql generate
```

Use the external GraphQL API. Do not write directly to PostgreSQL from a scenario.

### 3. Add pure builders

Put request construction and marker formatting in `src/builders/`. Builders should:

- Accept explicit inputs.
- Return generated GraphQL input types.
- Avoid network calls and mutable global state.
- Produce identifiable synthetic descriptions or markers.

### 4. Implement generation orchestration

Put the workflow in `src/scenarios/`. A scenario should:

- Use the shared OAuth, GraphQL, and upload clients.
- Use canonical repository data where available.
- Log stable lifecycle events.
- Check response identifiers and required concurrency timestamps before continuing.
- Propagate API failures without reporting incomplete work as complete.
- Return a small result containing generated identifiers and completed workflow information.
- Do not fetch records back solely to verify backend domain semantics.

If variability is needed, use `SeededRandom`; do not use `Math.random()`. The same seed should produce the same planned inputs.

### 5. Expose the command

Add strict argument validation in `src/config/`, then add the command to `src/cli.ts`. Invalid or missing arguments must fail before authentication or mutation.

### 6. Review authorization

If the scenario needs an operation outside the current synthetic allowlist, update authorization deliberately and add resolver tests for:

- Allowed exact-stage synthetic access.
- Disabled synthetic access.
- Stage mismatch.
- Forbidden official stages.
- OAuth clients lacking the synthetic scope.
- Operations that remain denied.

Do not replace the narrow allowlist with general OAuth write access.

### 7. Add tests

At minimum, cover:

- Builder output and marker stability.
- Scenario operation order.
- Upload metadata.
- Generated request inputs and returned identifiers.
- Missing response IDs/timestamps required for generation.
- API failure propagation and incremental manifest checkpointing.
- Input and environment safety boundaries.
- Structured errors without credential leakage.

### 8. Run package checks

```bash
pnpm --filter @mc-review/synthetic-data check:runtime
pnpm --filter @mc-review/synthetic-data build
pnpm --filter @mc-review/synthetic-data lint
pnpm --filter @mc-review/synthetic-data test:once
```

`check:runtime` executes the actual `tsx` CLI entrypoint. Keep it: transformed unit tests and TypeScript alone do not prove that workspace package imports load correctly under Node ESM.

## Logging

Logs are newline-delimited JSON with a timestamp, level, event name, operation, and relevant identifiers. Use stable event names such as:

```text
synthetic.<scenario>.<lifecycle-step>
```

`GraphQLRequestError` logs include the HTTP status and GraphQL `errors` array. The logger recursively redacts fields whose names contain:

- `authorization`
- `clientSecret`
- `accessToken`
- `presigned`
- `uploadURL`

Do not rely on redaction as permission to log credentials. Do not pass secrets to the logger.

## QA safety boundaries

QA synthetic data is intentionally narrower than the planned baseline generator:

- QA sets `EMAILER_MODE=LOCAL`, so contract submission logs email rather than calling SES.
- The workflow runs only from `main`.
- The GitHub `qa` environment and QA CDK role protect AWS access.
- Operators must type `SEED_QA`.
- GitHub concurrency permits only one QA synthetic run at a time.
- Each current scenario creates exactly one identifiable contract.
- Current scenarios perform no reset, deletion, scheduling, or bulk generation.
- Dev, Val, and production remain denied by both the API and CLI.

The review and QA workflows remain separate because they use different stage selection, GitHub environments, AWS roles, and confirmation values.
