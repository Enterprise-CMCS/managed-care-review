import type { UndoUnlockPackagesFragmentFragment } from '../../gen/gqlClient'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ChangeHistory } from './ChangeHistory'
import {
    mockDocument,
    mockContractFormData,
    mockUpdatedBy,
    updateInfoMock,
    fetchCurrentUserMock,
    mockContractPackageSubmitted,
    mockContractPackageSubmittedWithRevisions,
    mockContractPackageUnlockedWithUnlockedType,
    mockContractRevision,
    mockRateRevision,
    mockValidCMSUser,
    mockValidStateUser,
    mockContractPackageApproved,
    mockContractWithLinkedRateSubmitted,
    mockEqroContractSubmittedUnderReview,
    mockEqroContractSubmittedNotSubjectToReview,
    mockEqroContractResubmittedWithReviewStatusChange,
} from '@mc-review/mocks'
import { renderWithProviders } from '../../testHelpers'
import { formatToPacificTime } from '@mc-review/dates'
import {
    ContractSubmissionTypeRecord,
    RoutesRecord,
} from '@mc-review/constants'
import { Route, Routes } from 'react-router-dom'

const undoUnlockPackage = ({
    unlockedAt,
    undoneAt,
}: {
    unlockedAt: Date
    undoneAt: Date
}): UndoUnlockPackagesFragmentFragment => {
    const cmsUser = mockUpdatedBy({
        email: 'zuko@example.com',
        role: 'CMS_USER',
        givenName: 'Zuko',
        familyName: 'Hotman',
    })
    return {
        __typename: 'ContractUndoUnlockPackage',
        undoUnlockInfo: updateInfoMock({
            updatedAt: undoneAt.toISOString(),
            updatedBy: cmsUser,
            updatedReason: 'Unlock was accidental',
        }),
        draftContractRevisionSnapshot: {
            __typename: 'UndoUnlockContractRevision',
            id: `discarded-revision-${undoneAt.toISOString()}`,
            unlockInfo: updateInfoMock({
                updatedAt: unlockedAt.toISOString(),
                updatedBy: cmsUser,
                updatedReason: 'Unlocking for edits',
            }),
        },
    }
}

describe('Change History', () => {
    it('can render history for initial submission', () => {
        const submittedContract = mockContractPackageSubmitted()
        renderWithProviders(<ChangeHistory contract={submittedContract} />, {
            apolloProvider: {
                mocks: [
                    fetchCurrentUserMock({
                        user: mockValidCMSUser(),
                        statusCode: 200,
                    }),
                ],
            },
        })

        expect(
            screen.getByRole('heading', {
                level: 2,
                name: 'Change history',
            })
        ).toBeInTheDocument()

        expect(screen.getByText(`contract submit`)).toBeInTheDocument()
    })

    it('can render change history for unlocked submission', () => {
        renderWithProviders(
            <ChangeHistory
                contract={mockContractPackageUnlockedWithUnlockedType()}
            />,
            {
                apolloProvider: {
                    mocks: [
                        fetchCurrentUserMock({
                            user: mockValidStateUser(),
                            statusCode: 200,
                        }),
                    ],
                },
            }
        )
        expect(
            screen.getByRole('heading', {
                level: 2,
                name: 'Change history',
            })
        ).toBeInTheDocument()

        expect(screen.getByText(`unlocked for a test`)).toBeInTheDocument()
    })

    it('has expected text in the accordion titles and content', () => {
        const submittedContract = mockContractPackageSubmittedWithRevisions()
        renderWithProviders(<ChangeHistory contract={submittedContract} />)
        // API returns UTC timezone, we display timestamped dates in PT timezone so 1 day before on these tests.
        expect(
            screen.getByRole('button', {
                name: `03/03/2024 8:54am PT - Submission`,
            })
        ).toBeInTheDocument()
        expect(
            screen.getByText(
                submittedContract.packageSubmissions[0].submitInfo.updatedReason
            )
        ).toBeInTheDocument()
    })

    it('has expected text in the accordion titles and content for approval', () => {
        const approvedContract = mockContractPackageApproved()
        renderWithProviders(<ChangeHistory contract={approvedContract} />)
        const approveAction = approvedContract.reviewStatusActions![0]
        const updatedAt = approveAction.updatedAt
        // API returns UTC timezone, we display timestamped dates in PT timezone so 1 day before on these tests.
        expect(
            screen.getByRole('button', {
                name: `${formatToPacificTime(updatedAt)} - Status Update`,
            })
        ).toBeInTheDocument()
        expect(screen.getByText('Approved')).toBeInTheDocument()
    })

    it('has expected text in the accordion titles and content for rate withdrawal', () => {
        const contractWithWithdrawnRate = mockContractWithLinkedRateSubmitted({
            packageSubmissions: [
                {
                    cause: 'CONTRACT_SUBMISSION',
                    __typename: 'ContractPackageSubmission',
                    submitInfo: {
                        __typename: 'UpdateInformation',
                        updatedAt: new Date('12/18/2023').toISOString(),
                        updatedBy: {
                            __typename: 'UpdatedBy',
                            email: 'example@state.com',
                            role: 'STATE_USER',
                            givenName: 'John',
                            familyName: 'Vila',
                        },
                        updatedReason: 'withdraw rate',
                    },
                    submittedRevisions: [],
                    contractRevision: {
                        __typename: 'ContractRevision',
                        documentZipPackages: null,
                        contractName: 'MCR-MN-0005-SNBC',
                        createdAt: new Date('01/01/2024').toISOString(),
                        updatedAt: new Date('12/31/2024').toISOString(),
                        id: '123',
                        contractID: 'test-abc-123',
                        submitInfo: {
                            __typename: 'UpdateInformation',
                            updatedAt: new Date('12/18/2023').toISOString(),
                            updatedBy: {
                                __typename: 'UpdatedBy',
                                email: 'example@state.com',
                                role: 'STATE_USER',
                                givenName: 'John',
                                familyName: 'Vila',
                            },
                            updatedReason: 'withdraw rate',
                        },
                        unlockInfo: {
                            __typename: 'UpdateInformation',
                            updatedAt: new Date('12/18/2023').toISOString(),
                            updatedBy: {
                                __typename: 'UpdatedBy',
                                email: 'example@state.com',
                                role: 'STATE_USER',
                                givenName: 'John',
                                familyName: 'Vila',
                            },
                            updatedReason: 'withdraw rate',
                        },
                        formData: mockContractFormData({
                            programIDs: [
                                'abbdf9b0-c49e-4c4c-bb6f-040cb7b51cce',
                            ],
                            populationCovered: 'MEDICAID',
                            submissionType: 'CONTRACT_AND_RATES',
                            riskBasedContract: true,
                            submissionDescription: 'A real submission',
                            supportingDocuments: [
                                mockDocument({
                                    s3URL: 's3://bucketname/key/contractsupporting1',
                                    name: 'contractSupporting1',
                                    dateAdded: new Date(
                                        '01/15/2024'
                                    ).toISOString(),
                                }),
                                mockDocument({
                                    s3URL: 's3://bucketname/key/contractSupporting2',
                                    name: 'contractSupporting2',
                                    dateAdded: new Date(
                                        '01/13/2024'
                                    ).toISOString(),
                                }),
                            ],
                            stateContacts: [],
                            contractType: 'AMENDMENT',
                            contractExecutionStatus: 'EXECUTED',
                            contractDocuments: [
                                mockDocument({
                                    s3URL: 's3://bucketname/key/contract',
                                    name: 'contract',
                                    dateAdded: new Date(
                                        '01/01/2024'
                                    ).toISOString(),
                                }),
                            ],
                            contractDateStart: new Date()
                                .toISOString()
                                .slice(0, 10),
                            contractDateEnd: new Date()
                                .toISOString()
                                .slice(0, 10),
                            managedCareEntities: ['MCO'],
                            federalAuthorities: ['STATE_PLAN'],
                            inLieuServicesAndSettings: true,
                            modifiedBenefitsProvided: true,
                            modifiedGeoAreaServed: false,
                            modifiedMedicaidBeneficiaries: true,
                            modifiedRiskSharingStrategy: true,
                            modifiedIncentiveArrangements: false,
                            modifiedWitholdAgreements: false,
                            modifiedStateDirectedPayments: true,
                            modifiedPassThroughPayments: true,
                            modifiedPaymentsForMentalDiseaseInstitutions: false,
                            modifiedMedicalLossRatioStandards: true,
                            modifiedOtherFinancialPaymentIncentive: false,
                            modifiedEnrollmentProcess: true,
                            modifiedGrevienceAndAppeal: false,
                            modifiedNetworkAdequacyStandards: true,
                            modifiedLengthOfContract: false,
                            modifiedNonRiskPaymentArrangements: true,
                            statutoryRegulatoryAttestation: true,
                            statutoryRegulatoryAttestationDescription:
                                'everything meets regulatory attestation',
                        }),
                    },
                    rateRevisions: [],
                },
            ],
        })
        renderWithProviders(
            <ChangeHistory contract={contractWithWithdrawnRate} />
        )
        const submitInfo =
            contractWithWithdrawnRate.packageSubmissions[0].submitInfo
        const updatedAt = submitInfo.updatedAt
        // API returns UTC timezone, we display timestamped dates in PT timezone so 1 day before on these tests.
        expect(
            screen.getByRole('button', {
                name: `${formatToPacificTime(updatedAt)} - Submission`,
            })
        ).toBeInTheDocument()
        expect(screen.getAllByText(/withdraw rate/)).toHaveLength(2)
    })

    it('renders a submission entry for an undo submission approval', () => {
        const approvedContract = mockContractPackageApproved()
        const undoApproveContract = {
            ...approvedContract,
            status: 'SUBMITTED' as const,
            reviewStatus: 'UNDER_REVIEW' as const,
            consolidatedStatus: 'SUBMITTED' as const,
            // reviewStatusActions is ordered latest-first: the undo (UNDER_REVIEW)
            // action followed by the MARK_AS_APPROVED action it reversed.
            reviewStatusActions: [
                {
                    __typename: 'ContractReviewStatusActions' as const,
                    updatedAt: '2100-02-01T00:00:00.000Z',
                    updatedBy: {
                        __typename: 'UpdatedBy' as const,
                        email: 'admin@example.com',
                        role: 'ADMIN_USER',
                        givenName: 'Admin',
                        familyName: 'Admin',
                    },
                    updatedReason: 'released in error',
                    contractID: 'test-abc-123',
                    actionType: 'UNDER_REVIEW' as const,
                },
                ...(approvedContract.reviewStatusActions ?? []),
            ],
        }

        renderWithProviders(<ChangeHistory contract={undoApproveContract} />, {
            apolloProvider: {
                mocks: [
                    fetchCurrentUserMock({
                        user: mockValidCMSUser(),
                        statusCode: 200,
                    }),
                ],
            },
        })

        // A "Submission" accordion entry is created at the undo action time
        expect(
            screen.getByRole('button', {
                name: `${formatToPacificTime(new Date('2100-02-01'))} - Submission`,
            })
        ).toBeInTheDocument()
        // Base text plus the admin's custom reason
        expect(
            screen.getByText(
                'CMS undid submission release to state. released in error'
            )
        ).toBeInTheDocument()
    })

    it('renders an undo unlock entry alongside the unlock it reversed', () => {
        const unlockedAt = new Date('2025-01-05T18:00:00.000Z')
        const undoneAt = new Date('2025-01-06T18:00:00.000Z')
        const contract = mockContractPackageSubmitted({
            undoUnlockPackages: [undoUnlockPackage({ unlockedAt, undoneAt })],
        })

        renderWithProviders(<ChangeHistory contract={contract} />, {
            apolloProvider: {
                mocks: [
                    fetchCurrentUserMock({
                        user: mockValidStateUser(),
                        statusCode: 200,
                    }),
                ],
            },
        })

        expect(
            screen.getByRole('button', {
                name: `${formatToPacificTime(undoneAt)} - Undo unlock`,
            })
        ).toBeInTheDocument()
        expect(
            screen.getByRole('button', {
                name: `${formatToPacificTime(unlockedAt)} - Unlock`,
            })
        ).toBeInTheDocument()

        const undoUnlockRecord = within(
            screen.getByTestId(`accordionItem_${undoneAt.toISOString()}`)
        )
        expect(
            undoUnlockRecord.getByText('Unlock was accidental')
        ).toBeInTheDocument()
        expect(
            undoUnlockRecord.getByText('zuko@example.com')
        ).toBeInTheDocument()
        expect(undoUnlockRecord.getByText('Submitted')).toBeInTheDocument()
        expect(screen.getByText('Unlocking for edits')).toBeInTheDocument()
    })

    it('shows the status each undo unlock returned the submission to', () => {
        // Status counts only the submissions that predate the undo unlock, so
        // it can differ between two undo unlocks on the same contract. This
        // contract submits on 2024-01-01, 2024-02-02 and 2024-03-03: the first
        // undo unlock follows one of those submissions, the second follows all
        // three.
        const afterFirstSubmission = new Date('2024-01-15T18:00:00.000Z')
        const afterEverySubmission = new Date('2025-01-06T18:00:00.000Z')
        const contract = mockContractPackageSubmittedWithRevisions({
            undoUnlockPackages: [
                undoUnlockPackage({
                    unlockedAt: new Date('2024-01-14T18:00:00.000Z'),
                    undoneAt: afterFirstSubmission,
                }),
                undoUnlockPackage({
                    unlockedAt: new Date('2025-01-05T18:00:00.000Z'),
                    undoneAt: afterEverySubmission,
                }),
            ],
        })

        renderWithProviders(<ChangeHistory contract={contract} />, {
            apolloProvider: {
                mocks: [
                    fetchCurrentUserMock({
                        user: mockValidCMSUser(),
                        statusCode: 200,
                    }),
                ],
            },
        })

        expect(
            within(
                screen.getByTestId(
                    `accordionItem_${afterFirstSubmission.toISOString()}`
                )
            ).getByText('Submitted')
        ).toBeInTheDocument()
        expect(
            within(
                screen.getByTestId(
                    `accordionItem_${afterEverySubmission.toISOString()}`
                )
            ).getByText('Resubmitted')
        ).toBeInTheDocument()
    })

    it('shows the review status an undo unlock returned a submission to', () => {
        const undoneAt = new Date('2026-04-01T18:00:00.000Z')
        const contract = mockEqroContractSubmittedNotSubjectToReview({
            undoUnlockPackages: [
                undoUnlockPackage({
                    unlockedAt: new Date('2026-03-31T18:00:00.000Z'),
                    undoneAt,
                }),
            ],
        })

        renderWithProviders(<ChangeHistory contract={contract} />, {
            apolloProvider: {
                mocks: [
                    fetchCurrentUserMock({
                        user: mockValidCMSUser(),
                        statusCode: 200,
                    }),
                ],
            },
        })

        expect(
            within(
                screen.getByTestId(`accordionItem_${undoneAt.toISOString()}`)
            ).getByText('Not subject to review')
        ).toBeInTheDocument()
    })

    it('has expected text in the accordion titles and content for ADMIN events', () => {
        const submittedContract = mockContractPackageSubmittedWithRevisions({
            packageSubmissions: [
                {
                    __typename: 'ContractPackageSubmission',
                    cause: 'CONTRACT_SUBMISSION',
                    submitInfo: {
                        __typename: 'UpdateInformation',
                        updatedAt: '2024-02-02T17:45:39.173Z',
                        updatedBy: {
                            __typename: 'UpdatedBy',
                            email: 'admin@example.com',
                            role: 'ADMIN_USER',
                            givenName: 'Admin',
                            familyName: 'Admin',
                        },
                        updatedReason: 'Admin submit',
                    },
                    submittedRevisions: [mockContractRevision('2')],
                    contractRevision: mockContractRevision('2', {
                        unlockInfo: {
                            __typename: 'UpdateInformation',
                            updatedAt: '2024-01-25T21:13:56.174Z',
                            updatedBy: {
                                __typename: 'UpdatedBy',
                                email: 'admin@example.com',
                                role: 'ADMIN_USER',
                                givenName: 'Admin',
                                familyName: 'Admin',
                            },
                            updatedReason: 'Admin unlock',
                        },
                    }),
                    rateRevisions: [mockRateRevision('2')],
                },
                {
                    __typename: 'ContractPackageSubmission',
                    cause: 'CONTRACT_SUBMISSION',
                    submitInfo: {
                        __typename: 'UpdateInformation',
                        updatedAt: '2024-01-01T11:14:39.173Z',
                        updatedBy: {
                            __typename: 'UpdatedBy',
                            email: 'example@state.com',
                            role: 'STATE_USER',
                            givenName: 'John',
                            familyName: 'Vila',
                        },
                        updatedReason: 'submit 1',
                    },
                    submittedRevisions: [mockContractRevision('1')],
                    contractRevision: mockContractRevision('1'),
                    rateRevisions: [mockRateRevision('1')],
                },
            ],
        })

        renderWithProviders(<ChangeHistory contract={submittedContract} />)
        // API returns UTC timezone, we display timestamped dates in PT timezone so 1 day before on these tests.
        expect(
            screen.getByRole('button', {
                name: `02/02/2024 9:45am PT - Submission`,
            })
        ).toBeInTheDocument()
        // Should have 3 change history records
        expect(screen.getAllByTestId('change-history-record')).toHaveLength(3)
        // Two should be made by Administrator.
        expect(screen.getAllByText('Administrator')).toHaveLength(2)
        expect(
            screen.getByText(
                submittedContract.packageSubmissions[0].submitInfo.updatedReason
            )
        ).toBeInTheDocument()
    })

    it('should expand and collapse the accordion on click', async () => {
        const submittedContract = mockContractPackageSubmittedWithRevisions()
        renderWithProviders(<ChangeHistory contract={submittedContract} />)
        // submitted reasons not visible initially, must expand
        expect(
            screen.getByText(
                submittedContract.packageSubmissions[0].submitInfo.updatedReason
            )
        ).not.toBeVisible()
        const accordionRows = screen.getAllByRole('button')
        await userEvent.click(accordionRows[0])
        expect(
            screen.getByText(
                submittedContract.packageSubmissions[0].submitInfo.updatedReason
            )
        ).toBeVisible()
        await userEvent.click(accordionRows[0])
        expect(
            screen.getByText(
                submittedContract.packageSubmissions[0].submitInfo.updatedReason
            )
        ).not.toBeVisible()
    })
    it('should list the submission events in reverse chronological order', () => {
        const submittedContract = mockContractPackageSubmittedWithRevisions()
        renderWithProviders(<ChangeHistory contract={submittedContract} />)
        const accordionRows = screen.getAllByRole('button')
        // API returns UTC timezone, we display timestamped dates in PT timezone so 1 day before on these tests.
        expect(accordionRows[0]).toHaveTextContent('03/03/2024 8:54am PT')
        expect(accordionRows[1]).toHaveTextContent('03/01/2024 9:54am PT')
        expect(accordionRows[2]).toHaveTextContent('02/02/2024 9:45am PT')
        expect(accordionRows[3]).toHaveTextContent('01/25/2024 1:13pm PT')
        expect(accordionRows[4]).toHaveTextContent('01/01/2024 3:14am PT')
    })
    it('has correct href values for previous submission links', () => {
        const submittedContract = mockContractPackageSubmittedWithRevisions()
        const contractSubmissionType =
            ContractSubmissionTypeRecord[
                submittedContract.contractSubmissionType
            ]
        renderWithProviders(
            <Routes>
                <Route
                    path={RoutesRecord.SUBMISSIONS_SUMMARY}
                    element={<ChangeHistory contract={submittedContract} />}
                />
            </Routes>,
            {
                routerProvider: {
                    route: `/submissions/${contractSubmissionType}/${submittedContract.id}`,
                },
            }
        )
        expect(screen.getByTestId(`revision-link-1`)).toHaveAttribute(
            'href',
            `/submissions/${contractSubmissionType}/${submittedContract.id}/revisions/1`
        )
        expect(screen.getByTestId(`revision-link-2`)).toHaveAttribute(
            'href',
            `/submissions/${contractSubmissionType}/${submittedContract.id}/revisions/2`
        )
    })
    it('leaves out past submission links for a type with no past-version page, like ILOS', () => {
        const ilosContract = mockContractPackageSubmittedWithRevisions({
            contractSubmissionType: 'ILOS',
        })
        renderWithProviders(<ChangeHistory contract={ilosContract} />)

        // The resubmission history is still listed
        expect(
            screen.getAllByTestId('change-history-record').length
        ).toBeGreaterThan(1)
        // But no link to a page that does not exist yet
        expect(
            screen.queryByText('View past submission version')
        ).not.toBeInTheDocument()
        expect(screen.queryByTestId(/^revision-link-/)).not.toBeInTheDocument()
    })
    it('should list accordion items with links when appropriate', () => {
        const submittedContract = mockContractPackageSubmittedWithRevisions({
            undoUnlockPackages: [
                undoUnlockPackage({
                    unlockedAt: new Date('2025-01-05T18:00:00.000Z'),
                    undoneAt: new Date('2025-01-06T18:00:00.000Z'),
                }),
            ],
        })
        renderWithProviders(<ChangeHistory contract={submittedContract} />)
        //Latest resubmission should not have a link.
        expect(
            screen.getByTestId(
                `accordionItem_${submittedContract.packageSubmissions[0].submitInfo.updatedAt}`
            )
        ).not.toHaveTextContent('View past submission version')
        //Unlock history accordion should not have a link
        expect(
            screen.getByTestId(
                `accordionItem_${submittedContract.packageSubmissions[0].contractRevision.unlockInfo?.updatedAt}`
            )
        ).not.toHaveTextContent('View past submission version')
        //Previous submission should contain a link
        expect(
            screen.getByTestId(
                `accordionItem_${submittedContract.packageSubmissions[1].submitInfo.updatedAt}`
            )
        ).toHaveTextContent('View past submission version')
        //Unlock history accordion should not have a link
        expect(
            screen.getByTestId(
                `accordionItem_${submittedContract.packageSubmissions[1].contractRevision.unlockInfo?.updatedAt}`
            )
        ).not.toHaveTextContent('View past submission version')
        //Previous submission should contain a link
        expect(
            screen.getByTestId(
                `accordionItem_${submittedContract.packageSubmissions[2].submitInfo.updatedAt}`
            )
        ).toHaveTextContent('View past submission version')
    })
    it('should not list links for initial submission without revisions', () => {
        const submittedContract = mockContractPackageSubmitted()
        renderWithProviders(<ChangeHistory contract={submittedContract} />)
        //Initial submission should not have a link
        expect(
            screen.getByTestId(
                `accordionItem_${submittedContract.packageSubmissions[0].submitInfo.updatedAt}`
            )
        ).not.toHaveTextContent('View past submission version')
    })
    it('should not list links for initial submission when initial submission is unlocked', () => {
        const submittedContract = mockContractPackageUnlockedWithUnlockedType()
        renderWithProviders(<ChangeHistory contract={submittedContract} />)
        //Initial submission should not have a link
        expect(
            screen.getByTestId(
                `accordionItem_${submittedContract.packageSubmissions[0].submitInfo.updatedAt}`
            )
        ).not.toHaveTextContent('View past submission version')
    })

    it('renders EQRO initial submission under review', async () => {
        const contract = mockEqroContractSubmittedUnderReview()
        renderWithProviders(<ChangeHistory contract={contract} />)

        expect(
            screen.getByRole('heading', {
                level: 2,
                name: 'Change history',
            })
        ).toBeInTheDocument()

        const submissionRow = screen.getByRole('button', {
            name: `${formatToPacificTime(
                contract.packageSubmissions[0].submitInfo.updatedAt
            )} - Submission`,
        })
        await userEvent.click(submissionRow)

        const submissionItem = screen.getByTestId(
            `accordionItem_${contract.packageSubmissions[0].submitInfo.updatedAt}`
        )

        expect(
            screen.queryByRole('button', { name: 'Status Update' })
        ).not.toBeInTheDocument()
        expect(within(submissionItem).getByText('Status:')).toBeInTheDocument()
        expect(
            within(submissionItem).getByText('Submitted')
        ).toBeInTheDocument()
        expect(
            within(submissionItem).getByText('Review decision:')
        ).toBeInTheDocument()
        expect(
            within(submissionItem).getByText('Subject to review')
        ).toBeInTheDocument()
    })
    it('renders EQRO initial submission not subject to review', async () => {
        const contract = mockEqroContractSubmittedNotSubjectToReview()

        renderWithProviders(<ChangeHistory contract={contract} />)

        expect(
            screen.getByRole('heading', {
                level: 2,
                name: 'Change history',
            })
        ).toBeInTheDocument()

        const submissionRow = screen.getByRole('button', {
            name: `${formatToPacificTime(
                contract.packageSubmissions[0].submitInfo.updatedAt
            )} - Submission`,
        })
        await userEvent.click(submissionRow)

        const submissionItem = screen.getByTestId(
            `accordionItem_${contract.packageSubmissions[0].submitInfo.updatedAt}`
        )

        expect(
            screen.queryByRole('button', { name: 'Status Update' })
        ).not.toBeInTheDocument()
        expect(within(submissionItem).getByText('Status:')).toBeInTheDocument()
        expect(
            within(submissionItem).getAllByText('Not subject to review')
        ).toHaveLength(2)
        expect(
            within(submissionItem).getByText('Review decision:')
        ).toBeInTheDocument()
    })
    it('renders CHIP-only HEALTH_PLAN initial submission not subject to review', async () => {
        const contract = mockContractPackageSubmitted()
        contract.packageSubmissions[0].contractRevision.formData.populationCovered =
            'CHIP'

        renderWithProviders(<ChangeHistory contract={contract} />, {
            featureFlags: { 'chip-submission-automation': true },
        })

        const submissionRow = screen.getByRole('button', {
            name: `${formatToPacificTime(
                contract.packageSubmissions[0].submitInfo.updatedAt
            )} - Submission`,
        })
        await userEvent.click(submissionRow)

        const submissionItem = screen.getByTestId(
            `accordionItem_${contract.packageSubmissions[0].submitInfo.updatedAt}`
        )

        expect(within(submissionItem).getByText('Status:')).toBeInTheDocument()
        expect(
            within(submissionItem).getByText('Review decision:')
        ).toBeInTheDocument()
        expect(
            within(submissionItem).getAllByText('Not subject to review')
        ).toHaveLength(2)
    })
    it('preserves historical review decisions across EQRO resubmissions', async () => {
        const contract = mockEqroContractResubmittedWithReviewStatusChange()

        renderWithProviders(<ChangeHistory contract={contract} />)

        expect(
            screen.getByRole('heading', {
                level: 2,
                name: 'Change history',
            })
        ).toBeInTheDocument()

        const accordionRows = screen.getAllByRole('button')

        await userEvent.click(accordionRows[0])
        await userEvent.click(accordionRows[1])
        await userEvent.click(accordionRows[2])

        const latestSubmissionItem = screen.getByTestId(
            `accordionItem_${contract.packageSubmissions[0].submitInfo.updatedAt}`
        )
        expect(
            within(latestSubmissionItem).getByText('Subject to review')
        ).toBeInTheDocument()
        expect(
            within(latestSubmissionItem).getByText('Summary of changes:')
        ).toBeInTheDocument()

        const unlockItem = screen.getByTestId(
            `accordionItem_${contract.packageSubmissions[0].contractRevision.unlockInfo?.updatedAt}`
        )
        expect(within(unlockItem).getByText('Unlocked by:')).toBeInTheDocument()

        const originalSubmissionItem = screen.getByTestId(
            `accordionItem_${contract.packageSubmissions[1].submitInfo.updatedAt}`
        )
        expect(
            within(originalSubmissionItem).getAllByText('Not subject to review')
        ).toHaveLength(2)
    })
})
