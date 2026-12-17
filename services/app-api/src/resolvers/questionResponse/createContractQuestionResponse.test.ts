import { CreateContractQuestionResponseDocument } from '../../gen/gqlClient'
import {
    constructTestPostgresServer,
    createTestQuestion,
    createTestQuestionResponse,
    executeGraphQLOperation,
    updateTestStateAssignments,
} from '../../testHelpers/gqlHelpers'
import {
    approveTestContract,
    assertAnError,
    assertAnErrorCode,
} from '../../testHelpers'
import {
    createDBUsersWithFullData,
    testCMSUser,
    testStateUser,
} from '../../testHelpers/userHelpers'
import { testEmailConfig, testEmailer } from '../../testHelpers/emailerHelpers'
import { findStatePrograms } from '../../postgres'
import {
    createAndSubmitTestContractWithRate,
    createAndUpdateTestEQROContract,
    submitTestContract,
} from '../../testHelpers/gqlContractHelpers'
import { ContractSubmissionTypeRecord } from '@mc-review/constants'
import { testS3Client } from '../../testHelpers/s3Helpers'
import { sharedTestPrismaClient } from '../../testHelpers/storeHelpers'

describe('createContractQuestionResponse', () => {
    const cmsUser = testCMSUser()
    // add some users to the db, assign them to the state in each test
    const assignedUsers = [
        testCMSUser({
            givenName: 'Roku',
            email: 'roku@example.com',
        }),
        testCMSUser({
            givenName: 'Izumi',
            email: 'izumi@example.com',
        }),
    ]
    beforeAll(async () => {
        //Inserting a new CMS user, with division assigned, in postgres in order to create the question to user relationship.
        await createDBUsersWithFullData([...assignedUsers, cmsUser])
    })

    it('returns question response data', async () => {
        const stateServer = await constructTestPostgresServer()
        const cmsServer = await constructTestPostgresServer({
            context: {
                user: cmsUser,
            },
        })

        const contract = await createAndSubmitTestContractWithRate(stateServer)

        const createdQuestion = await createTestQuestion(cmsServer, contract.id)

        const createResponseResult = await createTestQuestionResponse(
            stateServer,
            createdQuestion.id
        )
        const responseCreatedAt = createResponseResult.responses[0].createdAt

        const prismaClient = await sharedTestPrismaClient()
        const contractTableRow = await prismaClient.contractTable.findUnique({
            where: { id: contract.id },
            select: { lastActionDate: true },
        })
        expect(contractTableRow?.lastActionDate).toEqual(responseCreatedAt)

        expect(createResponseResult).toEqual(
            expect.objectContaining({
                ...createdQuestion,
                responses: expect.arrayContaining([
                    expect.objectContaining({
                        id: expect.any(String),
                        questionID: createdQuestion.id,
                        documents: [
                            {
                                id: expect.any(String),
                                name: 'Test Question Response',
                                s3URL: 's3://bucketname/key/test1',
                                downloadURL: expect.any(String),
                                s3BucketName: 'bucketname',
                                s3Key: 'allusers/key',
                            },
                        ],
                        addedBy: expect.objectContaining({
                            role: 'STATE_USER',
                        }),
                    }),
                ]),
            })
        )
    })

    it('does not create or notify about a response from a different state', async () => {
        const stateServer = await constructTestPostgresServer()
        const cmsServer = await constructTestPostgresServer({
            context: { user: cmsUser },
        })
        const mockEmailer = testEmailer()
        const otherStateServer = await constructTestPostgresServer({
            context: {
                user: testStateUser({
                    stateCode: 'MN',
                    email: 'other-state@example.com',
                }),
            },
            emailer: mockEmailer,
        })
        const contract = await createAndSubmitTestContractWithRate(stateServer)
        const question = await createTestQuestion(cmsServer, contract.id)

        const prismaClient = await sharedTestPrismaClient()
        const readQuestion = () =>
            prismaClient.contractQuestion.findUniqueOrThrow({
                where: { id: question.id },
                include: {
                    responses: { include: { documents: true } },
                    contract: {
                        select: { updatedAt: true, lastActionDate: true },
                    },
                },
            })
        const before = await readQuestion()

        const createResponseResult = await executeGraphQLOperation(
            otherStateServer,
            {
                query: CreateContractQuestionResponseDocument,
                variables: {
                    input: {
                        questionID: question.id,
                        documents: [
                            {
                                name: 'Test Question Response',
                                s3URL: 's3://bucketname/key/test1',
                            },
                        ],
                    },
                },
            }
        )

        expect(assertAnErrorCode(createResponseResult)).toBe('BAD_USER_INPUT')
        expect(assertAnError(createResponseResult).message).toBe(
            `Contract question with ID: ${question.id} not found to attach response to`
        )
        expect(await readQuestion()).toEqual(before)
        expect(mockEmailer.sendEmail).not.toHaveBeenCalled()
    })

    it('returns an error when attempting to create response for a question that does not exist', async () => {
        const stateServer = await constructTestPostgresServer()
        const fakeID = 'abc-123'

        const createResponseResult = await executeGraphQLOperation(
            stateServer,
            {
                query: CreateContractQuestionResponseDocument,
                variables: {
                    input: {
                        questionID: fakeID,
                        documents: [
                            {
                                name: 'Test Question',
                                s3URL: 's3://bucketname/key/test1',
                            },
                        ],
                    },
                },
            }
        )

        expect(createResponseResult).toBeDefined()
        expect(assertAnErrorCode(createResponseResult)).toBe('BAD_USER_INPUT')
        expect(assertAnError(createResponseResult).message).toBe(
            `Contract question with ID: ${fakeID} not found to attach response to`
        )
    })

    it('returns an error when attempting to create response for a contract that has been approved', async () => {
        const stateServer = await constructTestPostgresServer()
        const cmsServer = await constructTestPostgresServer({
            context: {
                user: cmsUser,
            },
        })
        const contract = await createAndSubmitTestContractWithRate(stateServer)
        const createdQuestion = await createTestQuestion(cmsServer, contract.id)
        await approveTestContract(cmsServer, contract.id)

        const createResponseResult = await executeGraphQLOperation(
            stateServer,
            {
                query: CreateContractQuestionResponseDocument,
                variables: {
                    input: {
                        questionID: createdQuestion.id,
                        documents: [
                            {
                                name: 'Test Question',
                                s3URL: 's3://bucketname/key/test1',
                            },
                        ],
                    },
                },
            }
        )

        expect(createResponseResult).toBeDefined()
        expect(assertAnErrorCode(createResponseResult)).toBe('BAD_USER_INPUT')
        expect(assertAnError(createResponseResult).message).toBe(
            `Issue creating response for contract. Message: Cannot create response for contract in APPROVED status`
        )
    })

    it('returns an error if a cms user attempts to create a question response for a package', async () => {
        const stateServer = await constructTestPostgresServer()
        const cmsServer = await constructTestPostgresServer({
            context: {
                user: cmsUser,
            },
        })
        const contract = await createAndSubmitTestContractWithRate(stateServer)
        const createdQuestion = await createTestQuestion(cmsServer, contract.id)

        const createResponseResult = await executeGraphQLOperation(cmsServer, {
            query: CreateContractQuestionResponseDocument,
            variables: {
                input: {
                    questionID: createdQuestion.id,
                    documents: [
                        {
                            name: 'Test Question',
                            s3URL: 's3://bucketname/key/test1',
                        },
                    ],
                },
            },
        })

        expect(createResponseResult.errors).toBeDefined()
        expect(assertAnErrorCode(createResponseResult)).toBe('FORBIDDEN')
        expect(assertAnError(createResponseResult).message).toBe(
            'user not authorized to create a question response'
        )
    })

    it('sends CMS email', async () => {
        const emailConfig = testEmailConfig()
        const mockEmailer = testEmailer(emailConfig)
        const oactCMS = testCMSUser({
            divisionAssignment: 'OACT' as const,
        })
        const stateServer = await constructTestPostgresServer({
            emailer: mockEmailer,
        })
        const cmsServer = await constructTestPostgresServer({
            context: {
                user: oactCMS,
            },
            emailer: mockEmailer,
        })

        const assignedUserIDs = assignedUsers.map((u) => u.id)
        const assignedUserEmails = assignedUsers.map((u) => u.email)

        await updateTestStateAssignments(cmsServer, 'FL', assignedUserIDs)

        const contract = await createAndSubmitTestContractWithRate(
            stateServer,
            'FL',
            {
                riskBasedContract: true,
            }
        )

        const createdQuestion = await createTestQuestion(cmsServer, contract.id)

        await createTestQuestionResponse(stateServer, createdQuestion?.id)

        const contractName =
            contract.packageSubmissions[0].contractRevision.contractName

        const cmsRecipientEmails = [
            ...assignedUserEmails,
            ...emailConfig.devReviewTeamEmails,
            ...emailConfig.dmcoEmails,
            ...emailConfig.oactEmails,
        ]

        expect(mockEmailer.sendEmail).toHaveBeenNthCalledWith(
            5, // New response CMS email notification is the fifth email
            expect.objectContaining({
                subject: expect.stringContaining(
                    `[LOCAL] New Responses for ${contractName}`
                ),
                sourceEmail: emailConfig.emailSource,
                toAddresses: expect.arrayContaining(
                    Array.from(cmsRecipientEmails)
                ),
                bodyText: expect.stringContaining(
                    `The state submitted responses to OACT's questions about ${contractName}`
                ),
                bodyHTML: expect.stringContaining(
                    `<a href="http://localhost/submissions/${ContractSubmissionTypeRecord[contract.contractSubmissionType]}/${contract.id}/question-and-answers">View submission Q&A</a>`
                ),
            })
        )
    })

    it('sends CMS-only email for EQRO submissions (no state email)', async () => {
        const emailConfig = testEmailConfig()
        const mockEmailer = testEmailer(emailConfig)
        const dmcoCMS = testCMSUser({
            divisionAssignment: 'DMCO' as const,
        })
        const mockS3 = testS3Client()
        const stateServer = await constructTestPostgresServer({
            emailer: mockEmailer,
            s3Client: mockS3,
        })
        const cmsServer = await constructTestPostgresServer({
            context: {
                user: dmcoCMS,
            },
            emailer: mockEmailer,
            s3Client: mockS3,
        })

        const assignedUserIDs = assignedUsers.map((u) => u.id)
        await updateTestStateAssignments(cmsServer, 'FL', assignedUserIDs)
        const assignedUserEmails = assignedUsers.map((u) => u.email)

        const draft = await createAndUpdateTestEQROContract(stateServer, 'FL')
        const contract = await submitTestContract(stateServer, draft.id)

        const createdQuestion = await createTestQuestion(cmsServer, contract.id)
        await createTestQuestionResponse(stateServer, createdQuestion?.id)

        const contractName =
            contract.packageSubmissions[0].contractRevision.contractName

        // CMS response email was sent with EQRO recipient policy:
        // devReviewTeamEmails + dmcoEmails only — no state analysts, no division-specific.
        expect(mockEmailer.sendEmail).toHaveBeenCalledWith(
            expect.objectContaining({
                subject: expect.stringContaining(
                    `New Responses for ${contractName}`
                ),
                toAddresses: expect.arrayContaining([
                    ...emailConfig.devReviewTeamEmails,
                    ...emailConfig.dmcoEmails,
                ]),
            })
        )
        expect(mockEmailer.sendEmail).not.toHaveBeenCalledWith(
            expect.objectContaining({
                subject: expect.stringContaining(
                    `New Responses for ${contractName}`
                ),
                toAddresses: expect.arrayContaining(assignedUserEmails),
            })
        )
        expect(mockEmailer.sendEmail).not.toHaveBeenCalledWith(
            expect.objectContaining({
                subject: expect.stringContaining(
                    `New Responses for ${contractName}`
                ),
                toAddresses: expect.arrayContaining(
                    emailConfig.dmcpReviewEmails
                ),
            })
        )
        expect(mockEmailer.sendEmail).not.toHaveBeenCalledWith(
            expect.objectContaining({
                subject: expect.stringContaining(
                    `New Responses for ${contractName}`
                ),
                toAddresses: expect.arrayContaining(emailConfig.oactEmails),
            })
        )

        // No state-side response confirmation email was sent for EQRO.
        expect(mockEmailer.sendEmail).not.toHaveBeenCalledWith(
            expect.objectContaining({
                subject: expect.stringContaining(
                    `Response submitted to CMS for ${contractName}`
                ),
            })
        )
    })

    it('sends State email', async () => {
        const emailConfig = testEmailConfig()
        const mockEmailer = testEmailer(emailConfig)
        const oactCMS = testCMSUser({
            divisionAssignment: 'OACT' as const,
        })
        const stateServer = await constructTestPostgresServer({
            emailer: mockEmailer,
        })
        const cmsServer = await constructTestPostgresServer({
            context: {
                user: oactCMS,
            },
            emailer: mockEmailer,
        })

        const contract = await createAndSubmitTestContractWithRate(stateServer)

        const createdQuestion = await createTestQuestion(cmsServer, contract.id)

        await createTestQuestionResponse(stateServer, createdQuestion?.id)

        const statePrograms = findStatePrograms(contract.stateCode)
        if (statePrograms instanceof Error) {
            throw new Error(
                `Unexpected error: No state programs found for stateCode ${contract.stateCode}`
            )
        }

        const pkgName =
            contract.packageSubmissions[0].contractRevision.contractName
        const formData =
            contract.packageSubmissions[0].contractRevision.formData
        const stateReceiverEmails = [
            'james@example.com',
            ...formData.stateContacts.map((contact) => contact.email),
        ]

        expect(mockEmailer.sendEmail).toHaveBeenNthCalledWith(
            6, // New response state email notification is the fifth email
            expect.objectContaining({
                subject: expect.stringContaining(
                    `[LOCAL] Response submitted to CMS for ${pkgName}`
                ),
                sourceEmail: emailConfig.emailSource,
                toAddresses: expect.arrayContaining(
                    Array.from(stateReceiverEmails)
                ),
                bodyText: expect.stringContaining(
                    `${oactCMS.divisionAssignment} round 1 response was successfully submitted`
                ),
                bodyHTML: expect.stringContaining(
                    `<a href="http://localhost/submissions/${ContractSubmissionTypeRecord[contract.contractSubmissionType]}/${contract.id}/question-and-answers">View response</a>`
                ),
            })
        )
    })
})
