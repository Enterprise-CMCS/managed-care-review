import type {
    ActuaryContact,
    Contract,
    ContractFieldsFragmentFragment,
    ContractFormData,
    ContractFormDataStripped,
    ContractPackageSubmission,
    ContractRevision,
    ContractRevisionFragmentFragment,
    ContractRevisionStripped,
    ContractStripped,
    DocumentZipPackage,
    FetchContractQuery,
    FetchRateQuery,
    FetchRateWithQuestionsQuery,
    GenericDocument,
    GenericDocumentFragmentFragment,
    GenericDocumentOverrideType,
    Rate,
    RateFieldsFragmentFragment,
    RateFormData,
    RateFormDataStripped,
    RateOverrideType,
    RateOverridesFragmentFragment,
    RatePackageSubmission,
    RatePackageSubmissionsFragmentFragment,
    RateRevision,
    RateRevisionFragmentFragment,
    RateRevisionStripped,
    RateStripped,
    PackageSubmissionsFragmentFragment,
    StateContact,
    StrippedContractRevisionFragmentFragment,
    StrippedRateRevisionFragmentFragment,
    SubmittableRevision,
    SubmittableRevisionsFieldsFragmentFragment,
    UnlockedContract,
    UnlockContractMutation,
    FetchContractWithQuestionsQuery,
    IndexContractsStrippedQuery,
    IndexRatesStrippedWithRelatedContractsQuery,
} from '../gen/gqlClient'
import {
    contractQuestionsResponse,
    rateQuestionsResponse,
} from './questionResponseFixtures'
import { stateResponse } from './stateMock'

// Factories accept schema objects as overrides. Complete nullable selections at
// the response boundary without dropping fixture values or cache metadata.
function contractFieldsResponse<T extends Contract | UnlockedContract>(
    contract: T
) {
    return {
        ...contract,
        initiallySubmittedAt: contract.initiallySubmittedAt ?? null,
        dateContractDocsExecuted: contract.dateContractDocsExecuted ?? null,
        mccrsID: contract.mccrsID ?? null,
        reviewStatusActions:
            contract.reviewStatusActions?.map((action) => ({
                ...action,
                updatedBy: action.updatedBy ?? null,
                updatedReason: action.updatedReason ?? null,
                dateApprovalReleasedToState:
                    action.dateApprovalReleasedToState ?? null,
            })) ?? null,
        state: stateResponse(contract.state),
    } satisfies Omit<ContractFieldsFragmentFragment, 'status' | '__typename'>
}

function rateFieldsResponse(rate: Rate) {
    return {
        ...rate,
        ...({ __typename: 'Rate' } satisfies Pick<Rate, '__typename'>),
        initiallySubmittedAt: rate.initiallySubmittedAt ?? null,
        reviewStatusActions:
            rate.reviewStatusActions?.map((action) => ({
                ...action,
                updatedBy: action.updatedBy ?? null,
                updatedReason: action.updatedReason ?? null,
            })) ?? null,
        state: stateResponse(rate.state),
    } satisfies RateFieldsFragmentFragment
}

function documentResponse(doc: GenericDocument) {
    return {
        ...doc,
        ...({ __typename: 'GenericDocument' } satisfies Pick<
            GenericDocument,
            '__typename'
        >),
        id: doc.id ?? null,
        dateAdded: doc.dateAdded ?? null,
        downloadURL: doc.downloadURL ?? null,
        s3BucketName: doc.s3BucketName ?? null,
        s3Key: doc.s3Key ?? null,
    } satisfies GenericDocumentFragmentFragment
}

function zipPackageResponse(pkg: DocumentZipPackage) {
    return {
        ...pkg,
        downloadUrl: pkg.downloadUrl ?? null,
        s3BucketName: pkg.s3BucketName ?? null,
        s3Key: pkg.s3Key ?? null,
    }
}

function contactResponse<T extends StateContact | ActuaryContact>(contact: T) {
    return {
        ...contact,
        name: contact.name ?? null,
        givenName: contact.givenName ?? null,
        familyName: contact.familyName ?? null,
        suffix: contact.suffix ?? null,
        titleRole: contact.titleRole ?? null,
        email: contact.email ?? null,
    }
}

function actuaryContactResponse(contact: ActuaryContact) {
    return {
        ...contactResponse(contact),
        id: contact.id ?? null,
        actuarialFirm: contact.actuarialFirm ?? null,
        actuarialFirmOther: contact.actuarialFirmOther ?? null,
    }
}

function strippedContractFormResponse<
    T extends ContractFormData | ContractFormDataStripped,
>(form: T) {
    return {
        ...form,
        populationCovered: form.populationCovered ?? null,
        contractType: form.contractType ?? null,
        contractDateStart: form.contractDateStart ?? null,
        contractDateEnd: form.contractDateEnd ?? null,
    }
}

function contractFormResponse(form: ContractFormData) {
    return {
        ...strippedContractFormResponse(form),
        contractDocuments: form.contractDocuments.map(documentResponse),
        supportingDocuments: form.supportingDocuments.map(documentResponse),
        stateContacts: form.stateContacts.map(contactResponse),
        contractExecutionStatus: form.contractExecutionStatus ?? null,
        dsnpContract: form.dsnpContract ?? null,
        riskBasedContract: form.riskBasedContract ?? null,
        inLieuServicesAndSettings: form.inLieuServicesAndSettings ?? null,
        modifiedBenefitsProvided: form.modifiedBenefitsProvided ?? null,
        modifiedEnrollmentProcess: form.modifiedEnrollmentProcess ?? null,
        modifiedGeoAreaServed: form.modifiedGeoAreaServed ?? null,
        modifiedGrevienceAndAppeal: form.modifiedGrevienceAndAppeal ?? null,
        modifiedIncentiveArrangements:
            form.modifiedIncentiveArrangements ?? null,
        modifiedLengthOfContract: form.modifiedLengthOfContract ?? null,
        modifiedMedicaidBeneficiaries:
            form.modifiedMedicaidBeneficiaries ?? null,
        modifiedMedicalLossRatioStandards:
            form.modifiedMedicalLossRatioStandards ?? null,
        modifiedNetworkAdequacyStandards:
            form.modifiedNetworkAdequacyStandards ?? null,
        modifiedNonRiskPaymentArrangements:
            form.modifiedNonRiskPaymentArrangements ?? null,
        modifiedOtherFinancialPaymentIncentive:
            form.modifiedOtherFinancialPaymentIncentive ?? null,
        modifiedPassThroughPayments: form.modifiedPassThroughPayments ?? null,
        modifiedPaymentsForMentalDiseaseInstitutions:
            form.modifiedPaymentsForMentalDiseaseInstitutions ?? null,
        modifiedRiskSharingStrategy: form.modifiedRiskSharingStrategy ?? null,
        modifiedStateDirectedPayments:
            form.modifiedStateDirectedPayments ?? null,
        modifiedWitholdAgreements: form.modifiedWitholdAgreements ?? null,
        statutoryRegulatoryAttestation:
            form.statutoryRegulatoryAttestation ?? null,
        statutoryRegulatoryAttestationDescription:
            form.statutoryRegulatoryAttestationDescription ?? null,
        procurementAttestation: form.procurementAttestation ?? null,
        eqroNewContractor: form.eqroNewContractor ?? null,
        eqroProvisionChipEqrRelatedActivities:
            form.eqroProvisionChipEqrRelatedActivities ?? null,
        eqroProvisionMcoEqrOrRelatedActivities:
            form.eqroProvisionMcoEqrOrRelatedActivities ?? null,
        eqroProvisionMcoNewOptionalActivity:
            form.eqroProvisionMcoNewOptionalActivity ?? null,
        eqroProvisionNewMcoEqrRelatedActivities:
            form.eqroProvisionNewMcoEqrRelatedActivities ?? null,
        ebAmendmentNumber: form.ebAmendmentNumber ?? null,
        ebBaseContractInMCReview: form.ebBaseContractInMCReview ?? null,
        ebContractor: form.ebContractor ?? null,
        ebNewContractor: form.ebNewContractor ?? null,
        ebPreviousAmendmentInMCReview:
            form.ebPreviousAmendmentInMCReview ?? null,
        ebStateContractIdentifier: form.ebStateContractIdentifier ?? null,
    } satisfies ContractRevisionFragmentFragment['formData']
}

function strippedRateFormResponse<
    T extends RateFormData | RateFormDataStripped,
>(form: T) {
    return {
        ...form,
        amendmentEffectiveDateEnd: form.amendmentEffectiveDateEnd ?? null,
        amendmentEffectiveDateStart: form.amendmentEffectiveDateStart ?? null,
        rateCapitationType: form.rateCapitationType ?? null,
        rateCertificationName: form.rateCertificationName ?? null,
        rateDateCertified: form.rateDateCertified ?? null,
        rateDateEnd: form.rateDateEnd ?? null,
        rateDateStart: form.rateDateStart ?? null,
        rateMedicaidPopulations: form.rateMedicaidPopulations ?? null,
        rateType: form.rateType ?? null,
    }
}

function rateFormResponse(form: RateFormData) {
    return {
        ...strippedRateFormResponse(form),
        rateDocuments: form.rateDocuments.map(documentResponse),
        supportingDocuments: form.supportingDocuments.map(documentResponse),
        actuaryCommunicationPreference:
            form.actuaryCommunicationPreference ?? null,
        certifyingActuaryContacts: form.certifyingActuaryContacts.map(
            actuaryContactResponse
        ),
        addtlActuaryContacts: form.addtlActuaryContacts.map(
            actuaryContactResponse
        ),
        packagesWithSharedRateCerts: form.packagesWithSharedRateCerts.map(
            (pkg) => ({
                ...pkg,
                packageStatus: pkg.packageStatus ?? null,
            })
        ),
    } satisfies RateRevisionFragmentFragment['formData']
}

function contractRevisionResponse(revision: ContractRevision) {
    return {
        ...revision,
        ...({ __typename: 'ContractRevision' } satisfies Pick<
            ContractRevision,
            '__typename'
        >),
        submitInfo: revision.submitInfo ?? null,
        unlockInfo: revision.unlockInfo ?? null,
        formData: contractFormResponse(revision.formData),
        documentZipPackages:
            revision.documentZipPackages?.map(zipPackageResponse) ?? null,
    } satisfies ContractRevisionFragmentFragment
}

function rateRevisionResponse(revision: RateRevision) {
    return {
        ...revision,
        ...({ __typename: 'RateRevision' } satisfies Pick<
            RateRevision,
            '__typename'
        >),
        submitInfo: revision.submitInfo ?? null,
        unlockInfo: revision.unlockInfo ?? null,
        formData: rateFormResponse(revision.formData),
        documentZipPackages:
            revision.documentZipPackages?.map(zipPackageResponse) ?? null,
    } satisfies RateRevisionFragmentFragment
}

function submittedRevisionResponse(revision: SubmittableRevision) {
    // The schema typename is optional on caller-supplied revision fixtures.
    return (
        'contractID' in revision
            ? contractRevisionResponse(revision)
            : rateRevisionResponse(revision)
    ) satisfies SubmittableRevisionsFieldsFragmentFragment
}

function contractPackageResponse(pkg: ContractPackageSubmission) {
    return {
        ...pkg,
        __typename: 'ContractPackageSubmission' as const,
        submittedRevisions: pkg.submittedRevisions.map(
            submittedRevisionResponse
        ),
        contractRevision: contractRevisionResponse(pkg.contractRevision),
        rateRevisions: pkg.rateRevisions.map(rateRevisionResponse),
    } satisfies PackageSubmissionsFragmentFragment
}

function ratePackageResponse(pkg: RatePackageSubmission) {
    return {
        ...pkg,
        ...({ __typename: 'RatePackageSubmission' } satisfies Pick<
            RatePackageSubmission,
            '__typename'
        >),
        submittedRevisions: pkg.submittedRevisions.map(
            submittedRevisionResponse
        ),
        rateRevision: rateRevisionResponse(pkg.rateRevision),
        contractRevisions: pkg.contractRevisions.map(contractRevisionResponse),
    } satisfies RatePackageSubmissionsFragmentFragment
}

function rateRevisionsResponse(rate: Rate) {
    return {
        ...rateFieldsResponse(rate),
        draftRevision: rate.draftRevision
            ? rateRevisionResponse(rate.draftRevision)
            : null,
        revisions: rate.revisions.map(rateRevisionResponse),
        packageSubmissions:
            rate.packageSubmissions?.map(ratePackageResponse) ?? null,
    }
}

function contractPackagesResponse<T extends Contract | UnlockedContract>(
    contract: T
) {
    return {
        ...contractFieldsResponse(contract),
        draftRevision: contract.draftRevision
            ? contractRevisionResponse(contract.draftRevision)
            : null,
        draftRates: contract.draftRates?.map(rateRevisionsResponse) ?? null,
        withdrawnRates:
            contract.withdrawnRates?.map(rateRevisionsResponse) ?? null,
        packageSubmissions: contract.packageSubmissions.map(
            contractPackageResponse
        ),
    }
}

function contractResponse(
    contract: Contract | UnlockedContract
): FetchContractQuery['fetchContract']['contract'] &
    FetchContractWithQuestionsQuery['fetchContract']['contract'] {
    return {
        ...contractPackagesResponse(contract),
        ...({ __typename: 'Contract' } satisfies Pick<Contract, '__typename'>),
        undoUnlockPackages:
            contract.undoUnlockPackages?.map((pkg) => ({
                ...pkg,
                draftContractRevisionSnapshot: {
                    ...pkg.draftContractRevisionSnapshot,
                    unlockInfo:
                        pkg.draftContractRevisionSnapshot.unlockInfo ?? null,
                },
            })) ?? null,
        questions: contract.questions
            ? contractQuestionsResponse(contract.questions)
            : null,
    }
}

function unlockedContractResponse(
    contract: Contract | UnlockedContract
): UnlockContractMutation['unlockContract']['contract'] {
    const { status, draftRevision } = contract
    if (status !== 'DRAFT' && status !== 'UNLOCKED') {
        throw new Error(`Invalid unlock response status: ${status}`)
    }
    if (!draftRevision) {
        throw new Error('Unlock response requires a draft revision')
    }
    return {
        ...contractPackagesResponse(contract),
        draftRevision: contractRevisionResponse(draftRevision),
        draftRates: contract.draftRates?.map(rateRevisionsResponse) ?? [],
        ...({ __typename: 'UnlockedContract' } satisfies Pick<
            UnlockedContract,
            '__typename'
        >),
        status,
    }
}

function documentOverrideResponse(doc: GenericDocumentOverrideType) {
    return {
        ...doc,
        dateAdded: doc.dateAdded ?? null,
        dateAddedOp: doc.dateAddedOp ?? null,
        documentID: doc.documentID ?? null,
        name: doc.name ?? null,
        s3BucketName: doc.s3BucketName ?? null,
        s3Key: doc.s3Key ?? null,
        s3URL: doc.s3URL ?? null,
        sha256: doc.sha256 ?? null,
    }
}

function rateOverrideResponse(override: RateOverrideType) {
    const { overrides } = override
    const revision = overrides.revisionOverride
    return {
        ...override,
        updatedBy: override.updatedBy ?? null,
        overrides: {
            ...overrides,
            initiallySubmittedAt: overrides.initiallySubmittedAt ?? null,
            initiallySubmittedAtOp: overrides.initiallySubmittedAtOp ?? null,
            revisionOverride: revision
                ? {
                      ...revision,
                      rateMedicaidPopulations:
                          revision.rateMedicaidPopulations ?? null,
                      rateMedicaidPopulationsOp:
                          revision.rateMedicaidPopulationsOp ?? null,
                      rateDocuments:
                          revision.rateDocuments?.map((doc) =>
                              doc ? documentOverrideResponse(doc) : null
                          ) ?? null,
                      supportingDocuments:
                          revision.supportingDocuments?.map((doc) =>
                              doc ? documentOverrideResponse(doc) : null
                          ) ?? null,
                  }
                : null,
        },
    } satisfies RateOverridesFragmentFragment
}

function rateResponse(
    rate: Rate
): FetchRateQuery['fetchRate']['rate'] &
    FetchRateWithQuestionsQuery['fetchRate']['rate'] {
    return {
        ...rateRevisionsResponse(rate),
        withdrawnFromContracts:
            rate.withdrawnFromContracts?.map((contract) => ({
                ...contractPackagesResponse(contract),
                __typename: 'Contract' as const,
            })) ?? null,
        questions: rate.questions
            ? rateQuestionsResponse(rate.questions)
            : null,
        rateOverrides:
            rate.rateOverrides?.map((override) =>
                override ? rateOverrideResponse(override) : null
            ) ?? null,
    }
}

function strippedContractRevisionResponse(revision: ContractRevisionStripped) {
    return {
        ...revision,
        submitInfo: revision.submitInfo ?? null,
        unlockInfo: revision.unlockInfo ?? null,
        formData: strippedContractFormResponse(revision.formData),
    } satisfies StrippedContractRevisionFragmentFragment
}

function strippedRateRevisionResponse(revision: RateRevisionStripped) {
    return {
        ...revision,
        submitInfo: revision.submitInfo ?? null,
        unlockInfo: revision.unlockInfo ?? null,
        formData: strippedRateFormResponse(revision.formData),
    } satisfies StrippedRateRevisionFragmentFragment
}

function strippedContractResponse(
    contract: ContractStripped
): IndexContractsStrippedQuery['indexContractsStripped']['edges'][number]['node'] {
    return {
        ...contract,
        initiallySubmittedAt: contract.initiallySubmittedAt ?? null,
        reviewStatusActions: contract.reviewStatusActions ?? null,
        state: stateResponse(contract.state),
        draftRevision: contract.draftRevision
            ? strippedContractRevisionResponse(contract.draftRevision)
            : null,
        latestSubmittedRevision: contract.latestSubmittedRevision
            ? strippedContractRevisionResponse(contract.latestSubmittedRevision)
            : null,
    }
}

function strippedRateResponse(
    rate: RateStripped
): IndexRatesStrippedWithRelatedContractsQuery['indexRatesStripped']['edges'][number]['node'] {
    return {
        ...rate,
        initiallySubmittedAt: rate.initiallySubmittedAt ?? null,
        reviewStatusActions: rate.reviewStatusActions ?? null,
        state: stateResponse(rate.state),
        draftRevision: rate.draftRevision
            ? strippedRateRevisionResponse(rate.draftRevision)
            : null,
        latestSubmittedRevision: strippedRateRevisionResponse(
            rate.latestSubmittedRevision
        ),
        relatedContracts: rate.relatedContracts ?? null,
    }
}

export {
    contractResponse,
    unlockedContractResponse,
    rateResponse,
    strippedContractResponse,
    strippedRateResponse,
}
