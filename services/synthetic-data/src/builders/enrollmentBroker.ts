import {
    buildSyntheticContractCreateInput,
    buildSyntheticContractFormData,
} from './contractSmoke'
import type { UploadedDocument } from '../client/uploadClient'
import type {
    ContractDraftRevisionFormDataInput,
    ContractType,
    CreateContractInput,
} from '../gen/gqlClient'

export const enrollmentBrokerScenarioKeys = {
    base: 'enrollment-broker-base-v1',
    amendment: 'enrollment-broker-amendment-resubmit-v1',
} as const

export type EnrollmentBrokerVariant = keyof typeof enrollmentBrokerScenarioKeys

export function enrollmentBrokerMarker(
    variant: EnrollmentBrokerVariant,
    phase: 'initial' | 'resubmitted',
    seed: string
): string {
    return `[SYNTHETIC:${enrollmentBrokerScenarioKeys[variant]}:${phase}:${seed}]`
}

export function buildEnrollmentBrokerInputs(
    variant: EnrollmentBrokerVariant,
    seed: string,
    contractorId: string
) {
    const isBase = variant === 'base'
    const contractType: ContractType = isBase ? 'BASE' : 'AMENDMENT'

    return {
        createInput(marker: string, programId: string): CreateContractInput {
            // The submission type is set at creation; EB answers belong to the revision.
            return {
                ...buildSyntheticContractCreateInput(marker, programId),
                contractSubmissionType: 'ENROLLMENT_BROKER',
                contractType,
            }
        },
        formData(
            marker: string,
            programId: string,
            document: UploadedDocument
        ): ContractDraftRevisionFormDataInput {
            // Keep the common fields and document required by the generic submit
            // validator; it also handles EB until there is an EB-specific path.
            return {
                ...buildSyntheticContractFormData(marker, programId, document),
                contractType,
                ebContractorID: contractorId,
                ebNewContractor: isBase,
                // Not applicable for the new broker; explicitly 'no' for the
                // amendment, which doesn't depend on earlier fixtures in QA.
                ebBaseContractInMCReview: isBase ? null : false,
                ebPreviousAmendmentInMCReview: isBase ? null : false,
                ebAmendmentNumber: isBase ? null : '2',
                ebStateContractIdentifier: `SYNTHETIC-EB-${variant.toUpperCase()}-${seed}`,
            }
        },
    }
}
