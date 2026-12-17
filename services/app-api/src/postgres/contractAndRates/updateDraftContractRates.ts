import type {
    ContractType,
    RateFormEditableType,
} from '../../domain-models/contractAndRates'
import { NotFoundError } from '../postgresErrors'
import type { ExtendedPrismaClient } from '../prismaClient'
import type { PrismaTransactionType } from '../prismaTypes'
import { findContractWithHistory } from './findContractWithHistory'
import {
    prismaRateCreateFormDataFromDomain,
    prismaUpdateRateFormDataFromDomain,
} from './prismaContractRateAdaptors'
import { runTransactionWithRowLock } from '../prismaHelpers'
import { nullify } from '../prismaDomainAdaptors'

interface UpdatedRatesType {
    create: {
        formData: RateFormEditableType
        ratePosition: number
    }[]
    update: {
        rateID: string
        formData: RateFormEditableType
        ratePosition: number
    }[]
    link: {
        rateID: string
        ratePosition: number
    }[]
    unlink: {
        rateID: string
    }[]
    delete: {
        rateID: string
    }[]
    // ILOS submissions only. The full list of external rates on the draft;
    // rows not in it are deleted. Health plan callers leave it undefined.
    external?: {
        id?: string
        rateControlName?: string
        rateDateStart?: Date
        rateDateEnd?: Date
        position: number
    }[]
}

interface UpdateDraftContractRatesArgsType {
    contractID: string
    rateUpdates: UpdatedRatesType
}

async function updateDraftContractRatesInsideTransaction(
    tx: PrismaTransactionType,
    args: UpdateDraftContractRatesArgsType
): Promise<ContractType | Error> {
    // for now, get the latest contract revision, eventually we'll have rate revisions directly on this
    const contract = await tx.contractTable.findUnique({
        where: {
            id: args.contractID,
        },
        include: {
            revisions: {
                take: 1,
                where: {
                    submitInfoID: null,
                    undoUnlockInfoID: null,
                },
                orderBy: {
                    createdAt: 'desc',
                },
            },
        },
    })

    if (!contract) {
        return new NotFoundError(
            'contract not found with ID: ' + args.contractID
        )
    }

    const draftRevision = contract.revisions[0]
    if (!draftRevision) {
        return new Error(
            'PROGRAMMER ERROR: This draft contract has no draft revision'
        )
    }

    // figure out the rate number range for created rates.
    const state = await tx.state.findUnique({
        where: { stateCode: contract.stateCode },
    })

    if (!state) {
        return new Error(
            'PROGRAMER ERROR: No state found with code: ' + contract.stateCode
        )
    }

    let nextRateNumber = state.latestStateRateCertNumber + 1

    // create new rates with new revisions
    const createdRateJoins: { rateID: string; ratePosition: number }[] = []
    for (const createRateArg of args.rateUpdates.create) {
        const rateFormData = createRateArg.formData
        const thisRateNumber = nextRateNumber
        nextRateNumber++

        const rateToCreate = {
            stateCode: contract.stateCode,
            stateNumber: thisRateNumber,
            revisions: {
                create: prismaRateCreateFormDataFromDomain(rateFormData),
            },
        }

        const createdRate = await tx.rateTable.create({
            data: rateToCreate,
            include: {
                revisions: true,
            },
        })

        createdRateJoins.push({
            rateID: createdRate.id,
            ratePosition: createRateArg.ratePosition,
        })
    }

    // to delete draft rates, we need to delete their revisions first
    await tx.rateRevisionTable.deleteMany({
        where: {
            rateID: {
                in: args.rateUpdates.delete.map((ru) => ru.rateID),
            },
        },
    })
    await tx.rateTable.deleteMany({
        where: {
            id: {
                in: args.rateUpdates.delete.map((ru) => ru.rateID),
            },
        },
    })

    // new rate + contract Linking tables

    // for each of the links, we have to get the order right
    // all the newly valid links are from create/update/link
    const links: { rateID: string; ratePosition: number }[] = [
        ...createdRateJoins.map((rj) => ({
            rateID: rj.rateID,
            ratePosition: rj.ratePosition,
        })),
        ...args.rateUpdates.update.map((ru) => ({
            rateID: ru.rateID,
            ratePosition: ru.ratePosition,
        })),
        ...args.rateUpdates.link.map((ru) => ({
            rateID: ru.rateID,
            ratePosition: ru.ratePosition,
        })),
    ]

    // Check our work, these should be an incrementing list of ratePositions.
    // External rates share the sequence with the linked rates.
    const externalRates = args.rateUpdates.external ?? []
    const ratePositions = [
        ...links.map((l) => l.ratePosition),
        ...externalRates.map((er) => er.position),
    ].sort((a, b) => a - b)
    let lastPosition = 0
    for (const ratePosition of ratePositions) {
        if (ratePosition !== lastPosition + 1) {
            console.error(
                'Updated Rate ratePositions Are Not Ordered',
                ratePositions
            )
            return new Error(
                'updateDraftContractRates called with discontinuous order ratePositions'
            )
        }
        lastPosition++
    }

    await tx.contractTable.update({
        where: { id: args.contractID },
        data: {
            draftRates: {
                deleteMany: {},
                create: links,
            },
        },
    })

    // end new R+C Contract Linking Tables

    // ILOS external rates: drop the ones left out of the list, then update by
    // id or create the ones without one.
    if (args.rateUpdates.external) {
        await tx.iLOSExternalRate.deleteMany({
            where: {
                contractRevisionID: draftRevision.id,
                id: {
                    notIn: externalRates.flatMap((er) => er.id ?? []),
                },
            },
        })

        for (const er of externalRates) {
            const data = {
                rateControlName: nullify(er.rateControlName),
                rateDateStart: nullify(er.rateDateStart),
                rateDateEnd: nullify(er.rateDateEnd),
                position: er.position,
            }
            if (er.id) {
                await tx.iLOSExternalRate.update({
                    where: { id: er.id, contractRevisionID: draftRevision.id },
                    data,
                })
            } else {
                await tx.iLOSExternalRate.create({
                    data: { ...data, contractRevisionID: draftRevision.id },
                })
            }
        }

        // External rates are part of the draft's form data, so saving them
        // counts as editing the draft. Bump updatedAt so lastSeenUpdatedAt
        // checks catch a stale client.
        await tx.contractRevisionTable.update({
            where: { id: draftRevision.id },
            data: { updatedAt: new Date() },
        })
    }

    // update existing rates
    for (const ru of args.rateUpdates.update) {
        const draftRev = await tx.rateRevisionTable.findFirst({
            where: {
                rateID: ru.rateID,
                submitInfoID: null,
                undoUnlockInfoID: null,
            },
        })

        if (!draftRev) {
            return new Error(
                'attempting to update a rate that is not editable: ' + ru.rateID
            )
        }

        await tx.rateRevisionTable.update({
            where: { id: draftRev.id },
            data: prismaUpdateRateFormDataFromDomain(ru.formData),
        })
    }

    // unlink old data from disconnected rates
    // This does nothing, just checks that the rates all exist. We are removing based on LINK being populated...
    for (const ru of args.rateUpdates.unlink) {
        const draftRev = await tx.rateRevisionTable.findFirst({
            where: {
                rateID: ru.rateID,
            },
            orderBy: {
                createdAt: 'desc',
            },
        })

        if (!draftRev) {
            return new Error(
                'attempting to unlink a rate with no revision: ' + ru.rateID
            )
        }
    }

    return findContractWithHistory(tx, args.contractID)
}

async function updateDraftContractRates(
    client: ExtendedPrismaClient,
    args: UpdateDraftContractRatesArgsType
): Promise<ContractType | Error> {
    return runTransactionWithRowLock({
        client,
        operationName: 'updateDraftContractRates',
        table: 'ContractTable',
        id: args.contractID,
        transaction: async (tx) => {
            const result = await updateDraftContractRatesInsideTransaction(
                tx,
                args
            )
            if (result instanceof Error) {
                throw result
            }

            // Check the rebuilt draft before committing or returning it.
            if (
                result.draftRates?.some(
                    (rate) => rate.stateCode !== result.stateCode
                )
            ) {
                throw new Error(
                    'Draft contract contains a rate from a different state'
                )
            }

            return result
        },
    })
}

export type { UpdateDraftContractRatesArgsType }

export { updateDraftContractRates, updateDraftContractRatesInsideTransaction }
