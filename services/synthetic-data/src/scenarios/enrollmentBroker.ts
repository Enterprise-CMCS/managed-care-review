import type { GraphQLClient } from '../client/graphqlClient'
import type { UploadClient } from '../client/uploadClient'
import {
    buildEnrollmentBrokerInputs,
    enrollmentBrokerMarker,
    enrollmentBrokerScenarioKeys,
} from '../builders/enrollmentBroker'
import {
    SyntheticFetchEbContractorsDocument,
    SyntheticSubmitContractDocument,
    SyntheticUnlockContractDocument,
    SyntheticUpdateContractDraftRevisionDocument,
} from '../gen/gqlClient'
import type { Logger } from '../logger'
import { submitSyntheticContract } from './submitContract'

type EnrollmentBrokerOptions = {
    stateGraphql: GraphQLClient
    uploads: UploadClient
    logger: Logger
    seed: string
} & ({ variant: 'base' } | { variant: 'amendment'; cmsGraphql: GraphQLClient })

export type EnrollmentBrokerResult = {
    seed: string
    contractId: string
    ebContractorId: string
} & (
    | {
          scenarioKey: typeof enrollmentBrokerScenarioKeys.base
          marker: string
          status: 'SUBMITTED'
      }
    | {
          scenarioKey: typeof enrollmentBrokerScenarioKeys.amendment
          initialMarker: string
          resubmittedMarker: string
          status: 'RESUBMITTED'
          submissionCount: 2
      }
)

export async function runEnrollmentBrokerScenario(
    options: EnrollmentBrokerOptions
): Promise<EnrollmentBrokerResult> {
    const { stateGraphql, uploads, logger, seed, variant } = options
    logger.info('synthetic.enrollment-broker.started', {
        scenarioKey: enrollmentBrokerScenarioKeys[variant],
        seed,
    })

    // Resolve canonical QA/reference data before creating any draft. Sort by
    // stable IDs so API ordering and contractor renames don't change the pick.
    const { fetchEBContractors } = await stateGraphql.execute(
        SyntheticFetchEbContractorsDocument,
        {}
    )
    const ebContractorId = fetchEBContractors.edges
        .map(({ node }) => node.id)
        .filter(Boolean)
        .sort()[0]
    if (!ebContractorId) {
        throw new Error(
            'Synthetic enrollment broker scenario requires an active contractor'
        )
    }

    // Both variants start with a submitted contract-only package. The base
    // fixture stops there; the amendment builds history on the same contract ID.
    const initialMarker = enrollmentBrokerMarker(variant, 'initial', seed)
    const builders = buildEnrollmentBrokerInputs(variant, seed, ebContractorId)
    const { contractId, programId, contractDocument } =
        await submitSyntheticContract({
            graphql: stateGraphql,
            uploads,
            marker: initialMarker,
            documentName: `synthetic-enrollment-broker-${variant}-${seed}.pdf`,
            builders,
        })

    if (options.variant === 'base') {
        const result = {
            scenarioKey: enrollmentBrokerScenarioKeys.base,
            seed,
            contractId,
            ebContractorId,
            marker: initialMarker,
            status: 'SUBMITTED',
        } as const
        logger.info('synthetic.enrollment-broker.completed', result)
        return result
    }

    // Only CMS can unlock a submitted contract. The new draft's timestamp is
    // the concurrency token for the state actor's next update.
    const { unlockContract } = await options.cmsGraphql.execute(
        SyntheticUnlockContractDocument,
        {
            input: {
                contractID: contractId,
                unlockedReason:
                    'Synthetic enrollment broker identifier correction',
            },
        }
    )
    const lastSeenUpdatedAt = unlockContract.contract.draftRevision?.updatedAt
    if (unlockContract.contract.id !== contractId || !lastSeenUpdatedAt) {
        throw new Error(
            'Synthetic unlock response did not contain the expected draft'
        )
    }

    // Draft updates replace the full form. Rebuild it with the same contractor
    // and uploaded PDF so the identifier is the only business field that changes.
    const resubmittedMarker = enrollmentBrokerMarker(
        variant,
        'resubmitted',
        seed
    )
    const { updateContractDraftRevision } = await stateGraphql.execute(
        SyntheticUpdateContractDraftRevisionDocument,
        {
            input: {
                contractID: contractId,
                lastSeenUpdatedAt,
                formData: {
                    ...builders.formData(
                        resubmittedMarker,
                        programId,
                        contractDocument
                    ),
                    ebStateContractIdentifier: `SYNTHETIC-EB-AMENDMENT-${seed}-CORRECTED`,
                },
            },
        }
    )
    if (
        updateContractDraftRevision.contract.id !== contractId ||
        !updateContractDraftRevision.contract.draftRevision?.updatedAt
    ) {
        throw new Error(
            'Synthetic update response did not contain the expected draft'
        )
    }

    const { submitContract } = await stateGraphql.execute(
        SyntheticSubmitContractDocument,
        {
            input: {
                contractID: contractId,
                submittedReason:
                    'Corrected synthetic enrollment broker identifier',
            },
        }
    )
    if (submitContract.contract.id !== contractId) {
        throw new Error(
            'Synthetic submit response did not identify the expected contract'
        )
    }

    const result = {
        scenarioKey: enrollmentBrokerScenarioKeys.amendment,
        seed,
        contractId,
        ebContractorId,
        initialMarker,
        resubmittedMarker,
        status: 'RESUBMITTED',
        submissionCount: 2,
    } as const
    logger.info('synthetic.enrollment-broker.completed', result)
    return result
}
