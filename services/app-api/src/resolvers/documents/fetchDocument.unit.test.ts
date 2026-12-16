import type { GraphQLResolveInfo } from 'graphql'
import type { DocumentTypes } from '../../domain-models/DocumentType'
import type { Context } from '../../handlers/apollo_gql'
import type { ExtendedPrismaClient } from '../../postgres/prismaClient'
import { findDocumentById } from '../../postgres/documents/findDocumentById'
import {
    testAdminUser,
    testCMSUser,
    testReadOnlyUser,
    testStateUser,
} from '../../testHelpers/userFactories'
import { fetchDocumentResolver } from './fetchDocument'

const owner = { stateCode: 'FL' }
const owningUser = testStateUser({ stateCode: 'FL' })
const otherUser = testStateUser({ stateCode: 'MN' })
const fixture = {
    id: 'test-document',
    name: 'synthetic.pdf',
    s3URL: 's3://test-bucket/synthetic.pdf',
    s3Key: 'test-key',
    s3BucketName: 'test-bucket',
    sha256: 'test-sha',
}
const signedURL = 'https://example.invalid/synthetic.pdf'
const oauthClient: NonNullable<Context['oauthClient']> = {
    clientId: 'test-client',
    grants: ['client_credentials'],
    iss: 'mcreview-test',
    scopes: [],
    isDelegatedUser: false,
}

const contractRevision = { contract: owner, submitInfoID: 'submit' }
const rateRevision = { rate: owner, submitInfoID: 'submit' }
const contractQuestion = { contract: owner, actions: [] }
const rateQuestion = { rate: owner, actions: [] }

const revisionDocuments = [
    ['CONTRACT_DOC', 'contractDocument', 'contractRevision', contractRevision],
    [
        'CONTRACT_SUPPORTING_DOC',
        'contractSupportingDocument',
        'contractRevision',
        contractRevision,
    ],
    ['RATE_DOC', 'rateDocument', 'rateRevision', rateRevision],
    [
        'RATE_SUPPORTING_DOC',
        'rateSupportingDocument',
        'rateRevision',
        rateRevision,
    ],
] as const

const baseDocuments = [
    ...revisionDocuments.map(
        ([type, table, relation, revision]) =>
            [type, table, { [relation]: revision }] as const
    ),
    [
        'CONTRACT_QUESTION_DOC',
        'contractQuestionDocument',
        { actions: [], question: contractQuestion },
    ],
    [
        'CONTRACT_QUESTION_RESPONSE_DOC',
        'contractQuestionResponseDocument',
        { actions: [], response: { actions: [], question: contractQuestion } },
    ],
    [
        'RATE_QUESTION_DOC',
        'rateQuestionDocument',
        { actions: [], question: rateQuestion },
    ],
    [
        'RATE_QUESTION_RESPONSE_DOC',
        'rateQuestionResponseDocument',
        { actions: [], response: { actions: [], question: rateQuestion } },
    ],
] as const

function setupLookup(delegates: Record<string, unknown>) {
    const prisma = {
        ...Object.fromEntries(
            baseDocuments.map(([, table]) => [
                table,
                { findUnique: vi.fn().mockResolvedValue(null) },
            ])
        ),
        ...delegates,
    } as unknown as ExtendedPrismaClient
    const getURL = vi.fn().mockResolvedValue(signedURL)
    const lookup = vi.fn((id: string, type?: DocumentTypes) =>
        findDocumentById(prisma, id, type)
    )
    const resolve = fetchDocumentResolver(
        { findDocumentById: lookup },
        { getURL }
    )
    if (typeof resolve !== 'function')
        throw new Error('Expected fetchDocument resolver function')

    return {
        getURL,
        lookup,
        fetch: (context: Context, documentType?: DocumentTypes) =>
            resolve(
                {},
                { input: { documentID: fixture.id, documentType } },
                context,
                {} as GraphQLResolveInfo
            ),
    }
}

function baseLookup(table: string, relations: object) {
    return setupLookup({
        [table]: {
            findUnique: vi.fn().mockResolvedValue({ ...fixture, ...relations }),
        },
    })
}

describe('fetchDocument authorization', () => {
    it.each(baseDocuments)(
        'authorizes %s by its owning record with or without a type',
        async (type, table, relations) => {
            const { fetch, getURL } = baseLookup(table, relations)

            for (const providedType of [type, undefined]) {
                await expect(
                    fetch({ user: otherUser }, providedType)
                ).rejects.toMatchObject({ extensions: { code: 'FORBIDDEN' } })
            }
            expect(getURL).not.toHaveBeenCalled()

            for (const providedType of [type, undefined]) {
                await expect(
                    fetch({ user: owningUser }, providedType)
                ).resolves.toEqual({
                    document: { ...fixture, downloadURL: signedURL },
                })
                expect(getURL).toHaveBeenLastCalledWith(
                    fixture.s3Key,
                    type.includes('QUESTION')
                        ? 'QUESTION_ANSWER_DOCS'
                        : 'HEALTH_PLAN_DOCS',
                    3600
                )
            }
        }
    )

    it.each([testCMSUser(), testAdminUser(), testReadOnlyUser()])(
        'preserves parent read permissions for $role',
        async (user) => {
            const { fetch, getURL } = baseLookup('contractDocument', {
                contractRevision,
            })
            await expect(
                fetch({ user }, 'CONTRACT_DOC')
            ).resolves.toMatchObject({ document: { downloadURL: signedURL } })
            expect(getURL).toHaveBeenCalledOnce()
        }
    )

    it('requires OAuth read grants and still applies the authenticated user’s state', async () => {
        const { fetch, lookup, getURL } = baseLookup('contractDocument', {
            contractRevision,
        })
        await expect(
            fetch({
                user: owningUser,
                oauthClient: { ...oauthClient, grants: [] },
            })
        ).rejects.toMatchObject({
            extensions: {
                code: 'FORBIDDEN',
                cause: 'INSUFFICIENT_OAUTH_GRANTS',
            },
        })
        expect(lookup).not.toHaveBeenCalled()
        await expect(
            fetch({ user: otherUser, oauthClient })
        ).rejects.toMatchObject({ extensions: { code: 'FORBIDDEN' } })
        expect(getURL).not.toHaveBeenCalled()
        await expect(
            fetch({ user: owningUser, oauthClient })
        ).resolves.toMatchObject({ document: { downloadURL: signedURL } })
        expect(getURL).toHaveBeenCalledOnce()
    })

    it('does not use an unmatched requested type for signing', async () => {
        const { fetch, getURL } = baseLookup('contractQuestionDocument', {
            actions: [],
            question: contractQuestion,
        })
        await expect(
            fetch({ user: owningUser }, 'RATE_QUESTION_DOC')
        ).rejects.toMatchObject({ extensions: { code: 'NOT_FOUND' } })
        expect(getURL).not.toHaveBeenCalled()
    })

    it.each(revisionDocuments)(
        'does not sign a %s on an unsubmitted revision',
        async (type, table, relation, revision) => {
            const { fetch, getURL } = baseLookup(table, {
                [relation]: { ...revision, submitInfoID: null },
            })

            for (const providedType of [type, undefined]) {
                await expect(
                    fetch({ user: testAdminUser() }, providedType)
                ).rejects.toMatchObject({ extensions: { code: 'NOT_FOUND' } })
            }
            expect(getURL).not.toHaveBeenCalled()
        }
    )

    it.each([
        [
            'unresolved owner',
            'rateDocument',
            {
                rateRevision: {
                    ...rateRevision,
                    rate: { stateCode: undefined },
                },
            },
        ],
        [
            'deleted question',
            'contractQuestionResponseDocument',
            {
                actions: [],
                response: {
                    actions: [],
                    question: {
                        ...contractQuestion,
                        actions: [{ action: 'DELETE' }],
                    },
                },
            },
        ],
        [
            'deleted response',
            'rateQuestionResponseDocument',
            {
                actions: [],
                response: {
                    actions: [{ action: 'CASCADE_DELETE' }],
                    question: rateQuestion,
                },
            },
        ],
        [
            'deleted attachment',
            'rateQuestionDocument',
            { actions: [{ action: 'DELETE' }], question: rateQuestion },
        ],
    ] as const)(
        'does not sign documents for a %s even for a privileged reader',
        async (_reason, table, relations) => {
            const { fetch, getURL } = baseLookup(table, relations)
            await expect(
                fetch({ user: testAdminUser() })
            ).rejects.toMatchObject({ extensions: { code: 'NOT_FOUND' } })
            expect(getURL).not.toHaveBeenCalled()
        }
    )
})

describe('fetchDocument override lookups', () => {
    it.each([
        [
            'CONTRACT_DOC',
            'contractDocumentOverride',
            'contract',
            'contractDocuments',
        ],
        [
            'CONTRACT_SUPPORTING_DOC',
            'contractSupportingDocumentOverride',
            'contract',
            'supportingDocuments',
        ],
        ['RATE_DOC', 'rateDocumentOverride', 'rate', 'rateDocuments'],
        [
            'RATE_SUPPORTING_DOC',
            'rateSupportingDocumentOverride',
            'rate',
            'supportingDocuments',
        ],
    ] as const)(
        'authorizes a typed %s override by its persisted revision',
        async (type, table, parent, array) => {
            const createdAt = new Date('2025-01-01')
            const targetRow = {
                ...fixture,
                createdAt,
                documentOp: 'ADD',
                documentSha256: fixture.sha256,
                documentID: null,
                dateAdded: null,
                dateAddedOp: null,
                [`${parent}RevisionOverride`]: {
                    [`${parent}RevisionID`]: 'test-revision',
                    [`${parent}Override`]: { [`${parent}ID`]: 'test-owner' },
                },
            }
            const revision = {
                id: 'test-revision',
                [`${parent}ID`]: 'test-owner',
                [parent]: owner,
                contractDocuments: [],
                rateDocuments: [],
                supportingDocuments: [],
                revisionOverrides: [
                    {
                        id: 'test-revision-override',
                        createdAt,
                        contractType: null,
                        contractTypeOp: null,
                        dsnpContract: null,
                        dsnpContractOp: null,
                        rateMedicaidPopulations: [],
                        rateMedicaidPopulationsOp: null,
                        contractDocuments: [],
                        rateDocuments: [],
                        supportingDocuments: [],
                        [array]: [targetRow],
                    },
                ],
            }
            const findRevision = vi.fn().mockResolvedValue(revision)
            const { fetch, getURL } = setupLookup({
                [table]: { findFirst: vi.fn().mockResolvedValue(targetRow) },
                [`${parent}RevisionTable`]: { findUnique: findRevision },
            })

            await expect(
                fetch({ user: otherUser }, type)
            ).rejects.toMatchObject({ extensions: { code: 'FORBIDDEN' } })
            await expect(fetch({ user: owningUser })).rejects.toMatchObject({
                extensions: { code: 'NOT_FOUND' },
            })
            expect(getURL).not.toHaveBeenCalled()
            await expect(fetch({ user: owningUser }, type)).resolves.toEqual({
                document: { ...fixture, downloadURL: signedURL },
            })
            expect(getURL).toHaveBeenCalledWith(
                fixture.s3Key,
                'HEALTH_PLAN_DOCS',
                3600
            )
            expect(findRevision).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { id: revision.id, submitInfoID: { not: null } },
                })
            )
        }
    )
})
