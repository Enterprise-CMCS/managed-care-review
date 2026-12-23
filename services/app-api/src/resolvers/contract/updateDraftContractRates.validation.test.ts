import { describe, expect, it, vi } from 'vitest'
import type { GraphQLResolveInfo } from 'graphql'
import type {
    ContractSubmissionType,
    UpdateContractRateInput,
} from '../../gen/gqlServer'
import type { Store } from '../../postgres'
import { defaultContext } from '../../testHelpers/gqlHelpers'
import { mockRateFormDataInput as gqlRateFormDataInput } from '../../testHelpers/rateDataMocks'
import { testStateUser } from '../../testHelpers/userHelpers'
import { updateDraftContractRates } from './updateDraftContractRates'

// Date scalars have already been parsed when GraphQL invokes the resolver.
function mockRateFormDataInput() {
    return {
        ...gqlRateFormDataInput(),
        rateDateCertified: undefined,
        rateDateStart: new Date('2024-01-01'),
        rateDateEnd: new Date('2025-01-01'),
        amendmentEffectiveDateStart: new Date('2024-02-01'),
        amendmentEffectiveDateEnd: new Date('2025-02-01'),
    }
}

function mockLinkedRate(stateCode = 'MN') {
    return {
        id: 'linked-rate',
        stateCode,
        status: 'SUBMITTED',
        consolidatedStatus: 'SUBMITTED',
        parentContractID: 'other-contract',
    }
}

function setupResolver({
    contractSubmissionType = 'HEALTH_PLAN',
    draftRates = [],
}: {
    contractSubmissionType?: ContractSubmissionType
    draftRates?: ReturnType<typeof mockLinkedRate>[]
} = {}) {
    const updatedAt = new Date('2026-01-01T00:00:00.000Z')
    const contract = {
        id: 'test-contract',
        stateCode: 'MN',
        contractSubmissionType,
        consolidatedStatus: 'DRAFT',
        draftRevision: {
            updatedAt,
            formData: { ilosExternalRates: [{ id: 'existing-external' }] },
        },
        draftRates,
    }
    const store = {
        findContractWithHistory: vi.fn().mockResolvedValue(contract),
        findStatePrograms: vi.fn().mockReturnValue([]),
        findRateWithHistory: vi.fn().mockResolvedValue(mockLinkedRate()),
        updateDraftContractRates: vi.fn().mockResolvedValue(contract),
    }
    const resolver = updateDraftContractRates(store as unknown as Store)
    if (typeof resolver !== 'function') {
        throw new Error('Expected updateDraftContractRates resolver function')
    }

    return {
        store,
        contract,
        run: (updatedRates: UpdateContractRateInput[]) =>
            resolver(
                {},
                {
                    input: {
                        contractID: contract.id,
                        lastSeenUpdatedAt: updatedAt,
                        updatedRates,
                    },
                },
                {
                    ...defaultContext(),
                    user: testStateUser({ stateCode: 'MN' }),
                },
                {} as GraphQLResolveInfo
            ),
    }
}

describe('updateDraftContractRates input validation', () => {
    it('accepts CREATE without rateID and LINK without formData', async () => {
        const { run, store, contract } = setupResolver()

        const result = await run([
            { type: 'CREATE', formData: mockRateFormDataInput() },
            { type: 'LINK', rateID: 'linked-rate' },
        ])

        expect(result.contract).toBe(contract)
        expect(store.updateDraftContractRates).toHaveBeenCalledWith({
            contractID: contract.id,
            rateUpdates: {
                create: [{ formData: expect.any(Object), ratePosition: 1 }],
                update: [],
                link: [{ rateID: 'linked-rate', ratePosition: 2 }],
                unlink: [],
                delete: [],
                external: undefined,
            },
        })
    })

    it('numbers external and linked rates on an ILOS submission by their place in the list', async () => {
        const { run, store, contract } = setupResolver({
            contractSubmissionType: 'ILOS',
        })

        await run([
            {
                type: 'EXTERNAL',
                externalRate: { rateControlName: 'new external' },
            },
            { type: 'LINK', rateID: 'linked-rate' },
            {
                type: 'EXTERNAL',
                externalRate: {
                    id: 'existing-external',
                    rateControlName: 'kept external',
                },
            },
        ])

        expect(store.updateDraftContractRates).toHaveBeenCalledWith({
            contractID: contract.id,
            rateUpdates: {
                create: [],
                update: [],
                link: [{ rateID: 'linked-rate', ratePosition: 2 }],
                unlink: [],
                delete: [],
                external: [
                    { rateControlName: 'new external', position: 1 },
                    {
                        id: 'existing-external',
                        rateControlName: 'kept external',
                        position: 3,
                    },
                ],
            },
        })
    })

    it('rejects the same external rate id twice in one list', async () => {
        const { run, store } = setupResolver({ contractSubmissionType: 'ILOS' })

        await expect(
            run([
                { type: 'EXTERNAL', externalRate: { id: 'existing-external' } },
                { type: 'EXTERNAL', externalRate: { id: 'existing-external' } },
            ])
        ).rejects.toMatchObject({
            extensions: { code: 'BAD_USER_INPUT' },
        })
        expect(store.updateDraftContractRates).not.toHaveBeenCalled()
    })

    it('rejects an EQRO submission before validating malformed rate data', async () => {
        const { run, store } = setupResolver({ contractSubmissionType: 'EQRO' })

        await expect(run([{ type: 'CREATE' }])).rejects.toMatchObject({
            message: 'Submission type EQRO does not support rate updates.',
            extensions: { code: 'BAD_USER_INPUT' },
        })
        expect(store.updateDraftContractRates).not.toHaveBeenCalled()
    })

    it.each<{ name: string; input: UpdateContractRateInput }>([
        {
            name: 'CREATE with rateID',
            input: {
                type: 'CREATE',
                rateID: 'unexpected-rate',
                formData: mockRateFormDataInput(),
            },
        },
        {
            name: 'CREATE with null rateID',
            input: {
                type: 'CREATE',
                rateID: null,
                formData: mockRateFormDataInput(),
            },
        },
        {
            name: 'CREATE without formData',
            input: { type: 'CREATE' },
        },
        {
            name: 'LINK with formData',
            input: {
                type: 'LINK',
                rateID: 'linked-rate',
                formData: mockRateFormDataInput(),
            },
        },
        {
            name: 'LINK with null formData',
            input: { type: 'LINK', rateID: 'linked-rate', formData: null },
        },
        {
            name: 'LINK without rateID',
            input: { type: 'LINK' },
        },
        {
            name: 'UPDATE without rateID',
            input: { type: 'UPDATE', formData: mockRateFormDataInput() },
        },
        {
            name: 'UPDATE without formData',
            input: { type: 'UPDATE', rateID: 'updated-rate' },
        },
        {
            name: 'LINK with externalRate',
            input: {
                type: 'LINK',
                rateID: 'linked-rate',
                externalRate: { rateControlName: 'ext' },
            },
        },
        {
            name: 'EXTERNAL without externalRate',
            input: { type: 'EXTERNAL' },
        },
        {
            name: 'EXTERNAL with rateID',
            input: {
                type: 'EXTERNAL',
                rateID: 'linked-rate',
                externalRate: { rateControlName: 'ext' },
            },
        },
    ])('rejects $name without writing rates', async ({ input }) => {
        const { run, store } = setupResolver()

        await expect(run([input])).rejects.toMatchObject({
            message: expect.stringContaining(
                'updatedRates not correctly formatted'
            ),
            extensions: { code: 'BAD_USER_INPUT' },
        })
        expect(store.updateDraftContractRates).not.toHaveBeenCalled()
    })
})

describe('updateDraftContractRates state authorization', () => {
    const forbiddenRate = {
        message: 'user not authorized to include a rate from a different state',
        extensions: { code: 'FORBIDDEN' },
    }

    it('rejects a different-state LINK before checking rate status or writing', async () => {
        const { run, store } = setupResolver()
        store.findRateWithHistory.mockResolvedValue({
            ...mockLinkedRate('MA'),
            consolidatedStatus: 'WITHDRAWN',
        })

        await expect(
            run([{ type: 'LINK', rateID: 'linked-rate' }])
        ).rejects.toMatchObject(forbiddenRate)
        expect(store.updateDraftContractRates).not.toHaveBeenCalled()
    })

    it.each(['LINK', 'UPDATE'] as const)(
        'rejects %s for a preexisting cross-state draft relationship',
        async (type) => {
            const rate = mockLinkedRate('MA')
            const { run, store } = setupResolver({ draftRates: [rate] })
            const input =
                type === 'LINK'
                    ? { type, rateID: rate.id }
                    : {
                          type,
                          rateID: rate.id,
                          formData: mockRateFormDataInput(),
                      }

            await expect(run([input])).rejects.toMatchObject(forbiddenRate)
            expect(store.updateDraftContractRates).not.toHaveBeenCalled()
        }
    )

    it('unlinks an omitted different-state draft rate without deleting it', async () => {
        const rate = { ...mockLinkedRate('MA'), status: 'DRAFT' }
        const { run, store, contract } = setupResolver({ draftRates: [rate] })
        store.updateDraftContractRates.mockResolvedValue({
            ...contract,
            draftRates: [],
        })

        const result = await run([])

        expect(await result.contract).toMatchObject({ draftRates: [] })
        expect(store.updateDraftContractRates).toHaveBeenCalledWith({
            contractID: contract.id,
            rateUpdates: {
                create: [],
                update: [],
                link: [],
                unlink: [{ rateID: rate.id }],
                delete: [],
            },
        })
    })

    it('permits retaining a same-state link and updating a same-state child', async () => {
        const linked = mockLinkedRate()
        const child = {
            ...mockLinkedRate(),
            id: 'child-rate',
            status: 'DRAFT',
            consolidatedStatus: 'DRAFT',
            parentContractID: 'test-contract',
        }
        const { run, store, contract } = setupResolver({
            draftRates: [child, linked],
        })
        store.updateDraftContractRates.mockResolvedValue({
            ...contract,
            draftRates: [linked, child],
        })

        const result = await run([
            { type: 'LINK', rateID: linked.id },
            {
                type: 'UPDATE',
                rateID: child.id,
                formData: mockRateFormDataInput(),
            },
        ])

        expect(await result.contract).toMatchObject({
            draftRates: [linked, child],
        })
        expect(store.findRateWithHistory).not.toHaveBeenCalled()
        expect(store.updateDraftContractRates).toHaveBeenCalledWith({
            contractID: contract.id,
            rateUpdates: {
                create: [],
                update: [
                    {
                        rateID: child.id,
                        formData: expect.any(Object),
                        ratePosition: 2,
                    },
                ],
                link: [{ rateID: linked.id, ratePosition: 1 }],
                unlink: [],
                delete: [],
            },
        })
    })
})
