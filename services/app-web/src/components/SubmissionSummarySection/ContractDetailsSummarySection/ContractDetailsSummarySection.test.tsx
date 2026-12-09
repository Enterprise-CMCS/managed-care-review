import { screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../testHelpers'
import { ContractDetailsSummarySection } from './ContractDetailsSummarySection'
import {
    fetchCurrentUserMock,
    mockContractPackageDraft,
    mockContractPackageSubmitted,
    mockContractPackageUnlockedWithUnlockedType,
    mockValidCMSUser,
    mockValidStateUser,
    s3DlUrl,
} from '@mc-review/mocks'
import {
    StatutoryRegulatoryAttestation,
    StatutoryRegulatoryAttestationQuestion,
} from '@mc-review/constants'
import { mockContractFormData } from '@mc-review/mocks'

describe('ContractDetailsSummarySection', () => {
    const defaultApolloMocks = {
        mocks: [fetchCurrentUserMock({ statusCode: 200 })],
    }

    it('can render draft submission without errors (review and submit behavior)', async () => {
        const testContract = mockContractPackageDraft()
        if (!testContract.draftRevision)
            throw new Error('Unexpected error: no draftRevision')
        testContract.draftRevision.formData = {
            ...testContract.draftRevision.formData,
            supportingDocuments: [
                {
                    __typename: 'GenericDocument',
                    id: 'supporting1',
                    s3URL: 's3://bucketname/key/test1',
                    name: 'supporting docs test 1',
                    sha256: 'fakesha',
                    dateAdded: new Date().toISOString(),
                    downloadURL: s3DlUrl,
                },
                {
                    __typename: 'GenericDocument',
                    id: 'supporting3',
                    s3URL: 's3://bucketname/key/test3',
                    name: 'supporting docs test 3',
                    sha256: 'fakesha',
                    dateAdded: new Date().toISOString(),
                    downloadURL: s3DlUrl,
                },
            ],
        }

        renderWithProviders(
            <ContractDetailsSummarySection
                contract={testContract}
                isStateUser
                editNavigateTo="contract-details"
            />,
            {
                apolloProvider: defaultApolloMocks,
            }
        )

        // Section heading and edit link render (review and submit behavior)
        expect(
            await screen.findByRole('heading', {
                level: 2,
                name: 'Contract details',
            })
        ).toBeInTheDocument()
        expect(
            screen.getByRole('link', { name: 'Edit Contract details' })
        ).toHaveAttribute('href', '/contract-details')

        // While editing there is no zip download link (that's submission
        // summary behavior, covered by the next test)
        expect(screen.queryByTestId('zipDownloadLink')).toBeNull()

        // Contract detail fields render from the draft form data
        expect(
            within(screen.getByTestId('contractExecutionStatus')).getByText(
                'Fully executed'
            )
        ).toBeInTheDocument()
        expect(
            screen.getByRole('definition', {
                name: 'Contract amendment effective dates',
            })
        ).toBeInTheDocument()
        expect(
            within(screen.getByTestId('managedCareEntities')).getByText(
                'Managed Care Organization (MCO)'
            )
        ).toBeInTheDocument()
        expect(
            within(screen.getByTestId('federalAuthorities')).getByText(
                '1932(a) State Plan Authority'
            )
        ).toBeInTheDocument()

        // Provisions render for this contract-with-provisions submission
        expect(
            screen.getByRole('definition', {
                name: 'This contract action includes new or modified provisions related to the following',
            })
        ).toBeInTheDocument()
        expect(
            screen.getByRole('definition', {
                name: 'This contract action does NOT include new or modified provisions related to the following',
            })
        ).toBeInTheDocument()

        // Contract documents section header
        expect(
            screen.getByRole('heading', {
                level: 3,
                name: 'Contract documents',
            })
        ).toBeInTheDocument()

        // Contract documents table shows the contract doc from the mock form data
        const contractDocsTable = await screen.findByRole('table', {
            name: 'Contract',
        })
        expect(
            within(contractDocsTable).getByText('contract document')
        ).toBeInTheDocument()

        // Supporting documents table shows both supporting docs and their category
        const supportingDocsTable = await screen.findByRole('table', {
            name: /Contract supporting documents/,
        })
        expect(
            within(supportingDocsTable).getByText('supporting docs test 1')
        ).toBeInTheDocument()
        expect(
            within(supportingDocsTable).getByText('supporting docs test 3')
        ).toBeInTheDocument()
        expect(
            within(supportingDocsTable).getAllByText('Contract-supporting')
        ).toHaveLength(2)
    })

    it('can render state submission on summary page without errors (submission summary behavior)', async () => {
        renderWithProviders(
            <ContractDetailsSummarySection
                contract={{
                    ...mockContractPackageSubmitted(),
                    status: 'SUBMITTED',
                }}
                isStateUser
            />,
            {
                apolloProvider: defaultApolloMocks,
            }
        )

        expect(
            screen.getByRole('heading', {
                level: 2,
                name: 'Contract details',
            })
        ).toBeInTheDocument()
        expect(screen.queryByText('Edit')).not.toBeInTheDocument()

        //Expect zip package links to load
        const link = await screen.findByTestId('zipDownloadLink')
        expect(link).toBeInTheDocument()
        expect(screen.queryByText(/NEW/)).toBeNull()
    })

    it('can render all contract details fields', async () => {
        const contract = mockContractPackageDraft()

        renderWithProviders(
            <ContractDetailsSummarySection
                contract={contract}
                isStateUser
                editNavigateTo="contract-details"
            />,
            {
                apolloProvider: defaultApolloMocks,
                featureFlags: { '438-attestation': true, dsnp: true },
            }
        )

        await waitFor(() => {
            expect(
                screen.getByRole('definition', {
                    name: StatutoryRegulatoryAttestationQuestion,
                })
            ).toBeInTheDocument()
        })

        expect(
            screen.getByRole('definition', { name: 'Contract status' })
        ).toBeInTheDocument()
        expect(
            screen.getByRole('definition', {
                name: 'Contract amendment effective dates',
            })
        ).toBeInTheDocument()
        expect(
            screen.getByRole('definition', { name: 'Managed care entities' })
        ).toBeInTheDocument()
        expect(
            screen.getByRole('definition', {
                name: 'Active federal operating authority',
            })
        ).toBeInTheDocument()
        expect(
            screen.getByRole('definition', {
                name: 'This contract action includes new or modified provisions related to the following',
            })
        ).toBeInTheDocument()
        expect(
            screen.getByRole('definition', {
                name: 'This contract action does NOT include new or modified provisions related to the following',
            })
        ).toBeInTheDocument()
        expect(
            screen.getByRole('definition', {
                name: 'Is this contract associated with a Dual-Eligible Special Needs Plan (D-SNP) that covers Medicaid benefits?',
            })
        ).toBeInTheDocument()
    })

    it('displays correct contract 438 attestation yes and no text and description', async () => {
        const contract = mockContractPackageDraft()
        if (!contract.draftRevision)
            throw new Error('Unexpected error: no draft revision')
        contract.draftRevision.formData = {
            ...contract.draftRevision.formData,
            statutoryRegulatoryAttestation: false,
            statutoryRegulatoryAttestationDescription: 'No compliance',
        }

        renderWithProviders(
            <ContractDetailsSummarySection
                contract={contract}
                isStateUser
                editNavigateTo="contract-details"
            />,
            {
                apolloProvider: defaultApolloMocks,
                featureFlags: { '438-attestation': true },
            }
        )
        await waitFor(() => {
            expect(
                screen.getByRole('definition', {
                    name: StatutoryRegulatoryAttestationQuestion,
                })
            ).toBeInTheDocument()
        })

        expect(
            screen.getByRole('definition', {
                name: 'Non-compliance description',
            })
        ).toBeInTheDocument()
        expect(
            await screen.findByText(StatutoryRegulatoryAttestation.NO)
        ).toBeInTheDocument()
        expect(await screen.findByText('No compliance')).toBeInTheDocument()
    })

    it('displays missing info error when contract is associated with DSNP field is null', async () => {
        const contract = mockContractPackageDraft()
        if (!contract.draftRevision)
            throw new Error('Unexpected error: no draftRevision')
        contract.draftRevision.formData = {
            ...contract.draftRevision.formData,
            federalAuthorities: ['STATE_PLAN'], // DSNP triggering fed authority
            dsnpContract: null,
        }

        renderWithProviders(
            <ContractDetailsSummarySection
                contract={contract}
                isStateUser
                editNavigateTo="contract-details"
                explainMissingData
            />,
            {
                apolloProvider: defaultApolloMocks,
                featureFlags: { dsnp: true },
            }
        )
        await screen.findAllByText('Contract details')

        expect(
            await screen.findByText(
                'Is this contract associated with a Dual-Eligible Special Needs Plan (D-SNP) that covers Medicaid benefits?'
            )
        ).toBeInTheDocument()
        const dsnpField = await screen.getByTestId('dsnp')
        expect(
            within(dsnpField).queryByText(/You must provide this information/)
        ).toBeInTheDocument()
    })

    it('displays correctly if the contract is associated with a DSNP', async () => {
        const contract = mockContractPackageDraft()
        if (!contract.draftRevision)
            throw new Error(' Unexpected error: no draftRevision')
        contract.draftRevision.formData = {
            ...contract.draftRevision.formData,
            dsnpContract: false,
        }

        renderWithProviders(
            <ContractDetailsSummarySection
                contract={contract}
                isStateUser
                editNavigateTo="contract-details"
                explainMissingData
            />,
            {
                apolloProvider: defaultApolloMocks,
                featureFlags: { dsnp: true },
            }
        )
        expect(
            await screen.findByText(
                'Is this contract associated with a Dual-Eligible Special Needs Plan (D-SNP) that covers Medicaid benefits?'
            )
        ).toBeInTheDocument()
    })

    it('hides the DSNP summary for CHIP-only contracts when chip automation is enabled', async () => {
        const contract = mockContractPackageDraft()
        if (!contract.draftRevision)
            throw new Error('Unexpected error: no draftRevision')
        contract.draftRevision.formData = {
            ...contract.draftRevision.formData,
            populationCovered: 'CHIP',
            federalAuthorities: ['STATE_PLAN'],
            dsnpContract: true,
        }

        renderWithProviders(
            <ContractDetailsSummarySection
                contract={contract}
                isStateUser
                editNavigateTo="contract-details"
            />,
            {
                apolloProvider: defaultApolloMocks,
                featureFlags: {
                    dsnp: true,
                    'chip-submission-automation': true,
                },
            }
        )

        await screen.findByRole('heading', {
            level: 2,
            name: 'Contract details',
        })

        expect(
            screen.queryByRole('definition', {
                name: 'Is this contract associated with a Dual-Eligible Special Needs Plan (D-SNP) that covers Medicaid benefits?',
            })
        ).not.toBeInTheDocument()
    })

    it('displays correct effective dates text for base contract', async () => {
        const contract = mockContractPackageDraft()
        if (!contract.draftRevision)
            throw new Error('Unexpected error: no draftRevision')
        contract.draftRevision.formData = {
            ...contract.draftRevision.formData,
            contractType: 'BASE',
        }

        renderWithProviders(
            <ContractDetailsSummarySection
                contract={contract}
                isStateUser
                explainMissingData
                editNavigateTo={'edit'}
            />,
            {
                apolloProvider: defaultApolloMocks,
            }
        )

        await waitFor(() => {
            expect(
                screen.getByText('Contract effective dates')
            ).toBeInTheDocument()
        })
    })

    it('displays correct effective dates text for contract amendment', async () => {
        renderWithProviders(
            <ContractDetailsSummarySection
                contract={mockContractPackageDraft()}
                editNavigateTo="/contract-details"
                isStateUser
            />,
            {
                apolloProvider: defaultApolloMocks,
            }
        )

        await waitFor(() => {
            expect(
                screen.getByText('Contract amendment effective dates')
            ).toBeInTheDocument()
        })
    })

    it('render supporting contract docs when they exist', async () => {
        const contract = mockContractPackageDraft()
        if (!contract.draftRevision)
            throw new Error('Unexpected error: no draftRevision')
        contract.draftRevision.formData = {
            ...contract.draftRevision.formData,
            contractDocuments: [
                {
                    s3URL: 's3://foo/bar/contract',
                    name: 'contract test 1',
                    sha256: 'fakesha',
                    dateAdded: new Date().toISOString(),
                },
            ],
            supportingDocuments: [
                {
                    s3URL: 's3://bucketname/key/test1',
                    name: 'supporting docs test 1',
                    sha256: 'fakesha',
                    dateAdded: new Date().toISOString(),
                },
                {
                    s3URL: 's3://bucketname/key/test2',
                    name: 'supporting docs test 2',
                    sha256: 'fakesha',
                    dateAdded: new Date().toISOString(),
                },
                {
                    s3URL: 's3://bucketname/key/test3',
                    name: 'supporting docs test 3',
                    sha256: 'fakesha',
                    dateAdded: new Date().toISOString(),
                },
            ],
        }

        renderWithProviders(
            <ContractDetailsSummarySection
                contract={contract}
                isStateUser
                editNavigateTo="/contract-details"
            />,
            {
                apolloProvider: defaultApolloMocks,
            }
        )

        await waitFor(() => {
            const contractDocsTable = screen.getByRole('table', {
                name: 'Contract',
            })

            const supportingDocsTable = screen.getByRole('table', {
                name: /Contract supporting documents/,
            })

            expect(contractDocsTable).toBeInTheDocument()

            expect(supportingDocsTable).toBeInTheDocument()

            // check row content
            expect(
                within(contractDocsTable).getByRole('row', {
                    name: /contract test 1/,
                })
            ).toBeInTheDocument()
            expect(
                within(supportingDocsTable).getByText('supporting docs test 1')
            ).toBeInTheDocument()
            expect(
                within(supportingDocsTable).getByText('supporting docs test 2')
            ).toBeInTheDocument()
            expect(
                within(supportingDocsTable).getByText('supporting docs test 3')
            ).toBeInTheDocument()

            // check correct category on supporting docs
            expect(
                within(supportingDocsTable).getAllByText('Contract-supporting')
            ).toHaveLength(3)
        })
    })

    it('does not render supporting contract documents table when no documents exist', async () => {
        renderWithProviders(
            <ContractDetailsSummarySection
                isStateUser
                contract={mockContractPackageDraft({
                    draftRevision: {
                        __typename: 'ContractRevision',
                        submitInfo: undefined,
                        unlockInfo: undefined,
                        id: '123',
                        contractID: 'test-abc-123',
                        createdAt: new Date().toISOString(),
                        updatedAt: new Date().toISOString(),
                        contractName: 'MCR-0005-alvhalfhdsalfdd',
                        formData: mockContractFormData({
                            supportingDocuments: [],
                        }),
                    },
                })}
            />,
            {
                apolloProvider: defaultApolloMocks,
            }
        )

        await waitFor(() => {
            expect(
                screen.queryByRole('table', {
                    name: /Contract supporting documents/,
                })
            ).toBeNull()
        })
    })

    it('does not render download all button when on previous submission', async () => {
        renderWithProviders(
            <ContractDetailsSummarySection
                contract={mockContractPackageDraft()}
                isStateUser
                editNavigateTo={'edit'}
            />,
            {
                apolloProvider: defaultApolloMocks,
            }
        )
        await waitFor(() => {
            expect(
                screen.queryByRole('button', {
                    name: 'Download all contract documents',
                })
            ).toBeNull()
        })
    })

    it('renders federal authorities for a medicaid contract', async () => {
        const contract = mockContractPackageDraft()
        if (contract.draftRevision) {
            contract.draftRevision.formData = {
                ...contract.draftRevision.formData,
                // Add all medicaid federal authorities, as if medicaid contract being unlocked
                federalAuthorities: [
                    'STATE_PLAN',
                    'WAIVER_1915B',
                    'WAIVER_1115',
                    'VOLUNTARY',
                    'BENCHMARK',
                    'TITLE_XXI',
                ],
            }
            renderWithProviders(
                <ContractDetailsSummarySection
                    contract={contract}
                    isStateUser
                    editNavigateTo="/contract-details"
                />,
                {
                    apolloProvider: defaultApolloMocks,
                }
            )
        }

        expect(
            await screen.findByText(
                'Title XXI Separate CHIP State Plan Authority'
            )
        ).toBeInTheDocument()
        expect(
            await screen.findByText('1115 Waiver Authority')
        ).toBeInTheDocument()
        expect(
            await screen.findByText('1932(a) State Plan Authority')
        ).toBeInTheDocument()
        expect(
            await screen.findByText('1937 Benchmark Authority')
        ).toBeInTheDocument()
    })

    it('renders federal authorities for a CHIP contract as expected, removing invalid authorities', async () => {
        const contract = mockContractPackageDraft()
        if (contract.draftRevision) {
            contract.draftRevision.formData = {
                ...contract.draftRevision.formData,
                populationCovered: 'CHIP',
                // Add all medicaid federal authorities, as if medicaid contract being unlocked
                federalAuthorities: [
                    'STATE_PLAN',
                    'WAIVER_1915B',
                    'WAIVER_1115',
                    'VOLUNTARY',
                    'BENCHMARK',
                    'TITLE_XXI',
                ],
            }
            renderWithProviders(
                <ContractDetailsSummarySection
                    contract={contract}
                    isStateUser
                    editNavigateTo="/contract-details"
                />,
                {
                    apolloProvider: defaultApolloMocks,
                }
            )
        }

        expect(
            await screen.findByText(
                'Title XXI Separate CHIP State Plan Authority'
            )
        ).toBeInTheDocument()
        expect(
            await screen.findByText('1115 Waiver Authority')
        ).toBeInTheDocument()
        expect(
            screen.queryByText('1932(a) State Plan Authority')
        ).not.toBeInTheDocument()
        expect(
            screen.queryByText('1937 Benchmark Authority')
        ).not.toBeInTheDocument()
    })

    it('renders inline error when bulk URL is unavailable', async () => {
        const contract = mockContractPackageSubmitted()
        //Removing pre-existing zip package
        contract.packageSubmissions[0].contractRevision.documentZipPackages =
            undefined
        renderWithProviders(
            <ContractDetailsSummarySection contract={contract} isStateUser />,
            {
                apolloProvider: defaultApolloMocks,
            }
        )

        await waitFor(() => {
            expect(
                screen.getByText('Contract document download is unavailable')
            ).toBeInTheDocument()
        })
    })

    describe('contract provisions', () => {
        it('renders provisions and MLR references for a medicaid amendment', async () => {
            renderWithProviders(
                <ContractDetailsSummarySection
                    contract={mockContractPackageDraft()}
                    isStateUser
                    editNavigateTo={'edit'}
                />,
                {
                    apolloProvider: defaultApolloMocks,
                }
            )

            await waitFor(() => {
                expect(
                    screen.getByText(
                        'Benefits provided by the managed care plans'
                    )
                ).toBeInTheDocument()
                const modifiedProvisions = screen.getByLabelText(
                    'This contract action includes new or modified provisions related to the following'
                )
                expect(
                    within(modifiedProvisions).getByText(
                        'Benefits provided by the managed care plans'
                    )
                ).toBeInTheDocument()
                expect(
                    within(modifiedProvisions).getByText(
                        'Pass-through payments in accordance with 42 CFR § 438.6(d)'
                    )
                ).toBeInTheDocument()

                expect(
                    within(modifiedProvisions).getByText(
                        /Risk-sharing strategy/
                    )
                ).toBeInTheDocument()
                expect(
                    within(modifiedProvisions).getByText(
                        'State directed payments in accordance with 42 CFR § 438.6(c)'
                    )
                ).toBeInTheDocument()

                expect(
                    within(modifiedProvisions).getByText(
                        'Medical loss ratio standards in accordance with 42 CFR § 438.8'
                    )
                ).toBeInTheDocument()
                expect(
                    within(modifiedProvisions).getByText(
                        'Network adequacy standards'
                    )
                ).toBeInTheDocument()
                expect(
                    within(modifiedProvisions).getByText(
                        'Enrollment/disenrollment process'
                    )
                ).toBeInTheDocument()
                expect(
                    within(modifiedProvisions).getByText(
                        /Non-risk payment arrangements/
                    )
                ).toBeInTheDocument()
            })

            const unmodifiedProvisions = screen.getByLabelText(
                'This contract action does NOT include new or modified provisions related to the following'
            )
            expect(
                within(unmodifiedProvisions).getByText(
                    'Geographic areas served by the managed care plans'
                )
            ).toBeInTheDocument()
            expect(
                within(unmodifiedProvisions).getByText(
                    'Payments to MCOs and PIHPs for enrollees that are a patient in an institution for mental disease in accordance with 42 CFR § 438.6(e)'
                )
            ).toBeInTheDocument()
            expect(
                within(unmodifiedProvisions).getByText(
                    'Incentive arrangements in accordance with 42 CFR § 438.6(b)(2)'
                )
            ).toBeInTheDocument()
            expect(
                within(unmodifiedProvisions).getByText(
                    'Grievance and appeal system'
                )
            ).toBeInTheDocument()

            expect(
                within(unmodifiedProvisions).getByText(
                    'Length of the contract period'
                )
            ).toBeInTheDocument()

            expect(
                within(unmodifiedProvisions).getByText(
                    'Other financial, payment, incentive or related contractual provisions'
                )
            ).toBeInTheDocument()
        })

        it('renders provisions and MLR references for a medicaid base contract', async () => {
            const contract = mockContractPackageDraft()
            if (contract.draftRevision) {
                contract.draftRevision.formData = {
                    ...contract.draftRevision.formData,
                    contractType: 'BASE',
                }
                renderWithProviders(
                    <ContractDetailsSummarySection
                        contract={contract}
                        isStateUser
                        editNavigateTo={'edit'}
                    />,
                    {
                        apolloProvider: defaultApolloMocks,
                    }
                )
            }
            await waitFor(() => {
                const modifiedProvisions = screen.getByLabelText(
                    'This contract action includes provisions related to the following'
                )
                expect(
                    within(modifiedProvisions).getByText(
                        'In Lieu-of Services and Settings (ILOSs) in accordance with 42 CFR § 438.3(e)(2)'
                    )
                ).toBeInTheDocument()
                expect(
                    within(modifiedProvisions).getByText(
                        'Pass-through payments in accordance with 42 CFR § 438.6(d)'
                    )
                ).toBeInTheDocument()

                expect(
                    within(modifiedProvisions).getByText(
                        /Risk-sharing strategy/
                    )
                ).toBeInTheDocument()
                expect(
                    within(modifiedProvisions).getByText(
                        'State directed payments in accordance with 42 CFR § 438.6(c)'
                    )
                ).toBeInTheDocument()

                const unmodifiedProvisions = screen.getByLabelText(
                    'This contract action does NOT include provisions related to the following'
                )
                expect(
                    within(unmodifiedProvisions).getByText(
                        'Payments to MCOs and PIHPs for enrollees that are a patient in an institution for mental disease in accordance with 42 CFR § 438.6(e)'
                    )
                ).toBeInTheDocument()
                expect(
                    within(unmodifiedProvisions).getByText(
                        'Incentive arrangements in accordance with 42 CFR § 438.6(b)(2)'
                    )
                ).toBeInTheDocument()
            })
        })

        it('renders provisions with correct MLR references for CHIP amendment', async () => {
            const contract = mockContractPackageDraft()
            if (contract.draftRevision) {
                contract.draftRevision.formData = {
                    ...contract.draftRevision.formData,
                    populationCovered: 'CHIP',
                }
                renderWithProviders(
                    <ContractDetailsSummarySection
                        contract={contract}
                        isStateUser
                        editNavigateTo={'edit'}
                    />,
                    {
                        apolloProvider: defaultApolloMocks,
                    }
                )
            }

            await waitFor(() => {
                expect(
                    screen.getByText(
                        'Benefits provided by the managed care plans'
                    )
                ).toBeInTheDocument()

                const modifiedProvisions = screen.getByLabelText(
                    'This contract action includes new or modified provisions related to the following'
                )
                expect(
                    within(modifiedProvisions).getByText(
                        'Benefits provided by the managed care plans'
                    )
                ).toBeInTheDocument()
                expect(
                    within(modifiedProvisions).getByText(
                        'Network adequacy standards 42 CFR § 457.1218'
                    )
                ).toBeInTheDocument()
                expect(
                    within(modifiedProvisions).getByText(
                        'Enrollment/disenrollment process 42 CFR § 457.1210 and 457.1212'
                    )
                ).toBeInTheDocument()
                expect(
                    within(modifiedProvisions).getByText(
                        'Non-risk payment arrangements 42 CFR 457.10 and 457.1201(c)'
                    )
                ).toBeInTheDocument()
            })

            const unmodifiedProvisions = screen.getByLabelText(
                'This contract action does NOT include new or modified provisions related to the following'
            )
            expect(
                within(unmodifiedProvisions).getByText(
                    'Grievance and appeal system 42 CFR § 457.1260'
                )
            ).toBeInTheDocument()

            expect(
                within(unmodifiedProvisions).getByText(
                    'Grievance and appeal system 42 CFR § 457.1260'
                )
            ).toBeInTheDocument()

            expect(
                within(unmodifiedProvisions).getByText(
                    'Length of the contract period'
                )
            ).toBeInTheDocument()

            // not a CHIP provision, even if saved from an unlock, it should not show up on summary page once population is CHIP
            expect(
                within(unmodifiedProvisions).queryByText(
                    'Other financial, payment, incentive or related contractual provisions'
                )
            ).toBeNull()
        })

        it('shows missing field error when provisions list is empty and section is in edit mode', async () => {
            const contract = mockContractPackageDraft()
            if (contract.draftRevision) {
                contract.draftRevision.formData = {
                    ...contract.draftRevision.formData,
                    inLieuServicesAndSettings: undefined,
                    modifiedBenefitsProvided: undefined,
                    modifiedGeoAreaServed: undefined,
                    modifiedMedicaidBeneficiaries: undefined,
                    modifiedRiskSharingStrategy: undefined,
                    modifiedIncentiveArrangements: undefined,
                    modifiedWitholdAgreements: undefined,
                    modifiedStateDirectedPayments: undefined,
                    modifiedPassThroughPayments: undefined,
                    modifiedPaymentsForMentalDiseaseInstitutions: undefined,
                    modifiedMedicalLossRatioStandards: undefined,
                    modifiedOtherFinancialPaymentIncentive: undefined,
                    modifiedEnrollmentProcess: undefined,
                    modifiedGrevienceAndAppeal: undefined,
                    modifiedNetworkAdequacyStandards: undefined,
                    modifiedLengthOfContract: undefined,
                    modifiedNonRiskPaymentArrangements: undefined,
                    statutoryRegulatoryAttestation: undefined,
                    statutoryRegulatoryAttestationDescription: undefined,
                }
                renderWithProviders(
                    <ContractDetailsSummarySection
                        contract={contract}
                        editNavigateTo="contract-details"
                        isStateUser
                        explainMissingData
                    />,
                    {
                        apolloProvider: defaultApolloMocks,
                    }
                )
            }

            await waitFor(() => {
                const modifiedProvisions = screen.getByLabelText(
                    'This contract action includes new or modified provisions related to the following'
                )
                expect(
                    within(modifiedProvisions).queryByText(
                        /You must provide this information/
                    )
                ).toBeInTheDocument()

                const unmodifiedProvisions = screen.getByLabelText(
                    'This contract action does NOT include new or modified provisions related to the following'
                )
                expect(
                    within(unmodifiedProvisions).queryByText(
                        /You must provide this information/
                    )
                ).toBeInTheDocument()
            })
        })

        it('shows missing field error when provisions list is incomplete and summary section is in edit mode', async () => {
            const contract = mockContractPackageDraft()
            if (contract.draftRevision) {
                contract.draftRevision.formData = {
                    ...contract.draftRevision.formData,
                    modifiedBenefitsProvided: false,
                    modifiedGrevienceAndAppeal: false,
                    modifiedNetworkAdequacyStandards: false,
                    modifiedLengthOfContract: null,
                    modifiedNonRiskPaymentArrangements: false,
                }

                renderWithProviders(
                    <ContractDetailsSummarySection
                        contract={contract}
                        isStateUser
                        editNavigateTo="contract-details"
                        explainMissingData
                    />,
                    {
                        apolloProvider: defaultApolloMocks,
                    }
                )
            }

            await waitFor(() => {
                const modifiedProvisions = screen.getByLabelText(
                    'This contract action includes new or modified provisions related to the following'
                )
                expect(
                    within(modifiedProvisions).queryByText(
                        /You must provide this information/
                    )
                ).toBeInTheDocument()

                const unmodifiedProvisions = screen.getByLabelText(
                    'This contract action does NOT include new or modified provisions related to the following'
                )
                expect(
                    within(unmodifiedProvisions).queryByText(
                        /You must provide this information/
                    )
                ).toBeInTheDocument()
            })
        })

        it('does not show missing field error when provisions list is incomplete and summary section is in view only mode', async () => {
            const contract = mockContractPackageDraft()
            if (!contract.draftRevision)
                throw new Error('Unexpected error: no draftRevision')
            contract.draftRevision.formData = {
                ...contract.draftRevision.formData,
                modifiedBenefitsProvided: false,
                modifiedGrevienceAndAppeal: false,
                modifiedNetworkAdequacyStandards: false,
                modifiedLengthOfContract: true,
                modifiedNonRiskPaymentArrangements: false,
            }

            renderWithProviders(
                <ContractDetailsSummarySection
                    contract={contract}
                    isStateUser
                    editNavigateTo={'edit'}
                />,
                {
                    apolloProvider: defaultApolloMocks,
                }
            )

            await waitFor(() => {
                const modifiedProvisions = screen.getByLabelText(
                    'This contract action includes new or modified provisions related to the following'
                )
                expect(
                    within(modifiedProvisions).queryByText(
                        /You must provide this information/
                    )
                ).toBeNull()

                const unmodifiedProvisions = screen.getByLabelText(
                    'This contract action does NOT include new or modified provisions related to the following'
                )
                expect(
                    within(unmodifiedProvisions).queryByText(
                        /You must provide this information/
                    )
                ).toBeNull()
            })
        })

        it('does not show missing field error for CHIP amendment when all provisions required are valid', async () => {
            const contract = mockContractPackageDraft()
            if (!contract.draftRevision)
                throw new Error('Unexpected error: no draftRevision')
            contract.draftRevision.formData = {
                ...contract.draftRevision.formData,
                modifiedBenefitsProvided: false,
                modifiedGeoAreaServed: false,
                modifiedMedicaidBeneficiaries: true,
                modifiedMedicalLossRatioStandards: false,
                modifiedOtherFinancialPaymentIncentive: false,
                modifiedEnrollmentProcess: false,
                modifiedGrevienceAndAppeal: false,
                modifiedNetworkAdequacyStandards: false,
                modifiedLengthOfContract: true,
                modifiedNonRiskPaymentArrangements: false,
            }

            renderWithProviders(
                <ContractDetailsSummarySection
                    contract={contract}
                    isStateUser
                    editNavigateTo="contract-details"
                />,
                {
                    apolloProvider: defaultApolloMocks,
                }
            )

            await waitFor(() => {
                const modifiedProvisions = screen.getByLabelText(
                    'This contract action includes new or modified provisions related to the following'
                )
                expect(
                    within(modifiedProvisions).queryByText(
                        /You must provide this information/
                    )
                ).toBeNull()

                const unmodifiedProvisions = screen.getByLabelText(
                    'This contract action does NOT include new or modified provisions related to the following'
                )
                expect(
                    within(unmodifiedProvisions).queryByText(
                        /You must provide this information/
                    )
                ).toBeNull()
            })
        })

        it('does not show missing field error for Medicaid amendment when all provisions required are valid', async () => {
            const contract = mockContractPackageDraft()
            if (!contract.draftRevision)
                throw new Error('Unexpected error: no draftRevision')
            contract.draftRevision.formData = {
                ...contract.draftRevision.formData,
                inLieuServicesAndSettings: true,
                modifiedBenefitsProvided: false,
                modifiedGeoAreaServed: false,
                modifiedMedicaidBeneficiaries: false,
                modifiedRiskSharingStrategy: false,
                modifiedIncentiveArrangements: false,
                modifiedWitholdAgreements: false,
                modifiedStateDirectedPayments: false,
                modifiedPassThroughPayments: false,
                modifiedPaymentsForMentalDiseaseInstitutions: false,
                modifiedMedicalLossRatioStandards: false,
                modifiedOtherFinancialPaymentIncentive: false,
                modifiedEnrollmentProcess: false,
                modifiedGrevienceAndAppeal: false,
                modifiedNetworkAdequacyStandards: false,
                modifiedLengthOfContract: false,
                modifiedNonRiskPaymentArrangements: false,
            }

            renderWithProviders(
                <ContractDetailsSummarySection
                    contract={contract}
                    isStateUser
                    editNavigateTo={'edit'}
                />,
                {
                    apolloProvider: defaultApolloMocks,
                }
            )

            await waitFor(() => {
                const modifiedProvisions = screen.getByLabelText(
                    'This contract action includes new or modified provisions related to the following'
                )
                expect(
                    within(modifiedProvisions).queryByText(
                        /You must provide this information/
                    )
                ).toBeNull()

                const unmodifiedProvisions = screen.getByLabelText(
                    'This contract action does NOT include new or modified provisions related to the following'
                )
                expect(
                    within(unmodifiedProvisions).queryByText(
                        /You must provide this information/
                    )
                ).toBeNull()
            })
        })
    })

    describe('Document zip package download link', () => {
        it('renders zip package link for a SUBMITTED submission as a State user', async () => {
            renderWithProviders(
                <ContractDetailsSummarySection
                    contract={{
                        ...mockContractPackageSubmitted(),
                        status: 'SUBMITTED',
                    }}
                    isStateUser={false}
                />,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({
                                statusCode: 200,
                                user: mockValidStateUser(),
                            }),
                        ],
                    },
                }
            )

            await waitFor(() => {
                expect(
                    screen.getByRole('heading', {
                        level: 2,
                        name: 'Contract details',
                    })
                ).toBeInTheDocument()
                expect(screen.queryByText('Edit')).not.toBeInTheDocument()
            })

            //Expect zip package links to load
            const link = await screen.findByTestId('zipDownloadLink')
            expect(link).toBeInTheDocument()
            expect(
                screen.getByText('Download contract documents (3 files)')
            ).toBeInTheDocument()
        })

        it('renders zip package link for a SUBMITTED submission as a CMS user', async () => {
            renderWithProviders(
                <ContractDetailsSummarySection
                    contract={{
                        ...mockContractPackageSubmitted(),
                        status: 'SUBMITTED',
                    }}
                    isStateUser={false}
                />,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({
                                statusCode: 200,
                                user: mockValidCMSUser(),
                            }),
                        ],
                    },
                }
            )

            await waitFor(() => {
                expect(
                    screen.getByRole('heading', {
                        level: 2,
                        name: 'Contract details',
                    })
                ).toBeInTheDocument()
                expect(screen.queryByText('Edit')).not.toBeInTheDocument()
            })

            //Expect zip package links to load
            const link = await screen.findByTestId('zipDownloadLink')
            expect(link).toBeInTheDocument()
            expect(
                screen.getByText('Download contract documents (3 files)')
            ).toBeInTheDocument()
        })

        it('renders zip package link for an UNLOCKED submission as a CMS user', async () => {
            const contract = mockContractPackageUnlockedWithUnlockedType()
            contract.packageSubmissions[0].contractRevision.documentZipPackages =
                [
                    {
                        id: 'zip-package-123',
                        s3URL: 's3://bucket-name/zips/contracts/key/contract-documents.zip',
                        sha256: 'sha123',
                        documentType: 'CONTRACT_DOCUMENTS',
                        createdAt: new Date('01/15/2024').toISOString(),
                        downloadUrl: s3DlUrl,
                    },
                ]
            renderWithProviders(
                <ContractDetailsSummarySection
                    contract={contract}
                    isStateUser={false}
                />,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({
                                statusCode: 200,
                                user: mockValidCMSUser(),
                            }),
                        ],
                    },
                }
            )

            await waitFor(() => {
                expect(
                    screen.getByRole('heading', {
                        level: 2,
                        name: 'Contract details',
                    })
                ).toBeInTheDocument()
                expect(screen.queryByText('Edit')).not.toBeInTheDocument()
            })

            //Expect zip package links to load
            const link = await screen.findByTestId('zipDownloadLink')
            expect(link).toBeInTheDocument()
            expect(
                screen.getByText('Download contract documents (1 file)')
            ).toBeInTheDocument()
        })
    })
})
