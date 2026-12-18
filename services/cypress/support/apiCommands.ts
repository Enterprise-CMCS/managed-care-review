import {
    IndexUsersDocument,
    IndexUsersQuery,
    UpdateDivisionAssignmentDocument,
    FetchCurrentUserDocument,
    UpdateDraftContractRatesDocument,
    SubmitContractDocument,
    CreateContractDocument,
    UpdateContractDraftRevisionDocument,
    CreateOauthClientDocument,
    GenerateUploadUrlDocument,
} from '../gen/gqlClient'
import type {
    UserEdge,
    User,
    UpdateDraftContractRatesInput,
    Contract,
    UpdateContractDraftRevisionInput,
    CmsUsersUnion,
    Division,
    OauthClient,
    UploadBucketName,
    UploadFileType,
} from '../gen/gqlSchema'
import {
    apolloClientWrapper,
    adminUser,
    newSubmissionInput,
    rateFormData,
    contractFormData,
    minnesotaStatePrograms,
    CMSUserType,
    eqroFromData,
    AdminUserType,
} from '../utils/apollo-test-utils'
import { ApolloClient, DocumentNode } from '@apollo/client'
import { GraphQLError, print } from 'graphql'
import { CMSUserLoginNames, userLoginData } from './loginCommands'
import { calculateSHA256 } from '@mc-review/common-code'

type FixtureDocuments = Record<string, string>

export type ApiCreateOAuthClientResponseType = {
    client: OauthClient
    clientUser: CmsUsersUnion
    delegatedUser: CmsUsersUnion
}

const uploadFile = async (
    apolloClient: ApolloClient,
    fileName: string,
    fileType: UploadFileType,
    bucketName: UploadBucketName,
    documents: FixtureDocuments
) => {
    // Get a presigned upload URL
    const uploadContractFileUrl = await apolloClient.mutate({
        mutation: GenerateUploadUrlDocument,
        variables: {
            input: {
                fileName,
                fileType,
                bucketName,
            },
        },
    })

    if (
        uploadContractFileUrl.error ||
        !uploadContractFileUrl.data?.generateUploadURL
    ) {
        const errorMsg = `generating upload url failed: ${JSON.stringify(uploadContractFileUrl.error)}`
        throw new Error(errorMsg)
    }

    const { uploadURL, s3URL } = uploadContractFileUrl.data.generateUploadURL

    const fileBytes = Uint8Array.from(atob(documents[fileName]), (c) =>
        c.charCodeAt(0)
    )

    await fetch(uploadURL, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/pdf',
            'If-None-Match': '*',
        },
        body: fileBytes,
    }).then((res) => {
        if (!res.ok) {
            throw new Error(
                `failed to upload file: ${res.status} ${res.statusText}`
            )
        }
    })

    const file = new File([fileBytes], fileName, {
        type: 'application/pdf',
    })
    const sha256 = await calculateSHA256(file)

    if (!sha256) {
        throw new Error('failed to generate SHA256 from file')
    }

    return {
        name: fileName,
        s3URL: s3URL,
        sha256: sha256,
    }
}

const createAndSubmitContractOnlyPackage = async (
    apolloClient: ApolloClient,
    documents: FixtureDocuments
): Promise<Contract> => {
    try {
        // Make sure we can upload file before creating contract, this prevents
        // a bunch of draft contracts if the file upload failed.
        const contractDoc = await uploadFile(
            apolloClient,
            'trussel-guide.pdf',
            'PDF',
            'HEALTH_PLAN_DOCS',
            documents
        )

        const newContract = await apolloClient.mutate({
            mutation: CreateContractDocument,
            variables: {
                input: newSubmissionInput(),
            },
        })

        if (newContract.error || !newContract.data?.createContract.contract) {
            throw new Error(
                `Could not create draft contract: ${JSON.stringify(newContract.error)}`
            )
        }

        const draftContract = newContract.data.createContract.contract
        const draftRevision = draftContract.draftRevision
        const updateFormData = contractFormData({
            submissionType: 'CONTRACT_ONLY',
            contractDocuments: [contractDoc],
        })

        if (!draftRevision) {
            throw new Error(
                `Draft contract did not contain draft revision: ${JSON.stringify(draftContract)}`
            )
        }

        const updateContractDraftRevisionInput: UpdateContractDraftRevisionInput =
            {
                contractID: draftContract.id,
                lastSeenUpdatedAt: draftRevision.updatedAt,
                formData: updateFormData,
            }

        await apolloClient.mutate({
            mutation: UpdateContractDraftRevisionDocument,
            variables: {
                input: updateContractDraftRevisionInput,
            },
        })

        const submission = await apolloClient.mutate({
            mutation: SubmitContractDocument,
            variables: {
                input: {
                    contractID: draftContract.id,
                },
            },
        })

        if (submission.error || !submission.data?.submitContract.contract) {
            throw new Error(
                `Could not submit contract: ${JSON.stringify(submission.error)}`
            )
        }

        return submission.data.submitContract.contract
    } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error)
        throw new Error(
            `createAndSubmitContractOnlyPackage failed: ${errorMsg}`
        )
    }
}

const createAndSubmitEQROContract = async (
    apolloClient: ApolloClient,
    documents: FixtureDocuments
): Promise<Contract> => {
    try {
        // Make sure we can upload file before creating contract, this prevents
        // a bunch of draft contracts if the file upload failed.
        const contractDoc = await uploadFile(
            apolloClient,
            'trussel-guide.pdf',
            'PDF',
            'HEALTH_PLAN_DOCS',
            documents
        )

        const newContract = await apolloClient.mutate({
            mutation: CreateContractDocument,
            variables: {
                input: newSubmissionInput({
                    populationCovered: 'MEDICAID',
                    programIDs: [minnesotaStatePrograms[0].id],
                    managedCareEntities: ['MCO'],
                    submissionType: 'CONTRACT_ONLY',
                    riskBasedContract: false,
                    submissionDescription: 'Test EQRO submission',
                    contractType: 'BASE',
                    contractSubmissionType: 'EQRO',
                }),
            },
        })

        if (newContract.error || !newContract.data?.createContract.contract) {
            throw new Error(
                `Could not create draft EQRO contract: ${JSON.stringify(newContract.error)}`
            )
        }

        const draftContract = newContract.data.createContract.contract
        const draftRevision = draftContract.draftRevision

        if (!draftRevision) {
            throw new Error(
                `Draft contract did not contain draft revision: ${JSON.stringify(draftContract)}`
            )
        }

        const updateFormData = eqroFromData({
            contractDocuments: [contractDoc],
        })

        const updateContractDraftRevisionInput: UpdateContractDraftRevisionInput =
            {
                contractID: draftContract.id,
                lastSeenUpdatedAt: draftRevision.updatedAt,
                formData: updateFormData,
            }

        await apolloClient.mutate({
            mutation: UpdateContractDraftRevisionDocument,
            variables: {
                input: updateContractDraftRevisionInput,
            },
        })

        const submission = await apolloClient.mutate({
            mutation: SubmitContractDocument,
            variables: {
                input: {
                    contractID: draftContract.id,
                },
            },
        })

        if (submission.error || !submission.data?.submitContract.contract) {
            throw new Error(
                `Could not submit EQRO contract: ${JSON.stringify(submission.error)}`
            )
        }

        return submission.data.submitContract.contract
    } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error)
        throw new Error(`createAndSubmitEQROContract failed: ${errorMsg}`)
    }
}

const createAndSubmitContractWithRates = async (
    apolloClient: ApolloClient,
    documents: FixtureDocuments
): Promise<Contract> => {
    try {
        // Make sure we can upload file before creating contract, this prevents
        // a bunch of draft contracts if the file upload failed.
        const contractDoc = await uploadFile(
            apolloClient,
            'trussel-guide.pdf',
            'PDF',
            'HEALTH_PLAN_DOCS',
            documents
        )

        const rate1Doc = await uploadFile(
            apolloClient,
            'how-to-open-source.pdf',
            'PDF',
            'HEALTH_PLAN_DOCS',
            documents
        )

        const rate2Doc = await uploadFile(
            apolloClient,
            'how-to-open-source.pdf',
            'PDF',
            'HEALTH_PLAN_DOCS',
            documents
        )

        const newContract = await apolloClient.mutate({
            mutation: CreateContractDocument,
            variables: {
                input: newSubmissionInput(),
            },
        })

        if (newContract.error || !newContract.data?.createContract.contract) {
            throw new Error(
                `Could not create draft contract: ${JSON.stringify(newContract.error)}`
            )
        }

        const draftContract = newContract.data.createContract.contract
        const draftRevision = draftContract.draftRevision

        if (!draftRevision) {
            throw new Error(
                `Draft contract did not contain draft revision: ${JSON.stringify(draftContract)}`
            )
        }

        const updateFormData = contractFormData({
            submissionType: 'CONTRACT_AND_RATES',
            contractDocuments: [contractDoc],
        })

        const updateContractDraftRevisionInput: UpdateContractDraftRevisionInput =
            {
                contractID: draftContract.id,
                lastSeenUpdatedAt: draftRevision.updatedAt,
                formData: updateFormData,
            }

        const updatedContract = await apolloClient.mutate({
            mutation: UpdateContractDraftRevisionDocument,
            variables: {
                input: updateContractDraftRevisionInput,
            },
        })

        if (
            updatedContract.error ||
            !updatedContract.data?.updateContractDraftRevision.contract
                .draftRevision
        ) {
            throw new Error(
                `Could not update draft contract: ${JSON.stringify(updatedContract.error)}`
            )
        }

        const updatedDraftRevision =
            updatedContract.data.updateContractDraftRevision.contract
                .draftRevision

        const updateDraftContractRatesInput: UpdateDraftContractRatesInput = {
            contractID: draftContract.id,
            lastSeenUpdatedAt: updatedDraftRevision.updatedAt,
            updatedRates: [
                {
                    formData: rateFormData({
                        rateDateStart: '2025-06-01',
                        rateDateEnd: '2026-05-30',
                        rateDateCertified: '2025-04-15',
                        rateProgramIDs: [minnesotaStatePrograms[0].id],
                        rateDocuments: [rate1Doc],
                    }),
                    rateID: undefined,
                    type: 'CREATE',
                },
                {
                    formData: rateFormData({
                        rateDateStart: '2024-03-01',
                        rateDateEnd: '2025-04-30',
                        rateDateCertified: '2025-03-15',
                        rateProgramIDs: [minnesotaStatePrograms[1].id],
                        rateDocuments: [rate2Doc],
                    }),
                    rateID: undefined,
                    type: 'CREATE',
                },
            ],
        }

        await apolloClient.mutate({
            mutation: UpdateDraftContractRatesDocument,
            variables: {
                input: updateDraftContractRatesInput,
            },
        })

        const submission = await apolloClient.mutate({
            mutation: SubmitContractDocument,
            variables: {
                input: {
                    contractID: draftContract.id,
                },
            },
        })

        if (submission.error || !submission.data?.submitContract.contract) {
            throw new Error(
                `Could not submit contract: ${JSON.stringify(submission.error)}`
            )
        }

        return submission.data.submitContract.contract
    } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error)
        throw new Error(`createAndSubmitContractWithRates failed: ${errorMsg}`)
    }
}

const assignCmsDivision = async (
    apolloClient: ApolloClient,
    cmsUser: CmsUsersUnion,
    division: Division
): Promise<void> => {
    // get all users query
    const result = await apolloClient.query({
        query: IndexUsersDocument,
    })

    if (result.error || !result.data?.indexUsers) {
        throw new Error(
            `Could not query indexUsers: ${JSON.stringify(result.error)}`
        )
    }

    const users = result.data.indexUsers.edges.map(
        (edge: UserEdge) => edge.node
    )

    // Find user
    const user = users.find((user: User) => user.email === cmsUser.email)

    if (!user) {
        throw new Error(
            `assignCmsDivision: CMS user ${cmsUser.email} not found`
        )
    }

    // assign division mutation
    await apolloClient.mutate({
        mutation: UpdateDivisionAssignmentDocument,
        variables: {
            input: {
                cmsUserID: user.id,
                divisionAssignment: division,
            },
        },
    })
}

const fetchUser = async (
    apolloClient: ApolloClient
): Promise<User> => {
    // To seed, we just need to perform a graphql query and the api will add the user to the db
    const user = await apolloClient.query({
        query: FetchCurrentUserDocument,
    })

    if (user.error || !user.data?.fetchCurrentUser) {
        throw new Error(
            `Error: Could not seed user into DB: ${JSON.stringify(user.error)}`
        )
    }

    if (!user.data.fetchCurrentUser) {
        throw new Error(
            'Error: Seeding user into DB did not return user data in response.'
        )
    }

    return user.data.fetchCurrentUser
}

const createOAuthClient = async (
    apolloClient: ApolloClient,
    oauthClientUser: CMSUserLoginNames,
    delegatedUser?: CMSUserLoginNames
): Promise<ApiCreateOAuthClientResponseType> => {
    const indexUsersRes = await apolloClient.query<IndexUsersQuery>({
        query: IndexUsersDocument,
    })

    if (indexUsersRes.error || !indexUsersRes.data?.indexUsers) {
        throw new Error(
            `Error: Could not retrieve index users to for createOAuthClient. ${JSON.stringify(indexUsersRes.error)}`
        )
    }

    const indexUsers = indexUsersRes.data.indexUsers.edges.map(
        (edge) => edge.node
    )

    const apiUser = indexUsers.find(
        (user) => user?.email === userLoginData[oauthClientUser].email
    )

    if (!apiUser) {
        throw new Error(
            `Could not find oauthClientUser ${oauthClientUser}, from DB. Try logging it with the user before calling createOAuthClient command.`
        )
    }

    if (apiUser.role !== 'CMS_USER' && apiUser.role !== 'CMS_APPROVER_USER') {
        throw new Error(
            'User for OAuth client creation from DB was not a CMS_USER or CMS_APPROVER_USER'
        )
    }

    const apiDelegatedUser =
        delegatedUser &&
        indexUsers.find(
            (user) => user?.email === userLoginData[delegatedUser].email
        )

    if (delegatedUser && !apiDelegatedUser) {
        throw new Error(
            `Could not find delegatedUser, ${delegatedUser}, from DB. Try logging it with the user before calling createOAuthClient command.`
        )
    }

    if (
        delegatedUser &&
        apiDelegatedUser &&
        apiDelegatedUser.role !== 'CMS_USER' &&
        apiDelegatedUser.role !== 'CMS_APPROVER_USER'
    ) {
        throw new Error(
            'Delegated user from DB was not a CMS_USER or CMS_APPROVER_USER'
        )
    }

    const oauthClientResponse = await apolloClient.mutate({
        mutation: CreateOauthClientDocument,
        variables: {
            input: {
                description: 'Cypress integration test',
                userID: apiUser.id,
                scopes: ['CMS_SUBMISSION_ACTIONS']
            },
        },
    })

    if (oauthClientResponse.error || !oauthClientResponse.data) {
        throw new Error(
            `Error: Could not create OAuth client for user: ${JSON.stringify(oauthClientResponse.error)}`
        )
    }

    const oauthClient = oauthClientResponse.data.createOauthClient.oauthClient

    if (!oauthClient) {
        throw new Error(
            `Error: Creating new OAuth client returned with no data or errors.`
        )
    }

    return {
        client: oauthClient,
        clientUser: apiUser as CmsUsersUnion,
        delegatedUser: apiDelegatedUser as CmsUsersUnion,
    }
}

const requestOAuthToken = (
    oauthClient: OauthClient
): Cypress.Chainable<string> => {
    const url = Cypress.env('API_URL')
    const tokenUrl = `${url}/oauth/token`

    return cy
        .request({
            url: tokenUrl,
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({
                grant_type: 'client_credentials',
                client_id: oauthClient.clientId,
                client_secret: oauthClient.clientSecret,
            }).toString(),
            failOnStatusCode: false,
        })
        .then((response) => {
            if (response.status < 200 || response.status >= 300) {
                throw new Error(
                    `OAuth token request failed with status ${response.status}: ${JSON.stringify(response.body)}`
                )
            }

            const token = response.body.access_token

            if (!token) {
                throw new Error(
                    'OAuth token response did not contain an access_token'
                )
            }

            return token
        })
}

export type ThirdPartyApiRequestInput = {
    token: string
    document: DocumentNode
    delegatedUserId?: string
    variables?: Record<string, unknown>
}

export type ThirdPartyApiRequestOutput<TData = unknown> = {
    status: number
    data: TData
    errors?: GraphQLError[]
}

const thirdPartyApiRequest = <TData>(
    input: ThirdPartyApiRequestInput
): Cypress.Chainable<ThirdPartyApiRequestOutput<TData>> => {
    const url = Cypress.env('API_URL')
    const apiUrl = `${url}/v1/graphql/external`

    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${input.token}`,
    }

    if (input.delegatedUserId) {
        headers['x-acting-as-user'] = input.delegatedUserId
    }

    return cy
        .request({
            url: apiUrl,
            method: 'POST',
            headers,
            body: {
                query: print(input.document),
                variables: input.variables,
            },
            failOnStatusCode: false,
        })
        .then((response): ThirdPartyApiRequestOutput<TData> => {
            return {
                status: response.status,
                data: response.body.data,
                errors: response.body.errors,
            }
        })
}

Cypress.Commands.add(
    'apiCreateAndSubmitContractOnlySubmission',
    (stateUser): Cypress.Chainable<Contract> =>
        cy
            .task<DocumentNode>('readGraphQLSchema')
            .then({ timeout: 30000 }, (schema) =>
                cy
                    .task<Record<string, string>>('readFixtureDocuments')
                    .then({ timeout: 60000 }, (documents) =>
                        apolloClientWrapper(schema, stateUser, (apolloClient) =>
                            createAndSubmitContractOnlyPackage(
                                apolloClient,
                                documents
                            )
                        )
                    )
            )
)

Cypress.Commands.add(
    'apiCreateAndSubmitEQROSubmission',
    (stateUser): Cypress.Chainable<Contract> =>
        cy
            .task<DocumentNode>('readGraphQLSchema')
            .then({ timeout: 30000 }, (schema) =>
                cy
                    .task<Record<string, string>>('readFixtureDocuments')
                    .then({ timeout: 60000 }, (documents) =>
                        apolloClientWrapper(schema, stateUser, (apolloClient) =>
                            createAndSubmitEQROContract(apolloClient, documents)
                        )
                    )
            )
)

Cypress.Commands.add(
    'apiCreateAndSubmitContractWithRates',
    (stateUser): Cypress.Chainable<Contract> =>
        cy
            .task<DocumentNode>('readGraphQLSchema')
            .then({ timeout: 30000 }, (schema) =>
                cy
                    .task<Record<string, string>>('readFixtureDocuments')
                    .then({ timeout: 60000 }, (documents) =>
                        apolloClientWrapper(schema, stateUser, (apolloClient) =>
                            createAndSubmitContractWithRates(
                                apolloClient,
                                documents
                            )
                        )
                    )
            )
)

Cypress.Commands.add(
    'apiAssignDivisionToCMSUser',
    (cmsUser: CMSUserType, division: Division): Cypress.Chainable<void> =>
        cy
            .task<DocumentNode>('readGraphQLSchema')
            .then({ timeout: 30000 }, (schema) =>
                cy
                    .wrap(apolloClientWrapper(schema, cmsUser, fetchUser), {
                        timeout: 30000,
                    })
                    .then(() =>
                        apolloClientWrapper(
                            schema,
                            adminUser(),
                            (apolloClient) =>
                                assignCmsDivision(
                                    apolloClient,
                                    cmsUser,
                                    division
                                )
                        )
                    )
            )
)

Cypress.Commands.add(
    'apiCreateOAuthClient',
    (
        adminUser: AdminUserType,
        oauthClientUser: CMSUserLoginNames,
        delegatedUser?: CMSUserLoginNames
    ): Cypress.Chainable<ApiCreateOAuthClientResponseType> =>
        cy
            .task<DocumentNode>('readGraphQLSchema')
            .then({ timeout: 30000 }, (schema) =>
                apolloClientWrapper(schema, adminUser, (apolloClient) =>
                    createOAuthClient(
                        apolloClient,
                        oauthClientUser,
                        delegatedUser
                    )
                )
            )
)

// Command to request a OAuth token
Cypress.Commands.add(
    'apiRequestOAuthToken',
    (oauthClient: OauthClient): Cypress.Chainable<string> =>
        requestOAuthToken(oauthClient)
)

// Command for third party API requests using any query, mutation and delegated user request.
Cypress.Commands.add(
    'thirdPartyApiRequest',
    (
        input: ThirdPartyApiRequestInput
    ): Cypress.Chainable<ThirdPartyApiRequestOutput> =>
        thirdPartyApiRequest(input)
)
