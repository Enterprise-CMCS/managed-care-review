import type { Prisma } from '../../generated/client'
import {
    includeContractFormData,
    includeRateFormData,
    includeUpdateInfo,
} from './prismaSharedContractRateHelpers'

const includeLatestSubmittedRateRev = {
    revisions: {
        where: {
            submitInfoID: { not: null },
        },
        take: 1,
        orderBy: {
            createdAt: 'desc',
        },
    },
} satisfies Prisma.RateTableInclude

const selectRateRevisionOverrides = {
    id: true,
    createdAt: true,
    rateRevisionID: true,
    rateMedicaidPopulations: true,
    rateMedicaidPopulationsOp: true,
    rateDocuments: {
        select: {
            id: true,
            createdAt: true,
            documentOp: true,
            documentSha256: true,
            documentID: true,
            name: true,
            sha256: true,
            s3URL: true,
            s3BucketName: true,
            s3Key: true,
            dateAdded: true,
            dateAddedOp: true,
        },
    },
    supportingDocuments: {
        select: {
            id: true,
            createdAt: true,
            documentOp: true,
            documentSha256: true,
            documentID: true,
            name: true,
            sha256: true,
            s3URL: true,
            s3BucketName: true,
            s3Key: true,
            dateAdded: true,
            dateAddedOp: true,
        },
    },
} satisfies Prisma.RateRevisionOverridesSelect

const includeRateOverrides = {
    updatedBy: true,
} satisfies Prisma.RateOverridesInclude

// includeRateWithoutDraftContracts is the prisma includes block for a complete Rate
const includeRateWithoutDraftContracts = {
    revisions: {
        orderBy: {
            createdAt: 'asc',
        },
        include: {
            ...includeRateFormData,
            submitInfo: {
                include: {
                    updatedBy: true,
                    submittedContracts: true,
                },
            },

            relatedSubmissions: {
                orderBy: {
                    updatedAt: 'asc',
                },
                include: {
                    submittedContracts: {
                        include: includeContractFormData,
                    },
                    submittedRates: {
                        include: includeRateFormData,
                    },
                    updatedBy: true,
                    submissionPackages: {
                        include: {
                            contractRevision: {
                                include: includeContractFormData,
                            },
                            rateRevision: {
                                include: includeRateFormData,
                            },
                        },
                        orderBy: {
                            ratePosition: 'asc',
                        },
                    },
                },
            },
        },
    },
    reviewStatusActions: {
        include: {
            updatedBy: true,
        },
        orderBy: {
            updatedAt: 'asc',
        },
    },
    rateOverrides: {
        orderBy: {
            createdAt: 'desc',
        },
        include: {
            ...includeRateOverrides,
            revisionOverride: {
                select: selectRateRevisionOverrides,
            },
        },
    },
} satisfies Prisma.RateTableInclude

const includeSubmissionPackageContractRevision = {
    unlockInfo: {
        select: {
            id: true,
            updatedAt: true,
            updatedReason: true,
        },
    },
    undoUnlockInfo: {
        select: {
            id: true,
            updatedAt: true,
            updatedReason: true,
        },
    },
    submitInfo: {
        select: {
            id: true,
            updatedAt: true,
            updatedReason: true,
        },
    },
} satisfies Prisma.ContractRevisionTableInclude

type SubmissionPackageContractRevisionData =
    Prisma.ContractRevisionTableGetPayload<{
        include: typeof includeSubmissionPackageContractRevision
    }>

const includeStrippedRateWithoutDraftContracts = {
    revisions: {
        orderBy: {
            createdAt: 'asc',
        },
        include: {
            submitInfo: {
                include: {
                    updatedBy: true,
                    submittedContracts: {
                        select: {
                            id: true,
                            contractID: true,
                        },
                    },
                },
            },
            unlockInfo: includeUpdateInfo,
            undoUnlockInfo: includeUpdateInfo,
            relatedSubmissions: {
                orderBy: {
                    updatedAt: 'asc',
                },
            },
            revisionOverrides: {
                orderBy: {
                    createdAt: 'desc',
                },
                select: {
                    id: true,
                    createdAt: true,
                    rateRevisionID: true,
                    rateMedicaidPopulations: true,
                    rateMedicaidPopulationsOp: true,
                },
            },
        },
    },
    reviewStatusActions: {
        include: {
            updatedBy: true,
        },
        orderBy: {
            updatedAt: 'asc',
        },
    },
    rateOverrides: {
        orderBy: {
            createdAt: 'desc',
        },
        include: {
            ...includeRateOverrides,
        },
    },
} satisfies Prisma.RateTableInclude

const includeRateRevisionWithRelatedSubmissionContracts = {
    submitInfo: {
        select: {
            id: true,
            updatedAt: true,
            updatedReason: true,
            submittedContracts: {
                select: {
                    contractID: true,
                },
            },
        },
    },
    unlockInfo: {
        select: {
            id: true,
            updatedAt: true,
            updatedReason: true,
        },
    },
    undoUnlockInfo: {
        select: {
            id: true,
            updatedAt: true,
            updatedReason: true,
        },
    },
    relatedSubmissions: {
        orderBy: {
            updatedAt: 'desc',
        },
        include: {
            submissionPackages: {
                include: {
                    contractRevision: {
                        select: {
                            createdAt: true,
                            contract: {
                                select: {
                                    id: true,
                                    revisions: {
                                        where: {
                                            undoUnlockInfoID: null,
                                        },
                                        orderBy: {
                                            createdAt: 'desc',
                                        },
                                        take: 1,
                                        include:
                                            includeSubmissionPackageContractRevision,
                                    },
                                    contractSubmissionType: true,
                                    reviewStatusActions: {
                                        orderBy: {
                                            updatedAt: 'desc',
                                        },
                                        take: 1,
                                        include: {
                                            updatedBy: true,
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
        take: 1,
    },
} satisfies Prisma.RateRevisionTableInclude

// The same include as above, with ILOS submissions left out of the submission packages.
const includeRateRelatedContracts = {
    revisions: {
        orderBy: {
            createdAt: 'asc',
        },
        include: {
            ...includeRateRevisionWithRelatedSubmissionContracts,
            relatedSubmissions: {
                orderBy: {
                    updatedAt: 'desc',
                },
                include: {
                    submissionPackages: {
                        where: {
                            contractRevision: {
                                contract: {
                                    contractSubmissionType: { not: 'ILOS' },
                                },
                            },
                        },
                        include:
                            includeRateRevisionWithRelatedSubmissionContracts
                                .relatedSubmissions.include.submissionPackages
                                .include,
                    },
                },
                take: 1,
            },
        },
    },
} satisfies Prisma.RateTableInclude

type RateTableWithoutDraftContractsPayload = Prisma.RateTableGetPayload<{
    include: typeof includeRateWithoutDraftContracts
}>

type RateTableWithoutDraftContractsStrippedPayload =
    Prisma.RateTableGetPayload<{
        include: typeof includeStrippedRateWithoutDraftContracts
    }>

type RateTableWithRelatedContractsPayload = Prisma.RateTableGetPayload<{
    include: typeof includeRateRelatedContracts
}>

type RateRevisionsTableStrippedPayload =
    RateTableWithoutDraftContractsStrippedPayload['revisions']
type RateRevisionTablePayload =
    RateTableWithoutDraftContractsPayload['revisions']

type RateRevisionTableWithRelatedSubmissionContracts =
    Prisma.RateRevisionTableGetPayload<{
        include: typeof includeRateRevisionWithRelatedSubmissionContracts
    }>

type RateRevisionOverridesTablePayload =
    Prisma.RateRevisionOverridesGetPayload<{
        select: typeof selectRateRevisionOverrides
    }>

export {
    includeRateWithoutDraftContracts,
    includeLatestSubmittedRateRev,
    includeStrippedRateWithoutDraftContracts,
    includeRateRelatedContracts,
    includeRateRevisionWithRelatedSubmissionContracts,
    includeSubmissionPackageContractRevision,
    selectRateRevisionOverrides,
    includeRateOverrides,
}

export type {
    RateTableWithoutDraftContractsPayload,
    RateTableWithoutDraftContractsStrippedPayload,
    RateRevisionsTableStrippedPayload,
    RateRevisionTablePayload,
    RateTableWithRelatedContractsPayload,
    RateRevisionTableWithRelatedSubmissionContracts,
    SubmissionPackageContractRevisionData,
    RateRevisionOverridesTablePayload,
}
