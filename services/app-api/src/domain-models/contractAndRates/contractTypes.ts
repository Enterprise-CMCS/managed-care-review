import { z } from 'zod'
import {
    contractRevisionSchema,
    rateRevisionSchema,
    eqroContractRevisionSchema,
    ebContractRevisionSchema,
    ilosContractRevisionSchema,
    strippedContractRevisionSchema,
} from './revisionTypes'
import { unlockedContractStatusSchema } from './statusType'
import { pruneDuplicateEmails } from '../../emailer/formatters'
import {
    contractWithoutDraftRatesSchema,
    rateWithoutDraftContractsSchema,
    eqroContractDraftSchema,
    ebContractDraftSchema,
    ilosContractDraftSchema,
} from './baseContractRateTypes'
import {
    submittableContractFormDataSchema,
    submittableEQROContractFormDataSchema,
    submittableEBContractFormDataSchema,
    submittableILOSContractFormDataSchema,
    submittableRateFormDataSchema,
} from './formDataTypes'
import {
    consolidatedContractStatusSchema,
    contractReviewStatusSchema,
    statusSchema,
} from './statusType'
import { contractReviewActionSchema } from './contractReviewActionType'
import { contractSubmissionTypeSchema } from './contractSubmissionType'

// A rate read through a contract's draftRates carries its order on that
// contract. A rate fetched on its own has no position, so it is not on
// rateWithoutDraftContractsSchema. Optional because mocks and undoWithdrawRate
// build draftRates without it.
const draftRateSchema = rateWithoutDraftContractsSchema.extend({
    ratePosition: z.number().optional(),
})

const contractSchema = contractWithoutDraftRatesSchema.extend({
    withdrawnRates: z.lazy(() =>
        z.array(rateWithoutDraftContractsSchema).optional()
    ),
    draftRates: z.lazy(() => z.array(draftRateSchema).optional()),
})

const eqroContractSchema = eqroContractDraftSchema.extend({
    withdrawnRates: z.lazy(() =>
        z.array(rateWithoutDraftContractsSchema).optional()
    ),
    draftRates: z.lazy(() => z.array(draftRateSchema).optional()),
})

// ILOS submissions link rates like a health plan, so they carry the same rate structure.
const ilosContractSchema = ilosContractDraftSchema.extend({
    withdrawnRates: z.lazy(() =>
        z.array(rateWithoutDraftContractsSchema).optional()
    ),
    draftRates: z.lazy(() => z.array(draftRateSchema).optional()),
})

const ebContractSchema = ebContractDraftSchema.extend({
    withdrawnRates: z.lazy(() =>
        z.array(rateWithoutDraftContractsSchema).optional()
    ),
    draftRates: z.lazy(() => z.array(draftRateSchema).optional()),
})

const unlockedContractSchema = contractSchema.extend({
    status: unlockedContractStatusSchema,
    // Since this is a contract in UNLOCKED status, there will be a draftRevision and draftRates
    draftRevision: z.lazy(() => contractRevisionSchema),
    draftRates: z.lazy(() => z.array(draftRateSchema)),
})

const draftContractSchema = contractSchema.extend({
    status: z.literal('DRAFT'),
    draftRevision: contractRevisionSchema,
    revisions: z.array(contractRevisionSchema).min(1),
})

// submittableContractSchema validates a draft contract as submittable
// this checks that all the formDatas are complete and that rates are
// attached if required.
const submittableContractSchema = contractSchema.extend({
    draftRevision: contractRevisionSchema.extend({
        formData: submittableContractFormDataSchema,
    }),
    draftRates: z.array(
        draftRateSchema.extend({
            draftRevision: rateRevisionSchema.extend({
                formData: submittableRateFormDataSchema,
            }),
        })
    ),
})

const submittableEQROContractSchema = eqroContractSchema.extend({
    draftRevision: eqroContractRevisionSchema.extend({
        formData: submittableEQROContractFormDataSchema,
    }),
})

const submittableEBContractSchema = ebContractSchema.extend({
    draftRevision: ebContractRevisionSchema.extend({
        formData: submittableEBContractFormDataSchema,
    }),
})

// submittableILOSContractSchema validates a draft ILOS submission as submittable.
// Linked rates are always existing submitted rates, so their draftRevision is not
// required to be complete here; parseILOSContract rejects rates parented to the submission.
const submittableILOSContractSchema = ilosContractSchema.extend({
    draftRevision: ilosContractRevisionSchema.extend({
        formData: submittableILOSContractFormDataSchema,
    }),
    draftRates: z.array(draftRateSchema),
})

const strippedContractSchema = z.object({
    id: z.uuid(),
    createdAt: z.date(),
    updatedAt: z.date(),
    // Last persisted contract action that should affect display freshness.
    lastActionDate: z.date().nullish(),
    initiallySubmittedAt: z.date().optional(),
    status: statusSchema,
    reviewStatus: contractReviewStatusSchema,
    consolidatedStatus: consolidatedContractStatusSchema,
    stateCode: z.string(),
    mccrsID: z.string().optional(),
    stateNumber: z.number().min(1),
    contractSubmissionType: contractSubmissionTypeSchema,
    // If this contract is in a DRAFT or UNLOCKED status, there will be a draftRevision
    draftRevision: strippedContractRevisionSchema.optional(),
    reviewStatusActions: z.array(contractReviewActionSchema).optional(),
    latestSubmittedRevision: strippedContractRevisionSchema,
})

type StrippedContractType = z.infer<typeof strippedContractSchema>

type ContractType = z.infer<typeof contractSchema>
type ILOSContractType = z.infer<typeof ilosContractSchema>
type UnlockedContractType = z.infer<typeof unlockedContractSchema>
type DraftContractType = z.infer<typeof draftContractSchema>

function contractSubmitters(contract: ContractType): string[] {
    const submitters: string[] = []
    contract.revisions.forEach(
        (revision) =>
            revision.submitInfo?.updatedBy &&
            submitters.push(revision.submitInfo?.updatedBy.email)
    )

    return pruneDuplicateEmails(submitters)
}

export {
    unlockedContractSchema,
    draftContractSchema,
    submittableContractSchema,
    contractSchema,
    strippedContractSchema,
    submittableEQROContractSchema,
    submittableEBContractSchema,
    ilosContractSchema,
    submittableILOSContractSchema,
    contractSubmitters,
}

export type {
    ContractType,
    ILOSContractType,
    StrippedContractType,
    DraftContractType,
    UnlockedContractType,
}
