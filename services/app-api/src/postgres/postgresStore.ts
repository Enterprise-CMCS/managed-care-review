import type {
    Division,
    RateRevisionTable,
    ContractRevisionTable,
    DocumentZipPackage,
    DocumentZipType,
} from '../generated/client'
import type { StateCodeType } from '@mc-review/submissions'
import type {
    ProgramType,
    UserType,
    StateUserType,
    AdminUserType,
    ContractQuestionType,
    CreateContractQuestionInput,
    AdminCreateContractQuestionInput,
    AdminCreateContractQuestionResponseInput,
    InsertQuestionResponseArgs,
    StateType,
    RateType,
    ContractType,
    UnlockedContractType,
    CMSUsersUnionType,
    RateQuestionType,
    CreateRateQuestionInputType,
    AuditDocument,
    EmailSettingsType,
    QuestionResponseHistory,
    RevisionDiff,
    SubmissionHistory,
    StateProgramType,
} from '../domain-models'
import { findAllStatePrograms, findPrograms, findStatePrograms } from './'
import type {
    InsertUserArgsType,
    UpdateUserInfoArgsType,
    FindStateUserArgsType,
} from './user'
import {
    findUser,
    findStateUser,
    insertUser,
    updateCmsUserDeactivationStatus,
    updateCmsUserProperties,
    updateUserInfo,
    findAllUsers,
    insertManyUsers,
} from './user'
import {
    findAllQuestionsByContract,
    findContractQuestion,
    findContractQuestionResponseHistory,
    findRateQuestionResponseHistory,
    insertContractQuestion,
    insertAdminContractQuestion,
    insertAdminContractQuestionResponse,
    insertContractQuestionResponse,
    insertRateQuestion,
    findAllQuestionsByRate,
    insertRateQuestionResponse,
    softDeleteContractQuestion,
    softDeleteContractQuestionResponse,
} from './questionResponse'
import { findAllSupportedStates } from './state'
import {
    insertDraftContract,
    findContractWithHistory,
    updateDraftContractWithRates,
    updateMCCRSID,
    findAllContractsWithHistoryByState,
    findAllContractsWithHistoryBySubmitInfo,
    findAllRatesWithHistoryBySubmitInfo,
    submitContract,
    submitRate,
    unlockContract,
    updateDraftContract,
    findContractRevision,
    findRateRevision,
    findSubmissionHistoryByContractID,
    approveContract,
    undoApproveContract,
    overrideContractData,
    undoUnlockContract,
} from './contractAndRates'
import type {
    SubmitContractArgsType,
    SubmitRateArgsType,
    InsertContractArgsType,
    UpdateContractArgsType,
    ContractOrErrorArrayType,
    RateOrErrorArrayType,
    UpdateMCCRSIDFormArgsType,
    FindAllRatesWithHistoryBySubmitType,
    ApproveContractArgsType,
    UndoApproveContractArgsType,
    OverrideContractDataArgsType,
    UndoUnlockContractArgsType,
} from './contractAndRates'
import {
    findRevisionDiffByContractID,
    type FindRevisionDiffArgs,
} from './revisionDiff'
import type { UnlockContractArgsType } from './contractAndRates/unlockContract'
import { unlockRate } from './contractAndRates/unlockRate'
import type { UnlockRateArgsType } from './contractAndRates/unlockRate'
import { findRateWithHistory } from './contractAndRates/findRateWithHistory'
import { updateDraftContractRates } from './contractAndRates/updateDraftContractRates'
import type { UpdateDraftContractRatesArgsType } from './contractAndRates/updateDraftContractRates'
import { updateStateAssignedUsers } from './state/updateStateAssignedUsers'
import { findStateAssignedUsers } from './state/findStateAssignedUsers'

import {
    type CreateDocumentZipPackageArgsType,
    findAllDocuments,
    findDocumentById,
} from './documents'
import type { DocumentWithOwner } from './documents/findDocumentById'
import type { WithdrawRateArgsType } from './contractAndRates/withdrawRate'
import { withdrawRate } from './contractAndRates/withdrawRate'
import { findEmailSettings } from './settings/findEmailSettings'
import { updateEmailSettings } from './settings/updateEmailSettings'
import type { ExtendedPrismaClient } from './prismaClient'
import {
    undoWithdrawRate,
    type UndoWithdrawRateArgsType,
} from './contractAndRates/undoWithdrawRate'
import {
    overrideRateData,
    type OverrideRateDataArgsType,
} from './contractAndRates/overrideRateData'
import type {
    FindAllRatesStrippedType,
    StrippedRateOrErrorArrayType,
} from './contractAndRates/findAllRatesStripped'
import { findAllRatesStripped } from './contractAndRates/findAllRatesStripped'
import type {
    FindAllContractsStrippedType,
    StrippedContractOrErrorArrayType,
} from './contractAndRates/findAllContractsStripped'
import { findAllContractsStripped } from './contractAndRates/findAllContractsStripped'
import type {
    WithdrawContractArgsType,
    WithdrawContractReturnType,
} from './contractAndRates/withdrawContract'
import { withdrawContract } from './contractAndRates/withdrawContract'
import { findRateRelatedContracts } from './contractAndRates/findRateRelatedContracts'
import type { RelatedContractStripped } from '../gen/gqlServer'
import {
    undoWithdrawContract,
    type UndoWithdrawContractArgsType,
    type UndoWithdrawContractReturnType,
} from './contractAndRates/undoWithdrawContract'
import {
    createOAuthClient as _createOAuthClient,
    listOAuthClients as _listOAuthClients,
    getOAuthClientById as _getOAuthClientById,
    getOAuthClientByClientId as _getOAuthClientByClientId,
    deleteOAuthClient as _deleteOAuthClient,
    updateOAuthClient as _updateOAuthClient,
    getOAuthClientsByUserId as _getOAuthClientsByUserId,
} from './oauth/oauthClientStore'

import {
    createDocumentZipPackage,
    findDocumentZipPackagesByContractRevision,
    findDocumentZipPackagesByRateRevision,
    saveRegeneratedDocumentZipPackage,
} from './documents'
import { findEBContractors, findEBContractorByID } from './ebContractors'
import type { DocumentTypes } from '../domain-models/DocumentType'

type Store = {
    /** Settings functions **/
    findEmailSettings: () => Promise<EmailSettingsType | Error>
    updateEmailSettings: (
        emailSettings: EmailSettingsType
    ) => Promise<EmailSettingsType | Error>
    findPrograms: (
        stateCode: string,
        programIDs: Array<string>
    ) => ProgramType[] | Error
    findStatePrograms: (stateCode: string) => ProgramType[] | Error
    findAllStatePrograms: () => Promise<StateProgramType[] | Error>
    findAllSupportedStates: () => Promise<StateType[] | Error>
    findEBContractors: (
        includeDeprecated?: boolean
    ) => ReturnType<typeof findEBContractors>
    findEBContractorByID: (
        id: string
    ) => ReturnType<typeof findEBContractorByID>

    /** User functions **/
    insertUser: (user: InsertUserArgsType) => Promise<UserType | Error>
    insertManyUsers: (
        users: InsertUserArgsType[]
    ) => Promise<UserType[] | Error>
    findAllUsers: () => Promise<UserType[] | Error>
    findUser: (id: string) => Promise<UserType | undefined | Error>
    findStateUser: (
        args: FindStateUserArgsType
    ) => Promise<StateUserType | Error | undefined>
    findStateAssignedUsers: (
        stateCode: StateCodeType
    ) => Promise<UserType[] | Error>
    updateStateAssignedUsers: (
        idOfUserPerformingUpdate: string,
        stateCode: StateCodeType,
        assignedUserIDs: string[]
    ) => Promise<UserType[] | Error>
    updateUserInfo: (
        userID: string,
        args: UpdateUserInfoArgsType
    ) => Promise<UserType | Error>
    updateCmsUserDeactivationStatus: (
        userID: string,
        idOfUserPerformingUpdate: string,
        isDeactivated: boolean
    ) => Promise<CMSUsersUnionType | Error>
    updateCmsUserProperties: (
        userID: string,
        idOfUserPerformingUpdate: string,
        states?: StateCodeType[],
        divisionAssignment?: Division | null,
        description?: string | null
    ) => Promise<CMSUsersUnionType | Error>

    /** Contract functions **/
    insertDraftContract: (
        args: InsertContractArgsType
    ) => Promise<ContractType | Error>
    findContractWithHistory: (
        contractID: string
    ) => Promise<ContractType | Error>
    findSubmissionHistoryByContractID: (
        contractID: string
    ) => Promise<SubmissionHistory | Error>
    findRevisionDiffByContractID: (
        args: FindRevisionDiffArgs
    ) => Promise<RevisionDiff | Error>
    findAllContractsWithHistoryByState: (
        stateCode: string
    ) => Promise<ContractOrErrorArrayType | Error>
    findAllContractsWithHistoryBySubmitInfo: (
        useZod?: boolean,
        skipFindingLatest?: boolean,
        filterLastActionDateAfter?: Date
    ) => Promise<ContractOrErrorArrayType | Error>
    findAllContractsStripped: (
        args?: FindAllContractsStrippedType
    ) => Promise<StrippedContractOrErrorArrayType | Error>
    findContractRevision: (
        contractRevID: string
    ) => Promise<ContractRevisionTable | Error>
    updateContract: (
        args: UpdateMCCRSIDFormArgsType
    ) => Promise<ContractType | Error>
    updateDraftContract: (
        args: UpdateContractArgsType
    ) => Promise<ContractType | Error>
    updateDraftContractWithRates: (
        args: UpdateContractArgsType
    ) => Promise<ContractType | Error>
    updateDraftContractRates: (
        args: UpdateDraftContractRatesArgsType
    ) => Promise<ContractType | Error>
    submitContract: (
        args: SubmitContractArgsType
    ) => Promise<ContractType | Error>
    unlockContract: (
        args: UnlockContractArgsType,
        linkRatesFF?: boolean
    ) => Promise<UnlockedContractType | Error>
    approveContract: (
        args: ApproveContractArgsType
    ) => Promise<ContractType | Error>
    undoApproveContract: (
        args: UndoApproveContractArgsType
    ) => Promise<ContractType | Error>
    undoUnlockContract: (
        args: UndoUnlockContractArgsType
    ) => Promise<ContractType | Error>
    withdrawContract: (
        args: WithdrawContractArgsType
    ) => Promise<WithdrawContractReturnType | Error>
    undoWithdrawContract: (
        args: UndoWithdrawContractArgsType
    ) => Promise<UndoWithdrawContractReturnType | Error>
    overrideContractData: (
        args: OverrideContractDataArgsType
    ) => Promise<ContractType | Error>

    /** Rate functions **/
    findRateWithHistory: (rateID: string) => Promise<RateType | Error>
    findRateRevision: (
        rateRevisionID: string
    ) => Promise<RateRevisionTable | Error>
    findRateRelatedContracts: (
        rateID: string
    ) => Promise<RelatedContractStripped[] | Error>
    findAllRatesWithHistoryBySubmitInfo: (
        args?: FindAllRatesWithHistoryBySubmitType
    ) => Promise<RateOrErrorArrayType | Error>
    findAllRatesStripped: (
        args?: FindAllRatesStrippedType
    ) => Promise<StrippedRateOrErrorArrayType | Error>
    submitRate: (args: SubmitRateArgsType) => Promise<RateType | Error>
    unlockRate: (args: UnlockRateArgsType) => Promise<RateType | Error>
    withdrawRate: (args: WithdrawRateArgsType) => Promise<RateType | Error>
    undoWithdrawRate: (
        args: UndoWithdrawRateArgsType
    ) => Promise<RateType | Error>
    overrideRateData: (
        args: OverrideRateDataArgsType
    ) => Promise<RateType | Error>

    /** Q&A functions **/
    insertContractQuestion: (
        questionInput: CreateContractQuestionInput,
        user: CMSUsersUnionType
    ) => Promise<ContractQuestionType | Error>
    insertAdminContractQuestion: (
        questionInput: AdminCreateContractQuestionInput
    ) => Promise<ContractQuestionType | Error>
    insertAdminContractQuestionResponse: (
        questionInput: AdminCreateContractQuestionResponseInput
    ) => Promise<ContractQuestionType | Error>
    insertContractQuestionResponse: (
        questionInput: InsertQuestionResponseArgs,
        user: StateUserType
    ) => Promise<ContractQuestionType | Error>
    softDeleteContractQuestion: (
        questionID: string,
        user: AdminUserType,
        reason: string
    ) => Promise<ContractQuestionType | Error>
    softDeleteContractQuestionResponse: (
        responseID: string,
        user: AdminUserType,
        reason: string
    ) => Promise<ContractQuestionType | Error>
    findAllQuestionsByContract: (
        pkgID: string
    ) => Promise<ContractQuestionType[] | Error>
    findContractQuestion: (
        questionID: string
    ) => Promise<ContractQuestionType | Error>
    findContractQuestionResponseHistory: (
        contractID: string
    ) => Promise<QuestionResponseHistory[] | Error>
    insertRateQuestion: (
        questionInput: CreateRateQuestionInputType,
        user: CMSUsersUnionType
    ) => Promise<RateQuestionType | Error>
    insertRateQuestionResponse: (
        questionInput: InsertQuestionResponseArgs,
        user: StateUserType
    ) => Promise<RateQuestionType | Error>
    findAllQuestionsByRate: (
        rateID: string
    ) => Promise<RateQuestionType[] | Error>
    findRateQuestionResponseHistory: (
        rateID: string
    ) => Promise<QuestionResponseHistory[] | Error>

    /** Documents **/
    findAllDocuments: () => Promise<AuditDocument[] | Error>
    findDocumentById: (
        docID: string,
        docType?: DocumentTypes
    ) => Promise<DocumentWithOwner | Error>
    createDocumentZipPackage: (
        args: CreateDocumentZipPackageArgsType
    ) => Promise<DocumentZipPackage | Error>
    saveRegeneratedDocumentZipPackage: (
        args: CreateDocumentZipPackageArgsType
    ) => Promise<void | Error>
    findDocumentZipPackagesByContractRevision: (
        contractRevisionID: string,
        documentType?: DocumentZipType
    ) => Promise<DocumentZipPackage[] | Error>
    findDocumentZipPackagesByRateRevision: (
        rateRevisionID: string,
        documentType?: DocumentZipType
    ) => Promise<DocumentZipPackage[] | Error>

    /** OAuth **/
    createOAuthClient: (
        data: Parameters<typeof _createOAuthClient>[1]
    ) => ReturnType<typeof _createOAuthClient>
    listOAuthClients: () => ReturnType<typeof _listOAuthClients>
    getOAuthClientById: (id: string) => ReturnType<typeof _getOAuthClientById>
    getOAuthClientByClientId: (
        clientId: string
    ) => ReturnType<typeof _getOAuthClientByClientId>
    deleteOAuthClient: (
        clientId: string
    ) => ReturnType<typeof _deleteOAuthClient>
    updateOAuthClient: (
        clientId: string,
        data: Parameters<typeof _updateOAuthClient>[2]
    ) => ReturnType<typeof _updateOAuthClient>
    getOAuthClientsByUserId: (
        userID: string
    ) => ReturnType<typeof _getOAuthClientsByUserId>
}

function NewPostgresStore(client: ExtendedPrismaClient): Store {
    return {
        /** Settings functions **/
        findEmailSettings: () => findEmailSettings(client),
        updateEmailSettings: (emailSettings) =>
            updateEmailSettings(client, emailSettings),
        findPrograms: findPrograms,
        findStatePrograms: findStatePrograms,
        findAllStatePrograms: findAllStatePrograms,
        findAllSupportedStates: () => findAllSupportedStates(client),
        findEBContractors: (includeDeprecated) =>
            findEBContractors(client, includeDeprecated),
        findEBContractorByID: (id) => findEBContractorByID(client, id),

        /** User functions **/
        insertUser: (args) => insertUser(client, args),
        insertManyUsers: (args) => insertManyUsers(client, args),
        findAllUsers: () => findAllUsers(client),
        findUser: (id) => findUser(client, id),
        findStateUser: (args) => findStateUser(client, args),
        updateUserInfo: (userID, args) => updateUserInfo(client, userID, args),
        findStateAssignedUsers: (stateCode) =>
            findStateAssignedUsers(client, stateCode),
        updateStateAssignedUsers: (
            idOfUserPerformingUpdate,
            stateCode,
            assignedUserIDs
        ) =>
            updateStateAssignedUsers(
                client,
                idOfUserPerformingUpdate,
                stateCode,
                assignedUserIDs
            ),
        updateCmsUserDeactivationStatus: (
            userID,
            idOfUserPerformingUpdate,
            isDeactivated
        ) =>
            updateCmsUserDeactivationStatus(
                client,
                userID,
                idOfUserPerformingUpdate,
                isDeactivated
            ),
        updateCmsUserProperties: (
            userID,
            stateCodes,
            idOfUserPerformingUpdate,
            divisionAssignment,
            description
        ) =>
            updateCmsUserProperties(
                client,
                userID,
                stateCodes,
                idOfUserPerformingUpdate,
                divisionAssignment,
                description
            ),

        /** Contract functions **/
        insertDraftContract: (args) => insertDraftContract(client, args),
        findContractWithHistory: (args) =>
            findContractWithHistory(client, args),
        findSubmissionHistoryByContractID: (args) =>
            findSubmissionHistoryByContractID(client, args),
        findRevisionDiffByContractID: (args) =>
            findRevisionDiffByContractID(client, args),
        findAllContractsWithHistoryByState: (args) =>
            findAllContractsWithHistoryByState(client, args),
        findAllContractsWithHistoryBySubmitInfo: (
            useZod,
            skipFindingLatest,
            filterLastActionDateAfter
        ) =>
            findAllContractsWithHistoryBySubmitInfo(
                client,
                useZod,
                skipFindingLatest,
                filterLastActionDateAfter
            ),
        findAllContractsStripped: (args) =>
            findAllContractsStripped(client, args),
        findContractRevision: (args) => findContractRevision(client, args),
        updateContract: (args) => updateMCCRSID(client, args),
        updateDraftContract: (args) => updateDraftContract(client, args),
        updateDraftContractWithRates: (args) =>
            updateDraftContractWithRates(client, args),
        updateDraftContractRates: (args) =>
            updateDraftContractRates(client, args),
        submitContract: (args) => submitContract(client, args),
        unlockContract: (args) => unlockContract(client, args),
        approveContract: (args) => approveContract(client, args),
        undoApproveContract: (args) => undoApproveContract(client, args),
        undoUnlockContract: (args) => undoUnlockContract(client, args),
        withdrawContract: (args) => withdrawContract(client, args),
        undoWithdrawContract: (args) => undoWithdrawContract(client, args),
        overrideContractData: (args) => overrideContractData(client, args),

        /** Rate functions **/
        findRateWithHistory: (args) => findRateWithHistory(client, args),
        findRateRevision: (args) => findRateRevision(client, args),
        findRateRelatedContracts: (args) =>
            findRateRelatedContracts(client, args),
        findAllRatesWithHistoryBySubmitInfo: (args) =>
            findAllRatesWithHistoryBySubmitInfo(client, args),
        findAllRatesStripped: (args) => findAllRatesStripped(client, args),
        submitRate: (args) => submitRate(client, args),
        unlockRate: (args) => unlockRate(client, args),
        withdrawRate: (args) => withdrawRate(client, args),
        undoWithdrawRate: (args) => undoWithdrawRate(client, args),
        overrideRateData: (args) => overrideRateData(client, args),

        /** Q&A functions **/
        insertContractQuestion: (questionInput, user) =>
            insertContractQuestion(client, questionInput, user),
        insertAdminContractQuestion: (questionInput) =>
            insertAdminContractQuestion(client, questionInput),
        insertAdminContractQuestionResponse: (questionInput) =>
            insertAdminContractQuestionResponse(client, questionInput),
        insertContractQuestionResponse: (questionInput, user) =>
            insertContractQuestionResponse(client, questionInput, user),
        softDeleteContractQuestion: (questionID, user, reason) =>
            softDeleteContractQuestion(client, { questionID, user, reason }),
        softDeleteContractQuestionResponse: (responseID, user, reason) =>
            softDeleteContractQuestionResponse(client, {
                responseID,
                user,
                reason,
            }),
        findAllQuestionsByContract: (pkgID) =>
            findAllQuestionsByContract(client, pkgID),
        findContractQuestion: (questionID) =>
            findContractQuestion(client, questionID),
        findContractQuestionResponseHistory: (contractID) =>
            findContractQuestionResponseHistory(client, contractID),
        insertRateQuestion: (questionInput, user) =>
            insertRateQuestion(client, questionInput, user),
        insertRateQuestionResponse: (questionInput, user) =>
            insertRateQuestionResponse(client, questionInput, user),
        findAllQuestionsByRate: (rateID) =>
            findAllQuestionsByRate(client, rateID),
        findRateQuestionResponseHistory: (rateID) =>
            findRateQuestionResponseHistory(client, rateID),

        /** Documents **/
        findAllDocuments: () => findAllDocuments(client),
        findDocumentById: (docID, docType) =>
            findDocumentById(client, docID, docType),
        createDocumentZipPackage: (args) =>
            createDocumentZipPackage(client, args),
        saveRegeneratedDocumentZipPackage: (args) =>
            saveRegeneratedDocumentZipPackage(client, args),
        findDocumentZipPackagesByContractRevision: (
            contractRevisionID,
            documentType
        ) =>
            findDocumentZipPackagesByContractRevision(
                client,
                contractRevisionID,
                documentType
            ),
        findDocumentZipPackagesByRateRevision: (rateRevisionID, documentType) =>
            findDocumentZipPackagesByRateRevision(
                client,
                rateRevisionID,
                documentType
            ),

        /** Oauth **/
        createOAuthClient: (data) => _createOAuthClient(client, data),
        listOAuthClients: () => _listOAuthClients(client),
        getOAuthClientById: (id) => _getOAuthClientById(client, id),
        getOAuthClientByClientId: (clientId) =>
            _getOAuthClientByClientId(client, clientId),
        deleteOAuthClient: (clientId) => _deleteOAuthClient(client, clientId),
        updateOAuthClient: (clientId, data) =>
            _updateOAuthClient(client, clientId, data),
        getOAuthClientsByUserId: (userID) =>
            _getOAuthClientsByUserId(client, userID),
    }
}

export type { Store }
export { NewPostgresStore }
