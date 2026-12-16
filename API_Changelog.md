# Managed Care Review - API Changelog
## This document highlights API changes that have been introduced since May 2025. See the full [GraphQL schema](services/app-graphql/src/schema.graphql).

### December 16, 2026
#### Added
- States can now submit In Lieu of Services and Settings (ILOS) submissions. ILOS submissions are stored as contracts with the new `ILOS` value on the `ContractSubmissionType` enum. There are no ILOS mutations for CMS users or OAuth clients.
- **Action required for clients that reject unknown enum values:** `contractSubmissionType: ILOS` can be returned in these places:
    - `fetchContract`, when called with the ID of an ILOS submission.
    - `Rate.withdrawnFromContracts`, when a rate that was linked to an ILOS submission is withdrawn.
- New query `indexIlosSubmissionsStripped(input: IndexContractsStrippedInput)` returns ILOS submissions in the same `IndexContractsStrippedPayload` shape as `indexContractsStripped`. CMS users see every ILOS submission that is not a draft.
- New ILOS-only fields on `ContractFormData`. Other submission types return `[]` for the lists and `null` for the dates.
    - `ilosDocuments: [GenericDocument!]!`
    - `ilosRateDateStart: Date` and `ilosRateDateEnd: Date`
    - `ilosExternalRates: [ILOSExternalRate!]!`, using the new type `ILOSExternalRate` with `id`, `rateControlName`, `rateDateStart`, `rateDateEnd`, and `position`. External rates are rates certified outside MC-Review.
- New nullable `ilosRateDateStart` and `ilosRateDateEnd` fields on `ContractFormDataStripped`. These are only set on ILOS submissions.
- New nullable `ratePosition: Int` field on `Rate` and `RateRevision`, giving the rate's order on a contract, starting at 1. It is only set on `Contract.draftRates` and on `packageSubmissions.rateRevisions`, and is `null` everywhere else.

#### Updated
- `indexContracts` and `indexContractsStripped` no longer return ILOS submissions. They continue to return health plan, EQRO, and Enrollment Broker contracts.
- An ILOS submission can link previously submitted health plan rates. When it is submitted, the linked rate gains a new entry in `Rate.packageSubmissions`, and that entry's `contractRevisions` and `submittedRevisions` include the ILOS submission's contract revision. The rate's own data is unchanged.
- State-only inputs changed for ILOS and are not available to CMS users or OAuth clients:
    - `CreateContractInput.populationCovered` is now optional. It is still required for every submission type except ILOS.
    - New ILOS fields on `CreateContractInput` and `ContractDraftRevisionFormDataInput`.
    - New `EXTERNAL` value on `UpdateContractRateType` and new `externalRate` input on `UpdateContractRateInput`.

### December 9, 2026
#### Updated
- **Action required for upload clients:** The S3 PUT for `generateUploadURL` now requires `If-None-Match: *`. This is a header on the S3 request, not a GraphQL input. Existing required mutation inputs (`fileName`, `fileType`, and `bucketName`) are unchanged.
    - Add `contentType` to the GraphQL response selection and send its value as `Content-Type` on the PUT to `uploadURL`.
    - Upload URLs expire after five minutes. Uploads are create-only: a PUT to a key that already exists returns `412 Precondition Failed`. If you need to upload a replacement, request a fresh URL and key.
    - The optional `includeContentDisposition` input defaults to `false`. If you pass `true`, also send `Content-Disposition: attachment; filename=<encodeURIComponent(fileName)>`, with the original filename percent-encoded as JavaScript's `encodeURIComponent` would encode it.
    - `UploadFileType` now also accepts `XLTM` and `XLAM`.
- **No script changes for OAuth downloads:** Keep using `fetchDocument` and the download URL it returns. Downloads still require a clean malware scan. The new `fetchUploadScanStatus` and `fetchS3DownloadURL` queries are for authenticated browser users, not OAuth clients.
- See the [storage API guide](docs/technical-design/api-storage-transport.md#api-contracts) for the full upload and download contracts.

### November 19, 2026
#### Added
- New query `fetchEBContractors(input: FetchEBContractorsInput!)` returns Enrollment Broker contractors from the database.
    - Returns `FetchEBContractorsPayload` with `totalCount: Int!` and `edges: [EBContractorEdge!]!`. Each edge contains an `EBContractor` under `node`, with `id: ID!`, `name: String!`, and `isDeprecated: Boolean!`.
    - `totalCount` is the number of contractors returned after filtering; this query does not paginate.
    - `FetchEBContractorsInput` contains optional `includeDeprecated: Boolean = false`. Deprecated contractors are excluded by default; pass `input: { includeDeprecated: true }` to include them.
    - Results are ordered by name, then ID.
    - Available to authenticated users, including State users, and OAuth clients with the `client_credentials` grant.
    - Returns `FORBIDDEN` for OAuth clients without read access and `INTERNAL_SERVER_ERROR` if the database lookup fails.
- Nullable `ebContractorID` String field added to `ContractDraftRevisionFormDataInput` to save the selected Enrollment Broker contractor. Contract reads expose the ID only as `formData.ebContractor.id`.
    - The selected contractor is preserved through submission, unlock, and resubmission.
- Nullable, read-only `ebContractor: EBContractor` added to `ContractFormData`, returning the selected contractor’s ID, name, and deprecation status. It is included in contract reads, excluded from draft mutation inputs, and ignored by revision diffs; selection changes are tracked through `ebContractorID`.

#### Updated
- `updateContractDraftRevision` validates non-null `ebContractorID` values against the contractor table.
    - Blank or unknown IDs return `BAD_USER_INPUT` with `argumentName: "ebContractorID"`; lookup failures return `INTERNAL_SERVER_ERROR` with cause `DB_ERROR`.
    - Deprecated contractor IDs remain valid. Null or omitted values clear the selection, following existing form-update behavior.

### September 11, 2026
#### Added
- Nullable `procurementAttestation` Boolean field added to `ContractFormData` and `ContractDraftRevisionFormDataInput` for health-plan contracts.
    - States can provide `true` when attesting to procurement requirements; `null` indicates the question is unanswered, `false` is unreacheable.
    - The field is returned by contract queries and rejected for EQRO queries.

### August 31, 2026
#### Added
- New query `fetchAllStatePrograms` added to the API.
    - Returns `FetchAllStateProgramsPayload` with `totalCount` and `edges` fields.
    - Each edge contains a `Program` under `node` and its associated `stateName` and `stateCode`.
    - The edges contain every program defined in `packages/submissions/src/statePrograms/statePrograms.json`.
    - Available to CMS, CMS approver, admin, help desk, business owner, and read-only users.
    - Supports OAuth clients with the `client_credentials` grant.
    - State users receive a `FORBIDDEN` error.

### August 25, 2026
#### Added
- New query `fetchStateUser` added to the API.
    - Parameters (via `FetchStateUserInput`):
        - `email`: required String, the state user's email address.
        - `givenName`: required String, the state user's given name.
        - `familyName`: required String, the state user's family name.
    - Matches all three input fields case-insensitively and returns only users with the `STATE_USER` role. If multiple records match, the most recently created user is returned.
    - Returns `FetchStateUserPayload` containing the matched `StateUser` under `user`.
    - Available to CMS, CMS approver, admin, help desk, business owner, and read-only users.
    - Supports OAuth clients with the `client_credentials` grant.
    - Errors:
        - `FORBIDDEN`: The caller does not have read permissions or the OAuth client does not have the `client_credentials` grant.
        - `NOT_FOUND`: No state user matches the supplied email, given name, and family name.
        - `INTERNAL_SERVER_ERROR`: The state-user lookup fails.

### August 3, 2026
#### Added
- New field `undoUnlockPackages` on `Contract` and `UnlockedContract`
    - Returns the unlocks on the contract that CMS reversed with `undoUnlockContract`, in descending order by date. Most recent undo unlock is in the first position in the array.
    - Returns the new type `ContractUndoUnlockPackage`
        - `undoUnlockInfo`: required `UpdateInformation`, the reason/date/by for the undo unlock action
        - `draftContractRevisionSnapshot`: required `UndoUnlockContractRevision`, the unlocked draft revision that the undo unlock reverted, carrying `id` and `unlockInfo` only
    - An undo unlock does not create a `packageSubmission`, and the unlock it reverses is removed from `draftRevision`, so these events appear in no other field.

### June 12, 2026
#### Updated
- `createContractQuestion` and `createRateQuestion` now reject a new question while a previous question round is still open.
    - A question round is considered open when any existing question on the same contract (for `createContractQuestion`) or rate (for `createRateQuestion`) has not yet received a response.
    - All existing questions must be answered before a new question can be created. 
    - New `BAD_USER_INPUT` error when createContractQuestion or createRateQuestion are called when an open round exists
    - The open-round check is enforced at the database level with a row lock on the parent contract or rate, so two concurrent requests cannot both create a question round.

### May 28, 2026
#### Updated
- `createContractQuestion` now rejects EQRO contract questions from CMS users who are not assigned to the `DMCO` division.
    - Applies only to `EQRO` submissions.
    - `HEALTH_PLAN` submissions continue to allow contract questions from CMS users in any assigned CMS division.
    - API clients should expect a `FORBIDDEN` error when a non-`DMCO` CMS user attempts to create a question for an `EQRO` contract.

### May 13, 2026
#### Updated
- Renamed mutation `reverseUnlockContract` to `undoUnlockContract`
    - This is an API-surface terminology update only. Behavior is unchanged.
    - Renamed associated GraphQL types:
        - `ReverseUnlockContractInput` -> `UndoUnlockContractInput`
        - `ReverseUnlockContractPayload` -> `UndoUnlockContractPayload`
    - The mutation still restores an unlocked contract submission to its prior submitted or resubmitted state without creating a new `packageSubmission`.

### May 8, 2026
#### Added
- New mutation `reverseUnlockContract` added to the API
    - Reverses a previously unlocked contract submission by returning the contract to its prior submitted or resubmitted state. The reverse-unlock action is internal-only revision history and does not create a new `packageSubmission`.
    - Reversing unlock also restores child rates unlocked with the contract and removes linked draft rates from the changes to the submission while it was unlocked.
    - Parameters (via `ReverseUnlockContractInput`)
        - `contractID`: required ID, the ID of the contract to reverse unlock for
        - `updatedReason`: required String, the reason for reversing the unlock
    - Returns `ReverseUnlockContractPayload`
        - `contract`: Contract
    - Errors
        - `ForbiddenError`: A non-CMS or non-Admin user called this
        - `UserInputError`: The contract is not currently `UNLOCKED`
        - `INTERNAL_SERVER_ERROR`: DB_ERROR — a contract cannot be found by id or the reverse unlock could not be completed

### April 28, 2026
#### Added
- New endpoint `indexRatesPaginated` added to the API for paginated submitted-rate results. The API can be called with no input parameters, and a default page size of 10 will be used.
    - Accepts the new object `IndexRatesPaginatedInput`
        - The new object contains the same optional filter parameters that `IndexRatesInput` accepts:
            - `stateCode`: optional state filter for CMS and admin users
            - `rateIDs`: optional list of rate IDs to limit the result set
        - The new object also contains pagination specific arguments:
            - `pageSize`: optional page size, default is 10, max is 150
            - `after`: optional opaque cursor for fetching the next page
    - Returns `RateConnection`
        - `totalCount`: total number of matching submitted rates
        - `totalPages`: total number of pages based on totalCount and requested page size
        - `edges`: list of `RateConnectionEdge`
        - `pageInfo`: pagination metadata with `hasNextPage` and `endCursor`
    - `RateConnectionEdge` includes:
        - `cursor`: opaque cursor for the current edge
        - `node`: the `Rate`
    - Usage examples and cursor behavior are documented in [indexRatesPaginated pagination](docs/technical-design/index-rates-pagination.md).
    - Existing `indexRates` behavior is unchanged and remains available as the non-paginated query.

### May 6, 2026
#### Added
- New mutation `deleteContractQuestion` added to the API
    - Soft-deletes a contract question by recording a `DELETE` action in the question's audit log. The question is not removed from the database, and subsequent reads filter it out based on the latest audit log action.
    - Deleting a contract question also cascades soft-deletes to any active related question documents, question responses, and question response documents by recording `CASCADE_DELETE` actions for those records.
    - Parameters (via `DeleteContractQuestionInput`)
        - `questionID`: required ID, the ID of the contract question to soft delete
        - `reason`: required String, the reason recorded on the delete action
    - Returns `DeleteContractQuestionPayload`
        - `question`: ContractQuestion
    - Errors
        - `ForbiddenError`: A non-AdminUser called this
        - `UserInputError`: A question cannot be found with the given `questionID`

### April 24, 2026
#### Updated
- **`withdrawContract`** endpoint now accepts contracts with a consolidated status of `NOT_SUBJECT_TO_REVIEW` in addition to `SUBMITTED` and `RESUBMITTED`. Applies to EQRO submissions with no review-triggering provisions and CHIP-only `HEALTH_PLAN` submissions.
- **`undoWithdrawContract`** endpoint re-runs review determination after undoing a withdrawal. Submissions that qualify as `NOT_SUBJECT_TO_REVIEW` (EQRO with no review-triggering provisions, CHIP-only `HEALTH_PLAN`) are restored to `NOT_SUBJECT_TO_REVIEW` rather than `UNDER_REVIEW`.

### April 20, 2026
#### Updated
- **`indexRates`** endpoint updated to accept an optional `rateIDs` parameter (via `IndexRatesInput`):
    - **`rateIDs`**: an optional array of rate ID strings. When provided, only rates matching those IDs are returned. Useful for batch-fetching a known set of rates in a single request.
    - When omitted, behavior is unchanged — all submitted rates are returned (filtered by state for state users).
    - Draft rates are excluded from results regardless of whether their ID is in the list.

### April 1, 2026
#### Added
- `isDeprecated` and `deprecatedByProgramId` added to the `Program` GraphQL type.
   - `isDeprecated` required `Boolean`, indicates whether the program has been retired from new selection.
   - `deprecatedByProgramId` nullable `String`, optionally identifies the replacement program when one exists.
   - Affected endpoints:
     - `fetchCurrentUser`
     - `fetchContract`
     - `fetchRate`
     - `fetchMcReviewSettings`
     - `indexContracts`
     - `indexContractsStripped`
     - `indexRates`
     - `indexRatesStripped`
     - `indexUsers`

### March 16, 2026
#### Added
- New mutation `undoApproveContract` added to the API
    - Undoes the approval of a previously approved contract. CMS users only.
    - Parameters (via `UndoApproveContractInput`)
        - `contractID`: required ID, the ID of the contract to undo approval for
        - `updatedReason`: required String, the reason for undoing the approval
    - Returns `UndoApproveContractPayload`
        - `contract`: Contract
    - Errors
        - `ForbiddenError`: A non-CMS or non-Admin user called this
        - `UserInputError`: The contract is not in an approved status, or the latest review action is not `MARK_AS_APPROVED`
        - `INTERNAL_SERVER_ERROR`: DB_ERROR — a contract cannot be found by id

### March 12, 2026
#### Added
- New endpoint `generateUploadURL` added to the API
    - Parameters
        - `fileName`: required String, the full name of the file including extension
        - `fileType`: required enum, corresponds to the file's extension, possible values: `[PDF, DOC, DOCX, XLS, XLSX, XLSM, CSV]`
        - `bucketName`: required enum, corresponds to the bucket the file should be uploaded to, possible values: `[HEALTH_PLAN_DOCS, QUESTION_ANSWER_DOCS]`
    - Returns 
        - bucket: String
        - expiresIn: Int
        - s3Key: String
        - s3URL: String
        - uploadURL: String

### January 29, 2026
#### Added
- New submission status of `NOT_SUBJECT_TO_REVIEW`. For EQRO submissions that do not require CMS review.
   - `NOT_SUBJECT_TO_REVIEW` to the enum `ContractReviewStatus` in GraphQL.
   - `NOT_SUBJECT_TO_REVIEW` to the enum `ConsolidatedContractStatus` in GraphQL.
   - `NOT_SUBJECT_TO_REVIEW` to the enum `ContractActionType` in GraphQL.

#### Updated
- `ContractReviewStatusActions` GraphQL type.
   - `updatedBy` field is now optional.

### November 13, 2025
#### Added
- `EQRO` contract submission type fields to `ContractFormData` GraphQL type.
    ```graphql
        type ContractFormData {
            ...existing fields,
            "If contract has a new EQRO contractor"
            eqroNewContractor: Boolean
            "If new optional activities to be performed on MCOs"
            eqroProvisionMcoNewOptionalActivity: Boolean
            "If new MCO managed care program has EQR-related activities"
            eqroProvisionNewMcoEqrRelatedActivities: Boolean
            "If EQR-related activities are performed on the CHIP population"
            eqroProvisionChipEqrRelatedActivities: Boolean
            "EQR or EQR-related activities are performed on MCOs"
            eqroProvisionMcoEqrOrRelatedActivities: Boolean
        }
    ```
  - These new fields on the `ContractFormData` are `EQRO` contract submission form fields. They are questions asked for `EQRO` contract submissions only in the MC-Review state portal app.
  - Affected endpoints:
    - `fetchContract`
    - `indexContracts`
    - `fetchRate`
    - `indexRates`

### October 30, 2025
#### Added
- `contractSubmissionType` to the `Contract` and `UnlockedContract` GraphQL type.
   - `contractSubmissionType` label the contract type of the submission. At this time there are two types a contract can be `HEALTH_PLAN` and `EQRO`.
   - Affected endpoints:
     - `fetchContract`
     - `indexContracts`

### October 16, 2025
#### Updated
- **IndexContracts** endpoint updated to accept 2 optional parameters:
    - **updatedWithin**: an integer, representing seconds. Only submissions that have been updated within the specified timeframe will be returned 
    - **statusesToExclude**: An array of statuses to exclude in the filtered results. 
        Valid statuses include:
            - DRAFT
            - SUBMITTED
            - UNLOCKED
            - RESUBMITTED
            - APPROVED
            - WITHDRAWN

### September 4, 2025
#### Added
- **ID** field added to `Document` GraphQL type (optional)
    - The Document type is used for Q&A document responses
    - API endpoints that return Document data will now include the document ID when available
    - **Affected endpoints:**
        - `fetchContract`
        - `fetchRate`
        - `fetchDocument`
### August 25, 2025
#### Added
- New endpoint `fetchDocument` added to the API
    - Parameters
        - `documentID`: the `id` of the document to be retrieved
        - `documentType`: optional field that represents the type of document to be retrieved. Can be one of:  CONTRACT_DOC, CONTRACT_SUPPORTING_DOC, RATE_DOC, RATE_SUPPORTING_DOC, CONTRACT_QUESTION_DOC, CONTRACT_QUESTION_RESPONSE_DOC, RATE_QUESTION_DOC, RATE_QUESTION_RESPONSE_DOC. Using this parameter gives a performance boost
        - `expiresIn`: represents times in seconds until the downloadURL's expiration. Valid range from 1 second to 604,800 seconds (1 week). Defaults to 3600 seconds (1 hour)
    - Returns a SharedDocument type
        - id: String
        - name: String
        - s3URL: String
        - sha256: String
        - downloadURL: String
### July 9, 2025
#### Added
- `rateMedicaidPopulations` optional array field, possible values: `["MEDICARE_MEDICAID_WITH_DSNP", "MEDICAID_ONLY", "MEDICARE_MEDICAID_WITHOUT_DSNP"]`, added to `formData` on `RateRevision`. This change affects all queries and mutations that include `RateFormData`

### June 27, 2025
#### Added
- `dsnpContract` optional field (`boolean` type) added to `formData` on `ContractRevision`. This change affects all queries and mutations that include `ContractFormData`

### June 20, 2025
#### Added
- `round` field (`int` type) added to `RateQuestion`

### June 9, 2025
#### Added
- `id` field added to `GenericDocument`

### May 9, 2025
#### Deleted
- `withdrawInfo` field was removed from `Rate`
- `withdrawInfo` field was removed from `RateStripped`

### May 2, 2025
#### Deleted
- `withdrawAndReplaceRedundantRate` endpoint deleted. It was an Admin only action that was used to address bookkeeping errors with rates
