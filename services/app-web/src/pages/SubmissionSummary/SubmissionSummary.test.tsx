import { screen, waitFor, within } from '@testing-library/react'
import { RoutesRecord } from '@mc-review/constants'
import {
    fetchCurrentUserMock,
    fetchContractWithQuestionsMockSuccess,
    mockValidUser,
    mockValidStateUser,
    mockContractPackageSubmitted,
    mockContractPackageSubmittedWithQuestions,
    iterableCmsUsersMockData,
    mockValidCMSUser,
    mockContractPackageApproved,
    iterableAdminUsersMockData,
} from '@mc-review/mocks'
import { renderWithProviders } from '../../testHelpers'
import { SubmissionSummary } from './SubmissionSummary'
import { FetchContractRevisionDiffDocument } from '../../gen/gqlClient'
import { SubmissionSideNav } from '../SubmissionSideNav'
import { mockContractPackageUnlockedWithUnlockedType } from '@mc-review/mocks'
import { ReviewSubmit } from '../StateSubmission/HealthPlanSubmission/ReviewSubmit'
import { generatePath, Location, Route, Routes } from 'react-router-dom'
import { dayjs } from '@mc-review/dates'

describe('SubmissionSummary', () => {
    describe.each(iterableCmsUsersMockData)(
        '$userRole SubmissionSummary tests',
        ({ mockUser }) => {
            it('renders submission unlocked banner for CMS user', async () => {
                const contract = mockContractPackageUnlockedWithUnlockedType({
                    id: 'test-abc-123',
                    contractSubmissionType: 'HEALTH_PLAN',
                })

                renderWithProviders(
                    <Routes>
                        <Route element={<SubmissionSideNav />}>
                            <Route
                                path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                element={<SubmissionSummary />}
                            />
                        </Route>
                    </Routes>,
                    {
                        apolloProvider: {
                            mocks: [
                                fetchCurrentUserMock({
                                    user: mockUser(),
                                    statusCode: 200,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                            ],
                        },
                        routerProvider: {
                            route: '/submissions/health-plan/test-abc-123',
                        },
                        featureFlags: {},
                    }
                )
                await waitFor(() => {
                    expect(
                        screen.getByTestId('unlockedBanner')
                    ).toBeInTheDocument()
                    expect(screen.getByTestId('unlockedBanner')).toHaveClass(
                        'usa-alert--warning'
                    )
                    expect(
                        screen.getByTestId('unlockedBanner')
                    ).toHaveTextContent(
                        /on: (0?[1-9]|[12][0-9]|3[01])\/[0-9]+\/[0-9]+\s[0-9]+:[0-9]+[a-zA-Z]+ PT/i
                    )
                    expect(
                        screen.getByTestId('unlockedBanner')
                    ).toHaveTextContent('by: cms@example.com')
                    expect(
                        screen.getByTestId('unlockedBanner')
                    ).toHaveTextContent(
                        'Reason for unlock: unlocked for a test'
                    )
                })
            })

            it('pulls the right version of UNLOCKED data for CMS users', async () => {
                const contract = mockContractPackageUnlockedWithUnlockedType({
                    id: 'test-abc-123',
                    contractSubmissionType: 'HEALTH_PLAN',
                })

                renderWithProviders(
                    <Routes>
                        <Route element={<SubmissionSideNav />}>
                            <Route
                                path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                element={<SubmissionSummary />}
                            />
                        </Route>
                    </Routes>,
                    {
                        apolloProvider: {
                            mocks: [
                                fetchCurrentUserMock({
                                    statusCode: 200,
                                    user: mockUser(),
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract: {
                                        ...contract,
                                        id: 'test-abc-123',
                                    },
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract: {
                                        ...contract,
                                        id: 'test-abc-123',
                                    },
                                }),
                            ],
                        },
                        routerProvider: {
                            route: '/submissions/health-plan/test-abc-123',
                        },
                        featureFlags: {},
                    }
                )

                await waitFor(() => {
                    expect(
                        screen.getByRole('heading', {
                            level: 1,
                            name: 'Submission summary',
                        })
                    ).toBeInTheDocument()
                })

                const description = await screen.findByLabelText(
                    'Submission description'
                )
                expect(description).toHaveTextContent('An initial submission')
                const ratingPeriod = await screen.findByLabelText(
                    'Rating period of original rate certification'
                )
                expect(ratingPeriod).toHaveTextContent(
                    '01/01/2020 to 01/01/2021'
                )
            })

            it('displays the legacy shared rates across submissions UI for CMS users when unlocked', async () => {
                const contract = mockContractPackageUnlockedWithUnlockedType({
                    id: 'test-abc-123',
                    contractSubmissionType: 'HEALTH_PLAN',
                })

                renderWithProviders(
                    <Routes>
                        <Route element={<SubmissionSideNav />}>
                            <Route
                                path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                element={<SubmissionSummary />}
                            />
                        </Route>
                    </Routes>,
                    {
                        apolloProvider: {
                            mocks: [
                                fetchCurrentUserMock({
                                    statusCode: 200,
                                    user: mockUser(),
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                            ],
                        },
                        routerProvider: {
                            route: '/submissions/health-plan/test-abc-123',
                        },
                        featureFlags: {},
                    }
                )

                expect(await screen.findByText('SHARED')).toBeInTheDocument()
                expect(
                    await screen.findByText('Linked submissions')
                ).toBeInTheDocument()
            })

            it('renders add mccrs-id link for CMS user', async () => {
                const contract = mockContractPackageSubmittedWithQuestions(
                    'test-abc-123',
                    { contractSubmissionType: 'HEALTH_PLAN' }
                )

                renderWithProviders(
                    <Routes>
                        <Route element={<SubmissionSideNav />}>
                            <Route
                                path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                element={<SubmissionSummary />}
                            />
                        </Route>
                    </Routes>,
                    {
                        apolloProvider: {
                            mocks: [
                                fetchCurrentUserMock({
                                    statusCode: 200,
                                    user: mockUser(),
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                            ],
                        },
                        routerProvider: {
                            route: '/submissions/health-plan/test-abc-123',
                        },
                        featureFlags: {},
                    }
                )
                await waitFor(() => {
                    expect(
                        screen.getByText('Add MC-CRS record number')
                    ).toBeInTheDocument()
                })
            })

            it('renders edit mccrs-id link for CMS user when submission has a mccrs id', async () => {
                const contract = mockContractPackageSubmittedWithQuestions(
                    'test-abc-123',
                    {
                        mccrsID: '1234',
                        contractSubmissionType: 'HEALTH_PLAN',
                    }
                )
                renderWithProviders(
                    <Routes>
                        <Route element={<SubmissionSideNav />}>
                            <Route
                                path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                element={<SubmissionSummary />}
                            />
                        </Route>
                    </Routes>,
                    {
                        apolloProvider: {
                            mocks: [
                                fetchCurrentUserMock({
                                    user: mockUser(),
                                    statusCode: 200,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract: {
                                        ...contract,
                                        mccrsID: '3333',
                                    },
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                            ],
                        },
                        routerProvider: {
                            route: '/submissions/health-plan/test-abc-123',
                        },
                        featureFlags: {},
                    }
                )
                await waitFor(() => {
                    expect(
                        screen.queryByText('Add MC-CRS record number')
                    ).not.toBeInTheDocument()
                    expect(
                        screen.getByText('Edit MC-CRS number')
                    ).toBeInTheDocument()
                })
            })

            it('renders document download warning banner', async () => {
                const contract = mockContractPackageSubmitted({
                    id: 'test-abc-123',
                    contractSubmissionType: 'HEALTH_PLAN',
                })
                contract.packageSubmissions[0].contractRevision.documentZipPackages =
                    null
                renderWithProviders(
                    <Routes>
                        <Route element={<SubmissionSideNav />}>
                            <Route
                                path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                element={<SubmissionSummary />}
                            />
                        </Route>
                    </Routes>,
                    {
                        apolloProvider: {
                            mocks: [
                                fetchCurrentUserMock({
                                    user: mockUser(),
                                    statusCode: 200,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                            ],
                        },
                        routerProvider: {
                            route: '/submissions/health-plan/test-abc-123',
                        },
                        featureFlags: {},
                    }
                )

                await waitFor(() => {
                    expect(
                        screen.getByTestId('warning-alert')
                    ).toBeInTheDocument()
                    expect(screen.getByTestId('warning-alert')).toHaveClass(
                        'usa-alert--warning'
                    )
                    expect(
                        screen.getByTestId('warning-alert')
                    ).toHaveTextContent('Document download unavailable')
                })
            })

            it('renders back to dashboard link for CMS users', async () => {
                const contract = mockContractPackageUnlockedWithUnlockedType({
                    id: 'test-abc-123',
                    contractSubmissionType: 'HEALTH_PLAN',
                })

                renderWithProviders(
                    <Routes>
                        <Route element={<SubmissionSideNav />}>
                            <Route
                                path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                element={<SubmissionSummary />}
                            />
                        </Route>
                    </Routes>,
                    {
                        apolloProvider: {
                            mocks: [
                                fetchCurrentUserMock({
                                    user: mockUser(),
                                    statusCode: 200,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                            ],
                        },
                        routerProvider: {
                            route: '/submissions/health-plan/test-abc-123',
                        },
                        featureFlags: {},
                    }
                )

                expect(
                    await screen.findByRole('link', {
                        name: /Go to dashboard/,
                    })
                ).toBeInTheDocument()
            })

            it('renders the sidenav for CMS users', async () => {
                const contract = mockContractPackageSubmittedWithQuestions(
                    'test-abc-123',
                    { contractSubmissionType: 'HEALTH_PLAN' }
                )

                renderWithProviders(
                    <Routes>
                        <Route element={<SubmissionSideNav />}>
                            <Route
                                path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                element={<SubmissionSummary />}
                            />
                        </Route>
                    </Routes>,
                    {
                        apolloProvider: {
                            mocks: [
                                fetchCurrentUserMock({
                                    user: mockUser(),
                                    statusCode: 200,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                            ],
                        },
                        routerProvider: {
                            route: '/submissions/health-plan/test-abc-123',
                        },
                        featureFlags: {},
                    }
                )

                expect(
                    await screen.findByTestId('submission-side-nav')
                ).toBeInTheDocument()
            })

            it('renders incomplete submission UI on submitted submission', async () => {
                const contract = mockContractPackageSubmitted({
                    id: 'test-abc-123',
                    contractSubmissionType: 'HEALTH_PLAN',
                })
                contract.packageSubmissions[0].rateRevisions = []

                renderWithProviders(
                    <Routes>
                        <Route element={<SubmissionSideNav />}>
                            <Route
                                path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                element={<SubmissionSummary />}
                            />
                        </Route>
                    </Routes>,
                    {
                        apolloProvider: {
                            mocks: [
                                fetchCurrentUserMock({
                                    user: mockUser(),
                                    statusCode: 200,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                            ],
                        },
                        routerProvider: {
                            route: '/submissions/health-plan/test-abc-123',
                        },
                        featureFlags: {},
                    }
                )

                await waitFor(() => {
                    expect(
                        screen.getByTestId('error-alert')
                    ).toBeInTheDocument()
                    expect(
                        screen.getByText('Incomplete Submission')
                    ).toBeInTheDocument()

                    expect(
                        screen.getAllByText(
                            'You must unlock the submission so the state can add a rate certification.'
                        )
                    ).toHaveLength(2)
                })
            })

            describe('Submission package data display', () => {
                it('renders the OLD data for an unlocked submission for CMS user, ignoring unsubmitted changes from state user', async () => {
                    const contract =
                        mockContractPackageUnlockedWithUnlockedType({
                            id: 'test-abc-123',
                            contractSubmissionType: 'HEALTH_PLAN',
                            formData: {
                                submissionDescription: 'NEW_DESCRIPTION',
                            },
                        })
                    contract.packageSubmissions[0].contractRevision.formData.submissionDescription =
                        'OLD_DESCRIPTION'

                    renderWithProviders(
                        <Routes>
                            <Route element={<SubmissionSideNav />}>
                                <Route
                                    path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                    element={<SubmissionSummary />}
                                />
                            </Route>
                        </Routes>,
                        {
                            apolloProvider: {
                                mocks: [
                                    fetchCurrentUserMock({
                                        user: mockUser(),
                                        statusCode: 200,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract,
                                    }),
                                ],
                            },
                            routerProvider: {
                                route: '/submissions/health-plan/test-abc-123',
                            },
                            featureFlags: {},
                        }
                    )

                    expect(
                        await screen.findByText('OLD_DESCRIPTION')
                    ).toBeInTheDocument()
                    expect(
                        screen.queryByText('NEW_DESCRIPTION')
                    ).not.toBeInTheDocument()
                })
            })

            describe('CMS user unlock submission', () => {
                it('renders the unlock button', async () => {
                    const contract = mockContractPackageSubmittedWithQuestions(
                        'test-abc-123',
                        {
                            contractSubmissionType: 'HEALTH_PLAN',
                        }
                    )

                    renderWithProviders(
                        <Routes>
                            <Route element={<SubmissionSideNav />}>
                                <Route
                                    path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                    element={<SubmissionSummary />}
                                />
                            </Route>
                        </Routes>,
                        {
                            apolloProvider: {
                                mocks: [
                                    fetchCurrentUserMock({
                                        user: mockUser(),
                                        statusCode: 200,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract,
                                    }),
                                ],
                            },
                            routerProvider: {
                                route: '/submissions/health-plan/test-abc-123',
                            },
                            featureFlags: {
                                'undo-withdraw-submission': true,
                            },
                        }
                    )

                    expect(
                        await screen.findByRole('button', {
                            name: 'Unlock submission',
                        })
                    ).toBeInTheDocument()
                })

                it('renders the submission date correctly taking into account pacific time', async () => {
                    // an early morning ET submission date that will listed as initially submitted the day before
                    // 02/03/2025 2:01am ET
                    const earlyMorningET = dayjs()
                        .tz('America/New_York')
                        .year(2025)
                        .month(1)
                        .date(3)
                        .hour(2)
                        .minute(1)
                    const ptDateFormatted = '02/02/2025'

                    const contract =
                        mockContractPackageUnlockedWithUnlockedType({
                            id: 'test-abc-123',
                            initiallySubmittedAt: earlyMorningET.toISOString(),
                            contractSubmissionType: 'HEALTH_PLAN',
                        })

                    renderWithProviders(
                        <Routes>
                            <Route element={<SubmissionSideNav />}>
                                <Route
                                    path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                    element={<SubmissionSummary />}
                                />
                            </Route>
                        </Routes>,
                        {
                            apolloProvider: {
                                mocks: [
                                    fetchCurrentUserMock({
                                        user: mockUser(),
                                        statusCode: 200,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract,
                                    }),
                                ],
                            },
                            routerProvider: {
                                route: '/submissions/health-plan/test-abc-123',
                            },
                            featureFlags: {
                                'undo-withdraw-submission': true,
                            },
                        }
                    )

                    expect(
                        await screen.findByLabelText('Submission date')
                    ).toHaveTextContent(ptDateFormatted)
                })

                it('extracts the correct document dates from the submission and displays them in tables', async () => {
                    const contract = mockContractPackageSubmitted({
                        id: 'test-abc-123',
                        contractSubmissionType: 'HEALTH_PLAN',
                    })
                    renderWithProviders(
                        <Routes>
                            <Route element={<SubmissionSideNav />}>
                                <Route
                                    path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                    element={<SubmissionSummary />}
                                />
                            </Route>
                        </Routes>,
                        {
                            apolloProvider: {
                                mocks: [
                                    fetchCurrentUserMock({
                                        user: mockUser(),
                                        statusCode: 200,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract,
                                    }),
                                ],
                            },
                            routerProvider: {
                                route: '/submissions/health-plan/test-abc-123',
                            },
                            featureFlags: {
                                'undo-withdraw-submission': true,
                            },
                        }
                    )
                    await waitFor(() => {
                        const rows = screen.queryAllByRole('row')
                        expect(rows).toHaveLength(10)
                        expect(
                            within(rows[0]).getByText('Date added')
                        ).toBeInTheDocument()
                        // API returns UTC timezone, we display timestamped dates in PT timezone so 1 day before on these tests.
                        expect(
                            within(rows[1]).getByText('12/31/2023')
                        ).toBeInTheDocument()
                        expect(
                            within(rows[2]).getByText('Date added')
                        ).toBeInTheDocument()
                        expect(
                            within(rows[3]).getByText('01/14/2024')
                        ).toBeInTheDocument()
                        expect(
                            within(rows[4]).getByText('01/12/2024')
                        ).toBeInTheDocument()
                        expect(
                            within(rows[5]).getByText('Date added')
                        ).toBeInTheDocument()
                        expect(
                            within(rows[6]).getByText('12/31/2022')
                        ).toBeInTheDocument()
                        expect(
                            within(rows[7]).getByText('Date added')
                        ).toBeInTheDocument()
                        expect(
                            within(rows[8]).getByText('01/14/2023')
                        ).toBeInTheDocument()
                        expect(
                            within(rows[9]).getByText('01/14/2023')
                        ).toBeInTheDocument()
                    })
                })

                it('displays the undo unlock button for an unlocked submission', async () => {
                    const contract =
                        mockContractPackageUnlockedWithUnlockedType({
                            id: 'test-abc-123',
                            contractSubmissionType: 'HEALTH_PLAN',
                        })

                    renderWithProviders(
                        <Routes>
                            <Route element={<SubmissionSideNav />}>
                                <Route
                                    path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                    element={<SubmissionSummary />}
                                />
                            </Route>
                        </Routes>,
                        {
                            apolloProvider: {
                                mocks: [
                                    fetchCurrentUserMock({
                                        user: mockUser(),
                                        statusCode: 200,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract,
                                    }),
                                ],
                            },
                            routerProvider: {
                                route: '/submissions/health-plan/test-abc-123',
                            },
                            featureFlags: {
                                'undo-withdraw-submission': true,
                                'cms-user-undo-unlock': true,
                            },
                        }
                    )

                    await waitFor(() => {
                        expect(
                            screen.queryByRole('button', {
                                name: 'Unlock submission',
                            })
                        ).not.toBeInTheDocument()

                        expect(
                            screen.getByRole('button', {
                                name: 'Undo unlock',
                            })
                        ).toBeInTheDocument()

                        expect(
                            screen.queryByText(
                                'No action can be taken on this submission in its current status.'
                            )
                        ).not.toBeInTheDocument()
                    })
                })

                it('displays unlock banner with correct data for an unlocked submission', async () => {
                    renderWithProviders(
                        <Routes>
                            <Route
                                path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                element={<SubmissionSummary />}
                            />
                        </Routes>,
                        {
                            apolloProvider: {
                                mocks: [
                                    fetchCurrentUserMock({
                                        user: mockUser(),
                                        statusCode: 200,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract:
                                            mockContractPackageUnlockedWithUnlockedType(
                                                {
                                                    id: '15',
                                                    contractSubmissionType:
                                                        'HEALTH_PLAN',
                                                }
                                            ),
                                    }),
                                ],
                            },
                            routerProvider: {
                                route: '/submissions/health-plan/15',
                            },
                            featureFlags: {
                                'undo-withdraw-submission': true,
                            },
                        }
                    )

                    expect(
                        await screen.findByTestId('unlockedBanner')
                    ).toBeInTheDocument()
                    expect(
                        await screen.findByTestId('unlockedBanner')
                    ).toHaveClass('usa-alert--warning')
                    expect(
                        await screen.findByTestId('unlockedBanner')
                    ).toHaveTextContent(
                        /Unlocked on: (0?[1-9]|[12][0-9]|3[01])\/[0-9]+\/[0-9]+\s[0-9]+:[0-9]+[a-zA-Z]+ PT/i
                    )
                    expect(
                        await screen.findByTestId('unlockedBanner')
                    ).toHaveTextContent('Unlocked by: cms@example.com')
                    expect(
                        await screen.findByTestId('unlockedBanner')
                    ).toHaveTextContent(
                        'Reason for unlock: unlocked for a test'
                    )
                })

                it('does not render incomplete submission UI on unlocked submission', async () => {
                    const contract =
                        mockContractPackageUnlockedWithUnlockedType({
                            id: 'test-abc-123',
                            contractSubmissionType: 'HEALTH_PLAN',
                        })
                    contract.packageSubmissions[0].rateRevisions = []

                    renderWithProviders(
                        <Routes>
                            <Route element={<SubmissionSideNav />}>
                                <Route
                                    path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                    element={<SubmissionSummary />}
                                />
                            </Route>
                        </Routes>,
                        {
                            apolloProvider: {
                                mocks: [
                                    fetchCurrentUserMock({
                                        user: mockUser(),
                                        statusCode: 200,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract,
                                    }),
                                ],
                            },
                            routerProvider: {
                                route: '/submissions/health-plan/test-abc-123',
                            },
                            featureFlags: {
                                'undo-withdraw-submission': true,
                            },
                        }
                    )

                    await waitFor(() => {
                        expect(
                            screen.getByTestId('unlockedBanner')
                        ).toBeInTheDocument()
                        expect(
                            screen.getByTestId('unlockedBanner')
                        ).toHaveClass('usa-alert--warning')
                        expect(
                            screen.getByTestId('unlockedBanner')
                        ).toHaveTextContent(
                            /on: (0?[1-9]|[12][0-9]|3[01])\/[0-9]+\/[0-9]+\s[0-9]+:[0-9]+[a-zA-Z]+ PT/i
                        )
                        expect(
                            screen.getByTestId('unlockedBanner')
                        ).toHaveTextContent('by: cms@example.com')
                        expect(
                            screen.getByTestId('unlockedBanner')
                        ).toHaveTextContent(
                            'Reason for unlock: unlocked for a test'
                        )
                    })

                    expect(
                        screen.queryByRole('error-alert')
                    ).not.toBeInTheDocument()
                    expect(
                        screen.queryByRole('Incomplete Submission')
                    ).not.toBeInTheDocument()

                    expect(
                        screen.queryAllByText(
                            'You must unlock the submission so the state can add a rate certification.'
                        )
                    ).toHaveLength(0)
                })
            })

            describe('submission approval tests', () => {
                it('renders released to state button', async () => {
                    const contract = mockContractPackageSubmittedWithQuestions(
                        'test-abc-123',
                        {
                            contractSubmissionType: 'HEALTH_PLAN',
                        }
                    )
                    renderWithProviders(
                        <Routes>
                            <Route element={<SubmissionSideNav />}>
                                <Route
                                    path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                    element={<SubmissionSummary />}
                                />
                            </Route>
                        </Routes>,
                        {
                            apolloProvider: {
                                mocks: [
                                    fetchCurrentUserMock({
                                        user: mockUser(),
                                        statusCode: 200,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract,
                                    }),
                                ],
                            },
                            routerProvider: {
                                route: '/submissions/health-plan/test-abc-123',
                            },
                            featureFlags: {
                                'undo-withdraw-submission': true,
                            },
                        }
                    )

                    await waitFor(() => {
                        expect(
                            screen.getByTestId('submission-side-nav')
                        ).toBeInTheDocument()
                        expect(
                            screen.getByRole('heading', {
                                level: 1,
                                name: 'Submission summary',
                            })
                        ).toBeInTheDocument()
                    })

                    // expect submission released to state button to be on the screen
                    expect(
                        screen.queryByRole('link', {
                            name: 'Released to state',
                        })
                    ).toBeInTheDocument()

                    // expect unlock button
                    expect(
                        screen.getByRole('button', {
                            name: 'Unlock submission',
                        })
                    ).toHaveClass('usa-button')
                })
                it('does not render released to state link on unlocked submission', async () => {
                    const unlockedContract =
                        mockContractPackageUnlockedWithUnlockedType({
                            id: 'test-abc-123',
                            contractSubmissionType: 'HEALTH_PLAN',
                        })
                    renderWithProviders(
                        <Routes>
                            <Route element={<SubmissionSideNav />}>
                                <Route
                                    path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                    element={<SubmissionSummary />}
                                />
                            </Route>
                        </Routes>,
                        {
                            apolloProvider: {
                                mocks: [
                                    fetchCurrentUserMock({
                                        user: mockValidCMSUser(),
                                        statusCode: 200,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract: unlockedContract,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract: unlockedContract,
                                    }),
                                ],
                            },
                            routerProvider: {
                                route: '/submissions/health-plan/test-abc-123',
                            },
                            featureFlags: {
                                'undo-withdraw-submission': true,
                            },
                        }
                    )
                    await waitFor(() => {
                        expect(
                            screen.getByTestId('submission-side-nav')
                        ).toBeInTheDocument()
                        expect(
                            screen.getByRole('heading', {
                                level: 1,
                                name: 'Submission summary',
                            })
                        ).toBeInTheDocument()
                    })

                    // expect released to state link to not exist
                    expect(
                        screen.queryByRole('link', {
                            name: 'Released to state',
                        })
                    ).not.toBeInTheDocument()

                    // expect unlock button to be not on the page
                    expect(
                        screen.queryByRole('button', {
                            name: 'Unlock submission',
                        })
                    ).not.toBeInTheDocument()
                })

                it('does not render released to state button for an approved submission', async () => {
                    const contract = mockContractPackageSubmittedWithQuestions(
                        'test-abc-123',
                        {
                            contractSubmissionType: 'HEALTH_PLAN',
                        }
                    )
                    contract.reviewStatus = 'APPROVED'
                    contract.consolidatedStatus = 'APPROVED'
                    renderWithProviders(
                        <Routes>
                            <Route element={<SubmissionSideNav />}>
                                <Route
                                    path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                    element={<SubmissionSummary />}
                                />
                            </Route>
                        </Routes>,
                        {
                            apolloProvider: {
                                mocks: [
                                    fetchCurrentUserMock({
                                        user: mockValidCMSUser(),
                                        statusCode: 200,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract: contract,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract: contract,
                                    }),
                                ],
                            },
                            routerProvider: {
                                route: '/submissions/health-plan/test-abc-123',
                            },
                            featureFlags: {
                                'undo-withdraw-submission': true,
                            },
                        }
                    )
                    await waitFor(() => {
                        expect(
                            screen.getByTestId('submission-side-nav')
                        ).toBeInTheDocument()
                    })

                    // expect submission released to state link to not exist
                    expect(
                        screen.queryByRole('link', {
                            name: 'Released to state',
                        })
                    ).toBeNull()

                    // expect unlock button to be not on the page
                    expect(
                        screen.queryByRole('button', {
                            name: 'Unlock submission',
                        })
                    ).not.toBeInTheDocument()

                    expect(
                        screen.getByText(
                            'No action can be taken on this submission in its current status.'
                        )
                    ).toBeInTheDocument()
                })

                it('renders approval banner on approved submission', async () => {
                    const contract = mockContractPackageSubmittedWithQuestions(
                        'test-abc-123',
                        {
                            status: 'RESUBMITTED',
                            reviewStatus: 'APPROVED',
                            consolidatedStatus: 'APPROVED',
                            contractSubmissionType: 'HEALTH_PLAN',
                            reviewStatusActions: [
                                {
                                    __typename: 'ContractReviewStatusActions',
                                    dateApprovalReleasedToState: null,
                                    actionType: 'MARK_AS_APPROVED',
                                    contractID: 'test-abc-123',
                                    updatedAt: new Date().toISOString(),
                                    updatedBy: {
                                        __typename: 'UpdatedBy',
                                        email: 'cmsapprover@example.com',
                                        familyName: 'Smith',
                                        givenName: 'John',
                                        role: 'CMS_APPROVER_USER',
                                    },
                                    updatedReason: 'Some approval reason',
                                },
                            ],
                        }
                    )

                    renderWithProviders(
                        <Routes>
                            <Route element={<SubmissionSideNav />}>
                                <Route
                                    path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                    element={<SubmissionSummary />}
                                />
                            </Route>
                        </Routes>,
                        {
                            apolloProvider: {
                                mocks: [
                                    fetchCurrentUserMock({
                                        user: mockValidCMSUser(),
                                        statusCode: 200,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract,
                                    }),
                                ],
                            },
                            routerProvider: {
                                route: '/submissions/health-plan/test-abc-123',
                            },
                            featureFlags: {
                                'undo-withdraw-submission': true,
                            },
                        }
                    )

                    await waitFor(() => {
                        expect(
                            screen.getByTestId('submission-side-nav')
                        ).toBeInTheDocument()
                        expect(
                            screen.getByRole('heading', {
                                level: 1,
                                name: 'Submission summary',
                            })
                        ).toBeInTheDocument()
                        // expect submission approval banner to be on screen
                        expect(
                            screen.getByTestId('submissionApprovedBanner')
                        ).toBeInTheDocument()
                    })
                })

                it('does not render the unlock submission button for an approved contract', async () => {
                    const contract = mockContractPackageApproved({
                        contractSubmissionType: 'HEALTH_PLAN',
                    })
                    renderWithProviders(
                        <Routes>
                            <Route element={<SubmissionSideNav />}>
                                <Route
                                    path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                    element={<SubmissionSummary />}
                                />
                            </Route>
                        </Routes>,
                        {
                            apolloProvider: {
                                mocks: [
                                    fetchCurrentUserMock({
                                        user: mockValidCMSUser(),
                                        statusCode: 200,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract,
                                    }),
                                ],
                            },
                            routerProvider: {
                                route: '/submissions/health-plan/test-abc-123',
                            },
                            featureFlags: {
                                'undo-withdraw-submission': true,
                            },
                        }
                    )

                    await waitFor(() => {
                        expect(
                            screen.getByTestId('submission-side-nav')
                        ).toBeInTheDocument()
                        expect(
                            screen.getByRole('heading', {
                                level: 1,
                                name: 'Submission summary',
                            })
                        ).toBeInTheDocument()
                    })

                    const unlockBtn = screen.queryByRole('button', {
                        name: 'Unlock submission',
                    })
                    expect(unlockBtn).not.toBeInTheDocument()

                    expect(
                        screen.getByText(
                            'No action can be taken on this submission in its current status.'
                        )
                    ).toBeInTheDocument()
                })
            })

            describe('withdrawn submission tests', () => {
                it('renders withdrawn submission button', async () => {
                    const contract = mockContractPackageSubmittedWithQuestions(
                        'test-abc-123',
                        {
                            contractSubmissionType: 'HEALTH_PLAN',
                        }
                    )
                    renderWithProviders(
                        <Routes>
                            <Route element={<SubmissionSideNav />}>
                                <Route
                                    path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                    element={<SubmissionSummary />}
                                />
                            </Route>
                        </Routes>,
                        {
                            apolloProvider: {
                                mocks: [
                                    fetchCurrentUserMock({
                                        user: mockUser(),
                                        statusCode: 200,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract,
                                    }),
                                ],
                            },
                            routerProvider: {
                                route: '/submissions/health-plan/test-abc-123',
                            },
                            featureFlags: {
                                'withdraw-submission': true,
                                'undo-withdraw-submission': true,
                            },
                        }
                    )

                    await waitFor(() => {
                        expect(
                            screen.getByTestId('submission-side-nav')
                        ).toBeInTheDocument()
                        expect(
                            screen.getByRole('heading', {
                                level: 1,
                                name: 'Submission summary',
                            })
                        ).toBeInTheDocument()
                    })

                    // expect submission released to state button to be on the screen
                    expect(
                        screen.queryByRole('link', {
                            name: 'Released to state',
                        })
                    ).toBeInTheDocument()

                    // expect unlock button
                    expect(
                        screen.getByRole('button', {
                            name: 'Unlock submission',
                        })
                    ).toHaveClass('usa-button')

                    // expect withdraw button
                    expect(
                        screen.getByRole('button', {
                            name: 'Withdraw submission',
                        })
                    ).toHaveClass('usa-button')
                })

                it('render undo withdraw button for a withdrawn submission', async () => {
                    const contract = mockContractPackageSubmittedWithQuestions(
                        'test-abc-123',
                        {
                            contractSubmissionType: 'HEALTH_PLAN',
                        }
                    )
                    contract.reviewStatus = 'WITHDRAWN'
                    contract.consolidatedStatus = 'WITHDRAWN'
                    renderWithProviders(
                        <Routes>
                            <Route element={<SubmissionSideNav />}>
                                <Route
                                    path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                    element={<SubmissionSummary />}
                                />
                            </Route>
                        </Routes>,
                        {
                            apolloProvider: {
                                mocks: [
                                    fetchCurrentUserMock({
                                        user: mockValidCMSUser(),
                                        statusCode: 200,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract: contract,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract: contract,
                                    }),
                                ],
                            },
                            routerProvider: {
                                route: '/submissions/health-plan/test-abc-123',
                            },
                            featureFlags: {
                                'undo-withdraw-submission': true,
                            },
                        }
                    )
                    await waitFor(() => {
                        // expect submission released to state link to not exist
                        expect(
                            screen.queryByRole('link', {
                                name: 'Withdrawn submission',
                            })
                        ).toBeNull()

                        // expect unlock button to be not on the page
                        expect(
                            screen.queryByRole('button', {
                                name: 'Unlock submission',
                            })
                        ).not.toBeInTheDocument()

                        expect(
                            screen.queryByText(
                                'No action can be taken on this submission in its current status.'
                            )
                        ).not.toBeInTheDocument()

                        //Expect undo withdraw button to render
                        expect(
                            screen.queryByRole('button', {
                                name: 'Undo submission withdraw',
                            })
                        ).toBeInTheDocument()
                    })
                })
            })

            describe('undo withdrawal submission tests', () => {
                it('renders undo withdraw submission button', async () => {
                    const contract = mockContractPackageSubmittedWithQuestions(
                        'test-abc-123',
                        {
                            contractSubmissionType: 'HEALTH_PLAN',
                        }
                    )
                    contract.reviewStatus = 'WITHDRAWN'
                    contract.consolidatedStatus = 'WITHDRAWN'
                    renderWithProviders(
                        <Routes>
                            <Route element={<SubmissionSideNav />}>
                                <Route
                                    path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                    element={<SubmissionSummary />}
                                />
                            </Route>
                        </Routes>,
                        {
                            apolloProvider: {
                                mocks: [
                                    fetchCurrentUserMock({
                                        user: mockUser(),
                                        statusCode: 200,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract,
                                    }),
                                ],
                            },
                            routerProvider: {
                                route: '/submissions/health-plan/test-abc-123',
                            },
                            featureFlags: {
                                'withdraw-submission': true,
                                'undo-withdraw-submission': true,
                            },
                        }
                    )

                    await waitFor(() => {
                        expect(
                            screen.getByTestId('submission-side-nav')
                        ).toBeInTheDocument()
                        expect(
                            screen.getByRole('heading', {
                                level: 1,
                                name: 'Submission summary',
                            })
                        ).toBeInTheDocument()
                    })

                    // expect undo button
                    expect(
                        screen.getByRole('button', {
                            name: 'Undo submission withdraw',
                        })
                    ).toHaveClass('usa-button')
                })

                it('render withdraw and other action buttons for a submission thats withdraw has been undone', async () => {
                    const contract = mockContractPackageSubmittedWithQuestions(
                        'test-abc-123',
                        {
                            contractSubmissionType: 'HEALTH_PLAN',
                        }
                    )
                    contract.reviewStatus = 'UNDER_REVIEW'
                    contract.consolidatedStatus = 'RESUBMITTED'
                    renderWithProviders(
                        <Routes>
                            <Route element={<SubmissionSideNav />}>
                                <Route
                                    path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                    element={<SubmissionSummary />}
                                />
                            </Route>
                        </Routes>,
                        {
                            apolloProvider: {
                                mocks: [
                                    fetchCurrentUserMock({
                                        user: mockValidCMSUser(),
                                        statusCode: 200,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract: contract,
                                    }),
                                    fetchContractWithQuestionsMockSuccess({
                                        contract: contract,
                                    }),
                                ],
                            },
                            routerProvider: {
                                route: '/submissions/health-plan/test-abc-123',
                            },
                            featureFlags: {
                                'withdraw-submission': true,
                                'undo-withdraw-submission': true,
                            },
                        }
                    )
                    await waitFor(() => {
                        expect(
                            screen.getByTestId('submission-side-nav')
                        ).toBeInTheDocument()
                    })

                    // expect submission released to state button to be on the screen
                    expect(
                        screen.queryByRole('link', {
                            name: 'Released to state',
                        })
                    ).toBeInTheDocument()

                    // expect undo withdraw button
                    expect(
                        screen.getByRole('button', {
                            name: 'Withdraw submission',
                        })
                    ).toHaveClass('usa-button')

                    // expect unlock button
                    expect(
                        screen.getByRole('button', {
                            name: 'Unlock submission',
                        })
                    ).toHaveClass('usa-button')

                    // expect undow withdraw button to not exist
                    expect(
                        screen.queryByRole('link', {
                            name: 'Undo submission withdraw',
                        })
                    ).toBeNull()

                    //Expect undo withdraw button to not exist
                    expect(
                        screen.queryByRole('button', {
                            name: 'Undo submission withdraw',
                        })
                    ).not.toBeInTheDocument()
                })
            })

            it('renders undo unlock button for admin users on unlocked submissions', async () => {
                const contract = mockContractPackageUnlockedWithUnlockedType({
                    id: 'test-abc-123',
                    contractSubmissionType: 'HEALTH_PLAN',
                })

                renderWithProviders(
                    <Routes>
                        <Route element={<SubmissionSideNav />}>
                            <Route
                                path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                element={<SubmissionSummary />}
                            />
                        </Route>
                    </Routes>,
                    {
                        apolloProvider: {
                            mocks: [
                                fetchCurrentUserMock({
                                    user: mockValidUser({
                                        role: 'ADMIN_USER',
                                    }),
                                    statusCode: 200,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                            ],
                        },
                        routerProvider: {
                            route: '/submissions/health-plan/test-abc-123',
                        },
                        featureFlags: {},
                    }
                )

                await waitFor(() => {
                    expect(
                        screen.getByRole('button', {
                            name: 'Undo unlock',
                        })
                    ).toBeInTheDocument()
                })
            })

            it('renders undo unlock button for CMS users on an unlocked submissions', async () => {
                const contract = mockContractPackageUnlockedWithUnlockedType({
                    id: 'test-abc-123',
                    contractSubmissionType: 'HEALTH_PLAN',
                })

                renderWithProviders(
                    <Routes>
                        <Route element={<SubmissionSideNav />}>
                            <Route
                                path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                element={<SubmissionSummary />}
                            />
                        </Route>
                    </Routes>,
                    {
                        apolloProvider: {
                            mocks: [
                                fetchCurrentUserMock({
                                    user: mockValidCMSUser(),
                                    statusCode: 200,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                            ],
                        },
                        routerProvider: {
                            route: '/submissions/health-plan/test-abc-123',
                        },
                        featureFlags: {
                            'cms-user-undo-unlock': true,
                        },
                    }
                )

                await waitFor(() => {
                    expect(
                        screen.getByRole('button', {
                            name: 'Undo unlock',
                        })
                    ).toBeInTheDocument()
                })
            })

            it('renders undo submission approval button for admin users on approved submissions', async () => {
                const contract = mockContractPackageApproved({
                    id: 'test-abc-123',
                    contractSubmissionType: 'HEALTH_PLAN',
                })

                renderWithProviders(
                    <Routes>
                        <Route element={<SubmissionSideNav />}>
                            <Route
                                path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                element={<SubmissionSummary />}
                            />
                        </Route>
                    </Routes>,
                    {
                        apolloProvider: {
                            mocks: [
                                fetchCurrentUserMock({
                                    user: mockValidUser({
                                        role: 'ADMIN_USER',
                                    }),
                                    statusCode: 200,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                            ],
                        },
                        routerProvider: {
                            route: '/submissions/health-plan/test-abc-123',
                        },
                        featureFlags: {},
                    }
                )

                await waitFor(() => {
                    expect(
                        screen.getByRole('button', {
                            name: 'Undo submission approval',
                        })
                    ).toBeInTheDocument()
                })
            })

            it('does not render undo submission approval button for non-admin CMS users on approved submissions', async () => {
                const contract = mockContractPackageApproved({
                    id: 'test-abc-123',
                    contractSubmissionType: 'HEALTH_PLAN',
                })

                renderWithProviders(
                    <Routes>
                        <Route element={<SubmissionSideNav />}>
                            <Route
                                path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                element={<SubmissionSummary />}
                            />
                        </Route>
                    </Routes>,
                    {
                        apolloProvider: {
                            mocks: [
                                fetchCurrentUserMock({
                                    user: mockValidCMSUser(),
                                    statusCode: 200,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                            ],
                        },
                        routerProvider: {
                            route: '/submissions/health-plan/test-abc-123',
                        },
                        featureFlags: {},
                    }
                )

                await waitFor(() => {
                    expect(
                        screen.queryByRole('button', {
                            name: 'Undo submission approval',
                        })
                    ).not.toBeInTheDocument()
                })
            })

            it('renders status update banner on undo submission', async () => {
                const contract = mockContractPackageSubmittedWithQuestions(
                    'test-abc-123',
                    {
                        status: 'RESUBMITTED',
                        contractSubmissionType: 'HEALTH_PLAN',
                        reviewStatus: 'UNDER_REVIEW',
                        consolidatedStatus: 'RESUBMITTED',
                        reviewStatusActions: [
                            {
                                __typename: 'ContractReviewStatusActions',
                                dateApprovalReleasedToState: null,
                                actionType: 'UNDER_REVIEW',
                                contractID: 'test-abc-123',
                                updatedAt: new Date().toISOString(),
                                updatedBy: {
                                    __typename: 'UpdatedBy',
                                    email: 'cmsapprover@example.com',
                                    familyName: 'Smith',
                                    givenName: 'John',
                                    role: 'CMS_APPROVER_USER',
                                },
                                updatedReason: 'Some undo reason',
                            },
                            {
                                __typename: 'ContractReviewStatusActions',
                                dateApprovalReleasedToState: null,
                                actionType: 'WITHDRAW',
                                contractID: 'test-abc-123',
                                updatedAt: new Date().toISOString(),
                                updatedBy: {
                                    __typename: 'UpdatedBy',
                                    email: 'cmsapprover@example.com',
                                    familyName: 'Smith',
                                    givenName: 'John',
                                    role: 'CMS_APPROVER_USER',
                                },
                                updatedReason: 'Some undo reason',
                            },
                        ],
                    }
                )
                renderWithProviders(
                    <Routes>
                        <Route element={<SubmissionSideNav />}>
                            <Route
                                path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                element={<SubmissionSummary />}
                            />
                        </Route>
                    </Routes>,
                    {
                        apolloProvider: {
                            mocks: [
                                fetchCurrentUserMock({
                                    user: mockValidCMSUser(),
                                    statusCode: 200,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                            ],
                        },
                        routerProvider: {
                            route: '/submissions/health-plan/test-abc-123?showTempUndoWithdrawBanner=true',
                        },
                        featureFlags: {
                            'undo-withdraw-submission': true,
                        },
                    }
                )
                await waitFor(() => {
                    expect(screen.queryByRole('status')).toBeInTheDocument()
                })
                await waitFor(() => {
                    expect(
                        screen.getByTestId('submission-side-nav')
                    ).toBeInTheDocument()
                    expect(
                        screen.getByRole('heading', {
                            level: 1,
                            name: 'Submission summary',
                        })
                    ).toBeInTheDocument()
                    // expect status update banner to be on screen
                    expect(
                        screen.getByTestId('statusUpdatedBanner')
                    ).toBeInTheDocument()
                })
            })

            it('renders status update banner and clears the url flag on undo unlock', async () => {
                let testLocation: Location
                const contract = mockContractPackageSubmittedWithQuestions(
                    'test-abc-123',
                    { contractSubmissionType: 'HEALTH_PLAN' }
                )

                renderWithProviders(
                    <Routes>
                        <Route element={<SubmissionSideNav />}>
                            <Route
                                path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                element={<SubmissionSummary />}
                            />
                        </Route>
                    </Routes>,
                    {
                        apolloProvider: {
                            mocks: [
                                fetchCurrentUserMock({
                                    user: mockUser(),
                                    statusCode: 200,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                            ],
                        },
                        routerProvider: {
                            route: '/submissions/health-plan/test-abc-123?showTempUndoUnlockBanner=true',
                        },
                        location: (location) => (testLocation = location),
                    }
                )

                await waitFor(() => {
                    expect(
                        screen.getByTestId('statusUpdatedBanner')
                    ).toBeInTheDocument()
                    expect(
                        screen.getByRole('heading', {
                            level: 4,
                            name: /Status updated/,
                        })
                    ).toBeInTheDocument()
                })

                // flag is consumed once so the banner does not survive a refresh
                await waitFor(() => {
                    expect(testLocation.search).toBe('')
                })
            })

            it('does not render status update banner without the undo unlock url flag', async () => {
                const contract = mockContractPackageSubmittedWithQuestions(
                    'test-abc-123',
                    { contractSubmissionType: 'HEALTH_PLAN' }
                )

                renderWithProviders(
                    <Routes>
                        <Route element={<SubmissionSideNav />}>
                            <Route
                                path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                element={<SubmissionSummary />}
                            />
                        </Route>
                    </Routes>,
                    {
                        apolloProvider: {
                            mocks: [
                                fetchCurrentUserMock({
                                    user: mockUser(),
                                    statusCode: 200,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                            ],
                        },
                        routerProvider: {
                            route: '/submissions/health-plan/test-abc-123',
                        },
                    }
                )

                await waitFor(() => {
                    expect(
                        screen.getByRole('heading', {
                            level: 1,
                            name: 'Submission summary',
                        })
                    ).toBeInTheDocument()
                })
                expect(
                    screen.queryByTestId('statusUpdatedBanner')
                ).not.toBeInTheDocument()
            })
        }
    )

    describe('STATE_USER SubmissionSummary tests', () => {
        it('renders without errors', async () => {
            const contract = mockContractPackageSubmittedWithQuestions(
                'test-abc-123',
                { contractSubmissionType: 'HEALTH_PLAN' }
            )

            renderWithProviders(
                <Routes>
                    <Route element={<SubmissionSideNav />}>
                        <Route
                            path={RoutesRecord.SUBMISSIONS_SUMMARY}
                            element={<SubmissionSummary />}
                        />
                    </Route>
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({
                                statusCode: 200,
                            }),
                            fetchContractWithQuestionsMockSuccess({
                                contract,
                            }),
                            fetchContractWithQuestionsMockSuccess({
                                contract,
                            }),
                        ],
                    },
                    routerProvider: {
                        route: '/submissions/health-plan/test-abc-123',
                    },
                    featureFlags: {},
                }
            )
            expect(
                await screen.findByRole('heading', { name: 'Contract details' })
            ).toBeInTheDocument()
        })

        it('renders submission updated banner', async () => {
            const contract = mockContractPackageSubmitted({
                status: 'RESUBMITTED',
                contractSubmissionType: 'HEALTH_PLAN',
            })

            renderWithProviders(
                <Routes>
                    <Route element={<SubmissionSideNav />}>
                        <Route
                            path={RoutesRecord.SUBMISSIONS_SUMMARY}
                            element={<SubmissionSummary />}
                        />
                    </Route>
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({
                                statusCode: 200,
                            }),
                            fetchContractWithQuestionsMockSuccess({
                                contract,
                            }),
                            fetchContractWithQuestionsMockSuccess({
                                contract,
                            }),
                        ],
                    },
                    routerProvider: {
                        route: '/submissions/health-plan/test-abc-123',
                    },
                    featureFlags: {},
                }
            )

            expect(
                await screen.findByTestId('updatedSubmissionBanner')
            ).toBeInTheDocument()
            expect(
                await screen.findByTestId('updatedSubmissionBanner')
            ).toHaveClass('usa-alert--info')
            expect(
                await screen.findByTestId('updatedSubmissionBanner')
            ).toHaveTextContent(
                /Updated on: (0?[1-9]|[12][0-9]|3[01])\/[0-9]+\/[0-9]+\s[0-9]+:[0-9]+[a-zA-Z]+ PT/i
            )
            expect(
                await screen.findByTestId('updatedSubmissionBanner')
            ).toHaveTextContent('Submitted by: example@state.com')
            expect(
                await screen.findByTestId('updatedSubmissionBanner')
            ).toHaveTextContent('Changes made: contract submit')
        })

        it('does not render an add mccrs-id link for state user', async () => {
            const contract = mockContractPackageSubmittedWithQuestions(
                'test-abc-123',
                { contractSubmissionType: 'HEALTH_PLAN' }
            )

            renderWithProviders(
                <Routes>
                    <Route element={<SubmissionSideNav />}>
                        <Route
                            path={RoutesRecord.SUBMISSIONS_SUMMARY}
                            element={<SubmissionSummary />}
                        />
                    </Route>
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({
                                user: mockValidUser(),
                                statusCode: 200,
                            }),
                            fetchContractWithQuestionsMockSuccess({
                                contract,
                            }),
                            fetchContractWithQuestionsMockSuccess({
                                contract,
                            }),
                        ],
                    },
                    routerProvider: {
                        route: '/submissions/health-plan/test-abc-123',
                    },
                    featureFlags: {},
                }
            )
            await waitFor(() => {
                expect(
                    screen.queryByText('Add MC-CRS record number')
                ).not.toBeInTheDocument()
            })
        })

        it('redirects to review and submit page for State user', async () => {
            let testLocation: Location
            const contract = mockContractPackageUnlockedWithUnlockedType({
                id: 'test-abc-123',
                contractSubmissionType: 'HEALTH_PLAN',
            })

            renderWithProviders(
                <Routes>
                    <Route element={<SubmissionSideNav />}>
                        <Route
                            path={RoutesRecord.SUBMISSIONS_SUMMARY}
                            element={<SubmissionSummary />}
                        />
                    </Route>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_REVIEW_SUBMIT}
                        element={<ReviewSubmit />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({
                                user: mockValidUser(),
                                statusCode: 200,
                            }),
                            fetchContractWithQuestionsMockSuccess({
                                contract,
                            }),
                            fetchContractWithQuestionsMockSuccess({
                                contract,
                            }),
                        ],
                    },
                    routerProvider: {
                        route: '/submissions/health-plan/test-abc-123',
                    },
                    featureFlags: {},
                    location: (location) => (testLocation = location),
                }
            )
            await waitFor(() => {
                expect(testLocation.pathname).toBe(
                    generatePath(RoutesRecord.SUBMISSIONS_REVIEW_SUBMIT, {
                        id: 'test-abc-123',
                        contractSubmissionType: 'health-plan',
                    })
                )
            })
        })

        it('renders back to dashboard link for state users', async () => {
            const contract = mockContractPackageSubmittedWithQuestions(
                'test-abc-123',
                { contractSubmissionType: 'HEALTH_PLAN' }
            )

            renderWithProviders(
                <Routes>
                    <Route element={<SubmissionSideNav />}>
                        <Route
                            path={RoutesRecord.SUBMISSIONS_SUMMARY}
                            element={<SubmissionSummary />}
                        />
                    </Route>
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({
                                statusCode: 200,
                            }),
                            fetchContractWithQuestionsMockSuccess({
                                contract,
                            }),
                            fetchContractWithQuestionsMockSuccess({
                                contract,
                            }),
                        ],
                    },
                    routerProvider: {
                        route: '/submissions/health-plan/test-abc-123',
                    },
                    featureFlags: {},
                }
            )
            screen.debug()
            expect(
                await screen.findByRole('heading', {
                    name: 'Contract details',
                })
            ).toBeInTheDocument()
            expect(
                await screen.findByRole('link', {
                    name: /Go to state dashboard/,
                })
            ).toBeInTheDocument()
        })

        it('renders the sidenav for State users', async () => {
            const contract = mockContractPackageSubmittedWithQuestions(
                'test-abc-123',
                { contractSubmissionType: 'HEALTH_PLAN' }
            )

            renderWithProviders(
                <Routes>
                    <Route element={<SubmissionSideNav />}>
                        <Route
                            path={RoutesRecord.SUBMISSIONS_SUMMARY}
                            element={<SubmissionSummary />}
                        />
                    </Route>
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({
                                user: mockValidStateUser(),
                                statusCode: 200,
                            }),
                            fetchContractWithQuestionsMockSuccess({
                                contract,
                            }),
                            fetchContractWithQuestionsMockSuccess({
                                contract,
                            }),
                        ],
                    },
                    routerProvider: {
                        route: '/submissions/health-plan/test-abc-123',
                    },
                    featureFlags: {},
                }
            )

            expect(
                await screen.findByTestId('submission-side-nav')
            ).toBeInTheDocument()
        })

        it('renders incomplete submission UI on submitted submission', async () => {
            const contract = mockContractPackageSubmitted({
                id: 'test-abc-123',
                contractSubmissionType: 'HEALTH_PLAN',
            })
            contract.packageSubmissions[0].rateRevisions = []

            renderWithProviders(
                <Routes>
                    <Route element={<SubmissionSideNav />}>
                        <Route
                            path={RoutesRecord.SUBMISSIONS_SUMMARY}
                            element={<SubmissionSummary />}
                        />
                    </Route>
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({
                                user: mockValidStateUser(),
                                statusCode: 200,
                            }),
                            fetchContractWithQuestionsMockSuccess({
                                contract,
                            }),
                            fetchContractWithQuestionsMockSuccess({
                                contract,
                            }),
                        ],
                    },
                    routerProvider: {
                        route: '/submissions/health-plan/test-abc-123',
                    },
                    featureFlags: {},
                }
            )

            await waitFor(() => {
                expect(screen.getByTestId('error-alert')).toBeInTheDocument()
                expect(
                    screen.getByText('Incomplete Submission')
                ).toBeInTheDocument()

                expect(
                    screen.getByText(
                        'You must contact your CMS point of contact and request an unlock to complete the submission.'
                    )
                ).toBeInTheDocument()

                expect(
                    screen.getByText(
                        'You must contact your CMS point of contact and request an unlock.'
                    )
                ).toBeInTheDocument()
            })
        })

        it(`does not render released to state button`, async () => {
            const contract = mockContractPackageSubmittedWithQuestions(
                'test-abc-123',
                { contractSubmissionType: 'HEALTH_PLAN' }
            )
            renderWithProviders(
                <Routes>
                    <Route element={<SubmissionSideNav />}>
                        <Route
                            path={RoutesRecord.SUBMISSIONS_SUMMARY}
                            element={<SubmissionSummary />}
                        />
                    </Route>
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({
                                user: mockValidStateUser(),
                                statusCode: 200,
                            }),
                            fetchContractWithQuestionsMockSuccess({
                                contract,
                            }),
                            fetchContractWithQuestionsMockSuccess({
                                contract,
                            }),
                        ],
                    },
                    routerProvider: {
                        route: '/submissions/health-plan/test-abc-123',
                    },
                }
            )

            await waitFor(() => {
                expect(
                    screen.getByTestId('submission-side-nav')
                ).toBeInTheDocument()
                expect(
                    screen.getByRole('heading', {
                        level: 1,
                        name: 'Submission summary',
                    })
                ).toBeInTheDocument()
                expect(
                    screen.getByText('Submission description')
                ).toBeInTheDocument()
            })

            // expect submission released to state button to not exist
            expect(
                screen.queryByRole('link', { name: 'Released to state' })
            ).toBeNull()
        })

        it(`renders approval banner on approved submissions`, async () => {
            const contract = mockContractPackageSubmittedWithQuestions(
                'test-abc-123',
                {
                    status: 'RESUBMITTED',
                    contractSubmissionType: 'HEALTH_PLAN',
                    reviewStatus: 'APPROVED',
                    consolidatedStatus: 'APPROVED',
                    reviewStatusActions: [
                        {
                            __typename: 'ContractReviewStatusActions',
                            dateApprovalReleasedToState: null,
                            actionType: 'MARK_AS_APPROVED',
                            contractID: 'test-abc-123',
                            updatedAt: new Date().toISOString(),
                            updatedBy: {
                                __typename: 'UpdatedBy',
                                email: 'cmsapprover@example.com',
                                familyName: 'Smith',
                                givenName: 'John',
                                role: 'CMS_APPROVER_USER',
                            },
                            updatedReason: 'Some approval reason',
                        },
                    ],
                }
            )

            renderWithProviders(
                <Routes>
                    <Route element={<SubmissionSideNav />}>
                        <Route
                            path={RoutesRecord.SUBMISSIONS_SUMMARY}
                            element={<SubmissionSummary />}
                        />
                    </Route>
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({
                                user: mockValidStateUser(),
                                statusCode: 200,
                            }),
                            fetchContractWithQuestionsMockSuccess({
                                contract,
                            }),
                            fetchContractWithQuestionsMockSuccess({
                                contract,
                            }),
                        ],
                    },
                    routerProvider: {
                        route: '/submissions/health-plan/test-abc-123',
                    },
                }
            )

            await waitFor(() => {
                expect(
                    screen.getByTestId('submission-side-nav')
                ).toBeInTheDocument()
                expect(
                    screen.getByRole('heading', {
                        level: 1,
                        name: 'Submission summary',
                    })
                ).toBeInTheDocument()
            })

            // expect submission approval banner to be on screen
            expect(
                screen.getByTestId('submissionApprovedBanner')
            ).toBeInTheDocument()

            // expect submission updated banner to not be on screen.
            expect(screen.queryByTestId('updatedSubmissionBanner')).toBeNull()
        })

        it('renders ChipOnlySubmissionBanner and Not subject to review status tag for CHIP-only NOT_SUBJECT_TO_REVIEW submission', async () => {
            const contract = mockContractPackageSubmitted({
                id: 'test-abc-123',
                contractSubmissionType: 'HEALTH_PLAN',
                reviewStatus: 'NOT_SUBJECT_TO_REVIEW',
                consolidatedStatus: 'NOT_SUBJECT_TO_REVIEW',
            })
            contract.packageSubmissions[0].contractRevision.formData.populationCovered =
                'CHIP'

            renderWithProviders(
                <Routes>
                    <Route element={<SubmissionSideNav />}>
                        <Route
                            path={RoutesRecord.SUBMISSIONS_SUMMARY}
                            element={<SubmissionSummary />}
                        />
                    </Route>
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({
                                user: mockValidStateUser(),
                                statusCode: 200,
                            }),
                            fetchContractWithQuestionsMockSuccess({ contract }),
                            fetchContractWithQuestionsMockSuccess({ contract }),
                        ],
                    },
                    routerProvider: {
                        route: '/submissions/health-plan/test-abc-123',
                    },
                    featureFlags: {},
                }
            )

            expect(
                await screen.findByTestId('chipOnlySubmissionBanner')
            ).toBeInTheDocument()
            expect(
                screen.getByText(
                    /MCR-MN-0005-SNBC is not subject to DMCO review and validation/
                )
            ).toBeInTheDocument()
            expect(
                screen.getAllByText('Not subject to review').length
            ).toBeGreaterThan(0)
        })
    })

    describe.each(iterableAdminUsersMockData)(
        '$userRole submission tests',
        ({ userRole, mockUser }) => {
            it(`${userRole === 'ADMIN_USER' ? 'renders' : 'does not render'} released to state button`, async () => {
                const contract = mockContractPackageSubmittedWithQuestions(
                    'test-abc-123',
                    { contractSubmissionType: 'HEALTH_PLAN' }
                )
                renderWithProviders(
                    <Routes>
                        <Route element={<SubmissionSideNav />}>
                            <Route
                                path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                element={<SubmissionSummary />}
                            />
                        </Route>
                    </Routes>,
                    {
                        apolloProvider: {
                            mocks: [
                                fetchCurrentUserMock({
                                    user: mockUser(),
                                    statusCode: 200,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                            ],
                        },
                        routerProvider: {
                            route: '/submissions/health-plan/test-abc-123',
                        },
                    }
                )

                await waitFor(() => {
                    expect(
                        screen.getByTestId('submission-side-nav')
                    ).toBeInTheDocument()
                    expect(
                        screen.getByRole('heading', {
                            level: 1,
                            name: 'Submission summary',
                        })
                    ).toBeInTheDocument()
                    expect(
                        screen.getByText('Submission description')
                    ).toBeInTheDocument()
                })

                if (userRole === 'ADMIN_USER') {
                    expect(
                        screen.getByRole('link', { name: 'Released to state' })
                    ).toBeInTheDocument()
                } else {
                    expect(
                        screen.queryByRole('link', {
                            name: 'Released to state',
                        })
                    ).toBeNull()
                }
            })

            it(`renders approval banner on approved submissions`, async () => {
                const contract = mockContractPackageSubmittedWithQuestions(
                    'test-abc-123',
                    {
                        status: 'RESUBMITTED',
                        contractSubmissionType: 'HEALTH_PLAN',
                        reviewStatus: 'APPROVED',
                        consolidatedStatus: 'APPROVED',
                        reviewStatusActions: [
                            {
                                __typename: 'ContractReviewStatusActions',
                                dateApprovalReleasedToState: null,
                                actionType: 'MARK_AS_APPROVED',
                                contractID: 'test-abc-123',
                                updatedAt: new Date().toISOString(),
                                updatedBy: {
                                    __typename: 'UpdatedBy',
                                    email: 'cmsapprover@example.com',
                                    familyName: 'Smith',
                                    givenName: 'John',
                                    role: 'CMS_APPROVER_USER',
                                },
                                updatedReason: 'Some approval reason',
                            },
                        ],
                    }
                )

                renderWithProviders(
                    <Routes>
                        <Route element={<SubmissionSideNav />}>
                            <Route
                                path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                element={<SubmissionSummary />}
                            />
                        </Route>
                    </Routes>,
                    {
                        apolloProvider: {
                            mocks: [
                                fetchCurrentUserMock({
                                    user: mockUser(),
                                    statusCode: 200,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                            ],
                        },
                        routerProvider: {
                            route: '/submissions/health-plan/test-abc-123',
                        },
                    }
                )

                await waitFor(() => {
                    expect(
                        screen.getByTestId('submission-side-nav')
                    ).toBeInTheDocument()
                    expect(
                        screen.getByRole('heading', {
                            level: 1,
                            name: 'Submission summary',
                        })
                    ).toBeInTheDocument()
                })

                // expect submission approval banner to be on screen
                expect(
                    screen.getByTestId('submissionApprovedBanner')
                ).toBeInTheDocument()

                // expect submission updated banner to not be on screen.
                expect(
                    screen.queryByTestId('updatedSubmissionBanner')
                ).toBeNull()
            })

            it('renders incomplete submission UI on submitted submission', async () => {
                const contract = mockContractPackageSubmitted({
                    id: 'test-abc-123',
                    contractSubmissionType: 'HEALTH_PLAN',
                })
                contract.packageSubmissions[0].rateRevisions = []

                renderWithProviders(
                    <Routes>
                        <Route element={<SubmissionSideNav />}>
                            <Route
                                path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                element={<SubmissionSummary />}
                            />
                        </Route>
                    </Routes>,
                    {
                        apolloProvider: {
                            mocks: [
                                fetchCurrentUserMock({
                                    user: mockUser(),
                                    statusCode: 200,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                            ],
                        },
                        routerProvider: {
                            route: '/submissions/health-plan/test-abc-123',
                        },
                        featureFlags: {},
                    }
                )

                await waitFor(() => {
                    expect(
                        screen.getByTestId('error-alert')
                    ).toBeInTheDocument()
                    expect(
                        screen.getByText('Incomplete Submission')
                    ).toBeInTheDocument()

                    expect(
                        screen.getAllByText(
                            'CMS must unlock the submission so the state can add a rate certification.'
                        )
                    ).toHaveLength(2)
                })
            })

            it('does not render incomplete submission UI on unlocked submission', async () => {
                const contract = mockContractPackageUnlockedWithUnlockedType({
                    id: 'test-abc-123',
                    contractSubmissionType: 'HEALTH_PLAN',
                })
                contract.packageSubmissions[0].rateRevisions = []

                renderWithProviders(
                    <Routes>
                        <Route element={<SubmissionSideNav />}>
                            <Route
                                path={RoutesRecord.SUBMISSIONS_SUMMARY}
                                element={<SubmissionSummary />}
                            />
                        </Route>
                    </Routes>,
                    {
                        apolloProvider: {
                            mocks: [
                                fetchCurrentUserMock({
                                    user: mockUser(),
                                    statusCode: 200,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                                fetchContractWithQuestionsMockSuccess({
                                    contract,
                                }),
                            ],
                        },
                        routerProvider: {
                            route: '/submissions/health-plan/test-abc-123',
                        },
                        featureFlags: {},
                    }
                )

                await waitFor(() => {
                    expect(
                        screen.getByTestId('unlockedBanner')
                    ).toBeInTheDocument()
                })

                expect(
                    screen.queryByRole('error-alert')
                ).not.toBeInTheDocument()
                expect(
                    screen.queryByRole('Incomplete Submission')
                ).not.toBeInTheDocument()

                expect(
                    screen.queryAllByText(
                        'CMS must unlock the submission so the state can add a rate certification.'
                    )
                ).toHaveLength(0)
            })
        }
    )
    describe('revision history change tags', () => {
        const resubmittedContract = () => {
            const contract =
                mockContractPackageSubmittedWithQuestions('test-abc-123')
            contract.status = 'RESUBMITTED'
            contract.consolidatedStatus = 'RESUBMITTED'
            contract.packageSubmissions[0].contractRevision.formData.stateContacts =
                [
                    {
                        givenName: null,
                        familyName: null,
                        suffix: null,
                        __typename: 'StateContact',
                        name: 'Test Person',
                        titleRole: 'Title',
                        email: 'test@example.com',
                    },
                ]
            // tags only display when a prior submission exists to diff against
            contract.packageSubmissions = [
                contract.packageSubmissions[0],
                contract.packageSubmissions[0],
            ]
            return contract
        }

        const fetchContractRevisionDiffMock = () => ({
            request: {
                query: FetchContractRevisionDiffDocument,
                variables: { input: { contractID: 'test-abc-123' } },
            },
            result: {
                data: {
                    fetchContract: {
                        __typename: 'FetchContractPayload' as const,
                        contract: {
                            __typename: 'Contract' as const,
                            id: 'test-abc-123',
                            revisionDiff: {
                                __typename: 'RevisionDiff' as const,
                                olderRevisionID: 'older-rev',
                                newerRevisionID: 'newer-rev',
                                olderSubmittedAt: '2024-01-01T00:00:00.000Z',
                                newerSubmittedAt: '2024-02-01T00:00:00.000Z',
                                fieldChanges: [
                                    {
                                        __typename:
                                            'RevisionDiffFieldChange' as const,
                                        fieldPath: 'submissionDescription',
                                        oldValue: {
                                            __typename:
                                                'RevisionDiffFieldValue' as const,
                                            valueType: 'STRING' as const,
                                            value: 'An old description',
                                        },
                                        newValue: {
                                            __typename:
                                                'RevisionDiffFieldValue' as const,
                                            valueType: 'STRING' as const,
                                            value: 'A new description',
                                        },
                                    },
                                    {
                                        __typename:
                                            'RevisionDiffFieldChange' as const,
                                        fieldPath: 'riskBasedContract',
                                        oldValue: null,
                                        newValue: {
                                            __typename:
                                                'RevisionDiffFieldValue' as const,
                                            valueType: 'BOOLEAN' as const,
                                            value: true,
                                        },
                                    },
                                ],
                                stateContactChanges: [
                                    {
                                        __typename:
                                            'RevisionDiffStateContactChange' as const,
                                        changeType: 'UPDATED' as const,
                                        index: 0,
                                        current: {
                                            __typename: 'StateContact' as const,
                                            name: 'Test Person',
                                            titleRole: 'Title',
                                            email: 'test@example.com',
                                        },
                                    },
                                ],
                                documentChanges: {
                                    __typename:
                                        'RevisionDiffDocumentChanges' as const,
                                    totalAdded: 0,
                                    totalRemoved: 0,
                                    contractDocuments: {
                                        __typename:
                                            'RevisionDiffDocumentListChanges' as const,
                                        added: [],
                                        removed: [],
                                    },
                                    contractSupportingDocuments: {
                                        __typename:
                                            'RevisionDiffDocumentListChanges' as const,
                                        added: [],
                                        removed: [],
                                    },
                                    ratesDocuments: [],
                                },
                                rateChanges: {
                                    __typename:
                                        'RevisionDiffRateChanges' as const,
                                    added: [],
                                    removed: [],
                                    revised: [],
                                },
                            },
                        },
                    },
                },
            },
        })

        const renderSummary = (
            flagOn: boolean,
            user:
                | ReturnType<typeof mockValidCMSUser>
                | ReturnType<typeof mockValidStateUser> = mockValidCMSUser()
        ) => {
            const contract = resubmittedContract()
            return renderWithProviders(
                <Routes>
                    <Route element={<SubmissionSideNav />}>
                        <Route
                            path={RoutesRecord.SUBMISSIONS_SUMMARY}
                            element={<SubmissionSummary />}
                        />
                    </Route>
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({
                                user,
                                statusCode: 200,
                            }),
                            fetchContractWithQuestionsMockSuccess({
                                contract,
                            }),
                            fetchContractWithQuestionsMockSuccess({
                                contract,
                            }),
                            fetchContractRevisionDiffMock(),
                        ],
                    },
                    routerProvider: {
                        route: '/submissions/health-plan/test-abc-123',
                    },
                    featureFlags: {
                        'revision-history-enhancements': flagOn,
                    },
                }
            )
        }

        it('displays UPDATED and NEW tags on the latest resubmission when the flag is on', async () => {
            renderSummary(true)

            const description = await screen.findByTestId(
                'submissionDescription'
            )
            await waitFor(() => {
                expect(
                    within(description).getByText('UPDATED')
                ).toBeInTheDocument()
            })
            expect(
                within(screen.getByTestId('riskBasedContract')).getByText('NEW')
            ).toBeInTheDocument()
            expect(
                within(screen.getByTestId('statecontact_0')).getByText(
                    'UPDATED'
                )
            ).toBeInTheDocument()
        })

        it('displays no change tags when the flag is off', async () => {
            renderSummary(false)

            await screen.findByTestId('submissionDescription')
            expect(screen.queryAllByText('UPDATED')).toHaveLength(0)
        })

        it('displays no change tags for state users', async () => {
            renderSummary(true, mockValidStateUser())

            await screen.findByTestId('submissionDescription')
            expect(screen.queryAllByText('UPDATED')).toHaveLength(0)
        })
    })

    it('renders attestations section without edit link for base contract when flag is on', async () => {
        const contract = mockContractPackageSubmitted({
            id: 'test-abc-123',
            contractSubmissionType: 'HEALTH_PLAN',
        })
        const formData =
            contract.packageSubmissions[0].contractRevision.formData
        formData.contractType = 'BASE'
        formData.procurementAttestation = true

        renderWithProviders(
            <Routes>
                <Route element={<SubmissionSideNav />}>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_SUMMARY}
                        element={<SubmissionSummary />}
                    />
                </Route>
            </Routes>,
            {
                apolloProvider: {
                    mocks: [
                        fetchCurrentUserMock({
                            user: mockValidCMSUser(),
                            statusCode: 200,
                        }),
                        fetchContractWithQuestionsMockSuccess({ contract }),
                        fetchContractWithQuestionsMockSuccess({ contract }),
                    ],
                },
                routerProvider: {
                    route: '/submissions/health-plan/test-abc-123',
                },
                featureFlags: { 'procurement-attestation': true },
            }
        )

        expect(
            await screen.findByRole('heading', { name: 'Attestations' })
        ).toBeInTheDocument()
        expect(
            screen.getByText(/The state has attested that the procurement/)
        ).toBeInTheDocument()
        expect(
            screen.queryByRole('link', { name: 'Edit Attestations' })
        ).not.toBeInTheDocument()
    })

    it('does not render attestations section for submitted base contract without an attestation', async () => {
        const contract = mockContractPackageSubmitted({
            id: 'test-abc-123',
            contractSubmissionType: 'HEALTH_PLAN',
        })
        contract.packageSubmissions[0].contractRevision.formData.contractType =
            'BASE'

        renderWithProviders(
            <Routes>
                <Route element={<SubmissionSideNav />}>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_SUMMARY}
                        element={<SubmissionSummary />}
                    />
                </Route>
            </Routes>,
            {
                apolloProvider: {
                    mocks: [
                        fetchCurrentUserMock({
                            user: mockValidCMSUser(),
                            statusCode: 200,
                        }),
                        fetchContractWithQuestionsMockSuccess({ contract }),
                        fetchContractWithQuestionsMockSuccess({ contract }),
                    ],
                },
                routerProvider: {
                    route: '/submissions/health-plan/test-abc-123',
                },
                featureFlags: { 'procurement-attestation': true },
            }
        )

        expect(
            await screen.findByRole('heading', { name: 'State contacts' })
        ).toBeInTheDocument()
        expect(
            screen.queryByRole('heading', { name: 'Attestations' })
        ).not.toBeInTheDocument()
    })
    describe('submission success banner', () => {
        it('renders the success banner and clears the url flag after an initial submit', async () => {
            let testLocation: Location
            const contract = mockContractPackageSubmittedWithQuestions(
                'test-abc-123',
                { contractSubmissionType: 'HEALTH_PLAN' }
            )

            renderWithProviders(
                <Routes>
                    <Route element={<SubmissionSideNav />}>
                        <Route
                            path={RoutesRecord.SUBMISSIONS_SUMMARY}
                            element={<SubmissionSummary />}
                        />
                    </Route>
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({
                                user: mockValidStateUser(),
                                statusCode: 200,
                            }),
                            fetchContractWithQuestionsMockSuccess({
                                contract,
                            }),
                            fetchContractWithQuestionsMockSuccess({
                                contract,
                            }),
                        ],
                    },
                    routerProvider: {
                        route: '/submissions/health-plan/test-abc-123?showTempSubmissionSuccessBanner=true',
                    },
                    location: (location) => (testLocation = location),
                }
            )

            const banner = await screen.findByTestId('submissionSuccessBanner')
            expect(
                within(banner).getByRole('heading', {
                    level: 4,
                    name: /was sent to CMS/,
                })
            ).toBeInTheDocument()
            expect(
                within(banner).getByText(
                    'To make edits, ask your DMCO lead analyst to unlock your submission.'
                )
            ).toBeInTheDocument()

            // flag is consumed once so the banner does not survive a refresh
            await waitFor(() => {
                expect(testLocation.search).toBe('')
            })
        })

        it('does not render the success banner without the url flag', async () => {
            const contract = mockContractPackageSubmittedWithQuestions(
                'test-abc-123',
                { contractSubmissionType: 'HEALTH_PLAN' }
            )

            renderWithProviders(
                <Routes>
                    <Route element={<SubmissionSideNav />}>
                        <Route
                            path={RoutesRecord.SUBMISSIONS_SUMMARY}
                            element={<SubmissionSummary />}
                        />
                    </Route>
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({
                                user: mockValidStateUser(),
                                statusCode: 200,
                            }),
                            fetchContractWithQuestionsMockSuccess({
                                contract,
                            }),
                            fetchContractWithQuestionsMockSuccess({
                                contract,
                            }),
                        ],
                    },
                    routerProvider: {
                        route: '/submissions/health-plan/test-abc-123',
                    },
                }
            )

            await waitFor(() => {
                expect(
                    screen.getByRole('heading', {
                        level: 1,
                        name: 'Submission summary',
                    })
                ).toBeInTheDocument()
            })
            expect(
                screen.queryByTestId('submissionSuccessBanner')
            ).not.toBeInTheDocument()
        })
    })
})
