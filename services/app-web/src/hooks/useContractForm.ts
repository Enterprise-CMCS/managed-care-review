import { useState } from 'react'
import {
    CreateContractInput,
    FetchContractDocument,
    CreateContractDocument,
    UpdateContractDraftRevisionDocument,
    Contract,
    Rate,
    GenericDocument,
    GenericDocumentInput,
    StateContactInput,
    StateContact,
    UnlockedContract,
    UpdateContractDraftRevisionInput,
    ContractPackageSubmission,
    type EbContractor,
} from '../gen/gqlClient'
import {
    wrapApolloResult,
    handleApolloError,
    toGQLError,
    parseErrorToError,
} from '@mc-review/helpers'
import { recordJSException } from '@mc-review/otel'
import { useMutation, useQuery } from '@apollo/client/react'
import type { InterimState } from '../pages/StateSubmission/SharedSubmissionComponents'

type UseContractForm = {
    draftSubmission?: UnlockedContract
    showPageErrorMessage: string | boolean
    previousDocuments?: string[]
    updateDraft: (
        input: UpdateContractDraftRevisionInput
    ) => Promise<Contract | Error>
    createDraft: (input: CreateContractInput) => Promise<Contract | Error>
    interimState?: InterimState
}

const documentsInput = (
    documents: GenericDocument[]
): GenericDocumentInput[] => {
    return documents.map((doc) => {
        return {
            downloadURL: doc.downloadURL,
            name: doc.name,
            s3URL: doc.s3URL,
            sha256: doc.sha256,
        }
    })
}

const stateContactsInput = (contacts: StateContact[]): StateContactInput[] => {
    return contacts.map((contact) => {
        return {
            email: contact.email?.trim(),
            givenName: contact.givenName?.trim(),
            familyName: contact.familyName?.trim(),
            suffix: contact.suffix?.trim(),
            name: contact.name?.trim(),
            titleRole: contact.titleRole?.trim(),
        }
    })
}

const useContractForm = (contractID?: string): UseContractForm => {
    // Set up defaults for the return value for hook
    let interimState: UseContractForm['interimState'] = undefined // enum to determine what Interim UI should override form page
    let draftSubmission: UseContractForm['draftSubmission'] = undefined // form data from current package revision, used to load form
    const previousDocuments: UseContractForm['previousDocuments'] = [] // used for document upload tables
    const [showPageErrorMessage, setShowPageErrorMessage] = useState<
        boolean | string
    >(false) // string is a custom error message, defaults to generic of true

    const [createFormData, { client }] = useMutation(CreateContractDocument)

    const createDraft: UseContractForm['createDraft'] = async (
        input: CreateContractInput
    ): Promise<Contract | Error> => {
        setShowPageErrorMessage(false)
        const {
            populationCovered,
            programIDs,
            riskBasedContract,
            submissionType,
            submissionDescription,
            contractType,
            contractSubmissionType,
            managedCareEntities,
            ilosRateDateStart,
            ilosRateDateEnd,
            ilosDocuments,
        } = input
        try {
            const createResult = await createFormData({
                variables: {
                    input: {
                        populationCovered,
                        programIDs,
                        riskBasedContract,
                        submissionType,
                        submissionDescription,
                        contractType,
                        contractSubmissionType,
                        managedCareEntities,
                        // ILOS only; the API requires these on create for ILOS
                        ilosRateDateStart,
                        ilosRateDateEnd,
                        ilosDocuments,
                    },
                },
            })
            const createdSubmission: Contract | undefined =
                createResult?.data?.createContract.contract

            if (!createdSubmission) {
                setShowPageErrorMessage(true)
                recordJSException(
                    `StateSubmissionForm: GraphQL error reported. Error message: Failed to create form data ${createResult}`
                )
                return new Error('Failed to create form data')
            }

            // Evict the stripped contracts cache so the dashboard
            // refetches with the new contract included.
            client.cache.evict({ fieldName: 'indexContractsStripped' })
            client.cache.gc()

            return createdSubmission
        } catch (serverError) {
            const parsedError = parseErrorToError(serverError)
            setShowPageErrorMessage(true)
            recordJSException(
                `StateSubmissionForm: GraphQL error reported. Error message: ${parsedError.message}`
            )
            return parsedError
        }
    }
    const [updateFormData] = useMutation(UpdateContractDraftRevisionDocument)

    const updateDraft: UseContractForm['updateDraft'] = async (
        input: UpdateContractDraftRevisionInput
    ): Promise<Contract | Error> => {
        setShowPageErrorMessage(false)
        // Form pages spread fetched ContractFormData into this input. ilosExternalRates is
        // output-only, external rates are managed through updateDraftContractRates, so drop
        // it before sending the mutation.
        if ('ilosExternalRates' in input.formData) {
            delete input.formData.ilosExternalRates
        }
        if (
            input.formData.contractDocuments &&
            input.formData.contractDocuments.length > 0
        ) {
            input.formData.contractDocuments = documentsInput(
                input.formData.contractDocuments
            )
        }
        if (
            input.formData.supportingDocuments &&
            input.formData.supportingDocuments.length > 0
        ) {
            input.formData.supportingDocuments = documentsInput(
                input.formData.supportingDocuments
            )
        }
        if (
            input.formData.ilosDocuments &&
            input.formData.ilosDocuments.length > 0
        ) {
            input.formData.ilosDocuments = documentsInput(
                input.formData.ilosDocuments
            )
        }
        if (
            input.formData.stateContacts &&
            input.formData.stateContacts.length > 0
        ) {
            input.formData.stateContacts = stateContactsInput(
                input.formData.stateContacts
            )
        }

        // Related contractor details are returned for display, but are not editable.
        const formData = { ...input.formData } as typeof input.formData & {
            ebContractor?: EbContractor | null
            __typename?: string
        }
        // Preserve the selection when saving form data returned by a query.
        if (
            formData.ebContractorID === undefined &&
            formData.ebContractor !== undefined
        ) {
            formData.ebContractorID = formData.ebContractor?.id ?? null
        }
        delete formData.ebContractor
        delete formData.__typename
        try {
            const updateResult = await updateFormData({
                variables: {
                    input: {
                        contractID: contractID ?? 'new-draft',
                        lastSeenUpdatedAt: input.lastSeenUpdatedAt,
                        formData,
                    },
                },
            })
            const updatedSubmission =
                updateResult?.data?.updateContractDraftRevision.contract
            if (!updatedSubmission) {
                setShowPageErrorMessage(true)
                recordJSException(
                    `StateSubmissionForm: GraphQL error reported. Error message: Failed to update form data ${updateResult}`
                )
                return new Error('Failed to update form data')
            }
            return updatedSubmission
        } catch (serverError) {
            const parsedError = parseErrorToError(serverError)
            setShowPageErrorMessage(true)
            recordJSException(
                `StateSubmissionForm: GraphQL error reported. Error message: ${parsedError.message}`
            )
            return parsedError
        }
    }
    const results = wrapApolloResult(
        useQuery(FetchContractDocument, {
            variables: {
                input: {
                    contractID: contractID ?? 'new-draft',
                },
            },
            skip: !contractID,
        })
    )

    const result = results.result

    if (result.status === 'LOADING') {
        interimState = 'LOADING'
        return { interimState, createDraft, updateDraft, showPageErrorMessage }
    }

    // apolloQueryWrapper returns an error if query has been skipped
    // because it's intended for query to be skipped when no contract id is passed
    // do not trip skipped as an error
    if (result.status === 'ERROR' && result.error.name !== 'SKIPPED') {
        const err = result.error
        handleApolloError(err, true)
        if (toGQLError(err)?.extensions.code === 'NOT_FOUND') {
            interimState = 'NOT_FOUND'
            return {
                interimState,
                createDraft,
                updateDraft,
                showPageErrorMessage,
            }
        }
        if (err.name !== 'SKIPPED') {
            recordJSException(err)
            interimState = 'GENERIC_ERROR'
            return {
                interimState,
                createDraft,
                updateDraft,
                showPageErrorMessage,
            }
        }

        return { interimState, createDraft, updateDraft, showPageErrorMessage }
    }

    if (result.status === 'SUCCESS') {
        const contract = result?.data?.fetchContract.contract

        if (
            !contract ||
            !contract.draftRevision ||
            !contract.draftRevision.formData ||
            contract?.status === 'RESUBMITTED' ||
            contract?.status === 'SUBMITTED'
        ) {
            return {
                interimState,
                createDraft,
                updateDraft,
                showPageErrorMessage,
            }
        }
        const rates: Rate[] = []
        const packageSubmissions: ContractPackageSubmission[] = []
        const unlockedContract: UnlockedContract = {
            ...contract,
            id: contract!.id,
            createdAt: contract.createdAt,
            updatedAt: contract.updatedAt,
            stateCode: contract.stateCode,
            stateNumber: contract.stateNumber,
            status: contract.status,
            draftRevision: {
                ...contract.draftRevision,
                id: contract.id,
                contractName: contract.draftRevision.contractName,
                createdAt: contract.draftRevision.createdAt,
                updatedAt: contract.draftRevision.updatedAt,
                __typename: 'ContractRevision',
                formData: {
                    ...contract.draftRevision.formData,
                    __typename: 'ContractFormData',
                },
            },
            draftRates: contract.draftRates || rates,
            packageSubmissions:
                contract.packageSubmissions || packageSubmissions,
            __typename: 'UnlockedContract',
        }
        // set up data to return
        draftSubmission = unlockedContract
        return {
            draftSubmission,
            previousDocuments,
            updateDraft,
            createDraft,
            interimState,
            showPageErrorMessage,
        }
    }
    return {
        draftSubmission,
        previousDocuments,
        updateDraft,
        createDraft,
        interimState,
        showPageErrorMessage,
    }
}

export { useContractForm }
export type { UseContractForm }
