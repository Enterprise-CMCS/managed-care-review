import { z } from 'zod'
import { updateInfoSchema } from './updateInfoType'
import {
    contractFormDataSchema,
    eqroContractFormDataSchema,
    ebContractFormDataSchema,
    ilosContractFormDataSchema,
    rateFormDataSchema,
    strippedRateFormDataSchema,
    strippedContractFormDataSchema,
} from './formDataTypes'
import { contractSubmissionTypeSchema } from './contractSubmissionType'

const contractRevisionSchema = z.object({
    id: z.uuid(),
    contract: z.object({
        id: z.uuid(),
        stateCode: z.string(),
        stateNumber: z.number().min(1),
        contractSubmissionType: contractSubmissionTypeSchema,
    }),
    submitInfo: updateInfoSchema.optional(),
    unlockInfo: updateInfoSchema.optional(),
    undoUnlockInfo: updateInfoSchema.optional(),
    createdAt: z.date(),
    updatedAt: z.date(),
    formData: contractFormDataSchema,
})

const eqroContractRevisionSchema = z.object({
    id: z.uuid(),
    contract: z.object({
        id: z.uuid(),
        stateCode: z.string(),
        stateNumber: z.number().min(1),
        contractSubmissionType: z.literal('EQRO'),
    }),
    submitInfo: updateInfoSchema.optional(),
    unlockInfo: updateInfoSchema.optional(),
    undoUnlockInfo: updateInfoSchema.optional(),
    createdAt: z.date(),
    updatedAt: z.date(),
    formData: eqroContractFormDataSchema,
})

const ebContractRevisionSchema = z.object({
    id: z.uuid(),
    contract: z.object({
        id: z.uuid(),
        stateCode: z.string(),
        stateNumber: z.number().min(1),
        contractSubmissionType: z.literal('ENROLLMENT_BROKER'),
    }),
    submitInfo: updateInfoSchema.optional(),
    unlockInfo: updateInfoSchema.optional(),
    undoUnlockInfo: updateInfoSchema.optional(),
    createdAt: z.date(),
    updatedAt: z.date(),
    formData: ebContractFormDataSchema,
})

const ilosContractRevisionSchema = z.object({
    id: z.uuid(),
    contract: z.object({
        id: z.uuid(),
        stateCode: z.string(),
        stateNumber: z.number().min(1),
        contractSubmissionType: z.literal('ILOS'),
    }),
    submitInfo: updateInfoSchema.optional(),
    unlockInfo: updateInfoSchema.optional(),
    undoUnlockInfo: updateInfoSchema.optional(),
    createdAt: z.date(),
    updatedAt: z.date(),
    formData: ilosContractFormDataSchema,
})

const rateRevisionSchema = z.object({
    id: z.uuid(),
    rateID: z.uuid(),
    submitInfo: updateInfoSchema.optional(),
    unlockInfo: updateInfoSchema.optional(),
    undoUnlockInfo: updateInfoSchema.optional(),
    createdAt: z.date(),
    updatedAt: z.date(),
    formData: rateFormDataSchema,
})

const strippedRateRevisionSchema = z.object({
    id: z.uuid(),
    rateID: z.uuid(),
    submitInfo: updateInfoSchema.optional(),
    unlockInfo: updateInfoSchema.optional(),
    createdAt: z.date(),
    updatedAt: z.date(),
    formData: strippedRateFormDataSchema,
})

const strippedContractRevisionSchema = z.object({
    id: z.uuid(),
    contract: z.object({
        id: z.uuid(),
        stateCode: z.string(),
        stateNumber: z.number().min(1),
        contractSubmissionType: contractSubmissionTypeSchema,
    }),
    submitInfo: updateInfoSchema.optional(),
    unlockInfo: updateInfoSchema.optional(),
    createdAt: z.date(),
    updatedAt: z.date(),
    formData: strippedContractFormDataSchema,
})

type ContractRevisionType = z.infer<typeof contractRevisionSchema>
type ILOSContractRevisionType = z.infer<typeof ilosContractRevisionSchema>
type RateRevisionType = z.infer<typeof rateRevisionSchema>
type StrippedRateRevisionType = z.infer<typeof strippedRateRevisionSchema>
type StrippedContractRevisionType = z.infer<
    typeof strippedContractRevisionSchema
>

export {
    contractRevisionSchema,
    rateRevisionSchema,
    strippedRateRevisionSchema,
    strippedContractRevisionSchema,
    eqroContractRevisionSchema,
    ebContractRevisionSchema,
    ilosContractRevisionSchema,
}

export type {
    ContractRevisionType,
    ILOSContractRevisionType,
    RateRevisionType,
    StrippedRateRevisionType,
    StrippedContractRevisionType,
}
