import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { RateDetails } from './RateDetails'
import { InMemoryCache } from '@apollo/client'

import {
    TEST_DOC_FILE,
    TEST_PDF_FILE,
    TEST_PNG_FILE,
    dragAndDrop,
    renderWithProviders,
    testS3Client,
    writeCompleteQuery,
} from '../../../../testHelpers'
import {
    fetchCurrentUserMock,
    fetchContractMockSuccess,
    updateDraftContractRatesMockSuccess,
    mockContractWithLinkedRateDraft,
    mockContractPackageDraft,
    rateDataMock,
    rateRevisionDataMock,
    draftRateDataMock,
    fetchDraftRateMockSuccess,
    fetchRateMockSuccess,
    mockWithdrawnRates,
    mockContractPackageUnlockedWithUnlockedType,
    indexRatesStrippedMockSuccess,
    strippedRateDataMock,
} from '@mc-review/mocks'
import { Route, Routes, Location } from 'react-router-dom'
import { RoutesRecord } from '@mc-review/constants'
import userEvent from '@testing-library/user-event'
import {
    clickAddNewRate,
    fillOutFirstRate,
    rateCertifications,
    clickRemoveIndexRate,
    fillOutIndexRate,
} from '../../../../testHelpers/jestRateHelpers'
import {
    FetchContractDocument,
    RateStripped,
    UpdateDraftContractRatesDocument,
} from '../../../../gen/gqlClient'

describe('RateDetails', () => {
    // BRING THESE TESTS BACK WHEN WE RE-p IMPLEMENT SINGLE RATE EDIT

    describe.skip('handles edit  of a single rate', () => {
        it('renders without errors', async () => {
            const rateID = 'test-abc-123'
            renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.RATE_EDIT}
                        element={<RateDetails type="SINGLE" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchDraftRateMockSuccess({ id: rateID }),
                        ],
                    },
                    routerProvider: {
                        route: `/rates/${rateID}/edit`,
                    },
                    featureFlags: {
                        'contact-data-model-update': true,
                    },
                }
            )

            await screen.findByText('Rate Details')
            await screen.findByText(/Rate certification/)
            await screen.findByText('Upload one rate certification document')

            expect(
                screen.getByRole('button', { name: 'Submit' })
            ).not.toHaveAttribute('aria-disabled')
            const requiredLabels = await screen.findAllByText('Required')
            expect(requiredLabels).toHaveLength(8)
            const optionalLabels = screen.queryAllByText('Optional')
            expect(optionalLabels).toHaveLength(2)
        })

        it('progressively disclose new rate form fields as expected', async () => {
            renderWithProviders(<RateDetails type="SINGLE" />, {
                apolloProvider: {
                    mocks: [
                        fetchCurrentUserMock({
                            statusCode: 200,
                        }),
                    ],
                },
                featureFlags: {
                    'contact-data-model-update': true,
                },
            })

            expect(
                screen.getByText('Programs this rate certification covers')
            ).toBeInTheDocument()
            expect(
                screen.getByText('Rate certification type')
            ).toBeInTheDocument()
            screen.getByLabelText('New rate certification').click()
            expect(
                screen.getByText(
                    'Does the actuary certify capitation rates specific to each rate cell or a rate range?'
                )
            ).toBeInTheDocument()
            screen
                .getByLabelText(
                    'Certification of capitation rates specific to each rate cell'
                )
                .click()
            const input = screen.getByLabelText(
                'Upload one rate certification document'
            )
            await userEvent.upload(input, [TEST_DOC_FILE])
            const hasSharedRateFieldset = screen
                .getByText(
                    /Was this rate certification included with another submission/
                )
                .closest('fieldset')
            await userEvent.click(
                within(hasSharedRateFieldset!).getByLabelText(/No/i)
            )

            // check that now we can see hidden things
            await waitFor(() => {
                expect(screen.queryByText('Rating period')).toBeInTheDocument()
                expect(screen.queryByText('Rating period')).toBeInTheDocument()
                expect(screen.queryByText('Start date')).toBeInTheDocument()
                expect(screen.queryByText('End date')).toBeInTheDocument()
                expect(screen.queryByText('Date certified')).toBeInTheDocument()
                expect(screen.queryAllByTestId('errorMessage')).toHaveLength(0)
            })
            // click "continue"
            const continueButton = screen.getByRole('button', {
                name: 'Continue',
            })

            fireEvent.click(continueButton)

            // check for expected errors
            await waitFor(() => {
                expect(screen.queryAllByTestId('errorMessage')).toHaveLength(8)
                expect(
                    screen.queryAllByText(
                        'You must select which rate(s) are included in this certification'
                    )
                ).toHaveLength(2)
                expect(
                    screen.queryByText(
                        'You must provide a start and an end date'
                    )
                ).toBeInTheDocument()
                expect(
                    screen.queryAllByText(
                        'You must enter the date the document was certified'
                    )
                ).toHaveLength(2)
                expect(
                    screen.queryAllByText('You must provide a first name')
                ).toHaveLength(2)
                expect(
                    screen.queryAllByText('You must provide a last name')
                ).toHaveLength(2)
                expect(
                    screen.queryAllByText('You must provide a title/role')
                ).toHaveLength(2)
                expect(
                    screen.queryAllByText('You must provide an email address')
                ).toHaveLength(2)
                expect(
                    screen.queryAllByText('You must select an actuarial firm')
                ).toHaveLength(2)
            })

            await fillOutFirstRate(screen)

            //wait for all errors to clear
            await waitFor(() =>
                expect(screen.queryAllByTestId('errorMessage')).toHaveLength(0)
            )
        })

        describe('submit', () => {
            it('enabled on initial load but disabled with alert if valid rate cert file replaced with invalid file', async () => {
                const rateID = 'abc-123'
                renderWithProviders(
                    <Routes>
                        <Route
                            path={RoutesRecord.RATE_EDIT}
                            element={<RateDetails type="SINGLE" />}
                        />
                    </Routes>,
                    {
                        apolloProvider: {
                            mocks: [
                                fetchCurrentUserMock({ statusCode: 200 }),
                                fetchDraftRateMockSuccess({ id: rateID }),
                            ],
                        },
                        routerProvider: {
                            route: `/rates/${rateID}/edit`,
                        },
                    }
                )
                await screen.findByText('Rate certification')

                const input = screen.getByLabelText(
                    'Upload one rate certification document'
                )
                const targetEl = screen.getAllByTestId(
                    'file-input-droptarget'
                )[0]

                await userEvent.upload(input, [TEST_DOC_FILE])
                dragAndDrop(targetEl, [TEST_PNG_FILE])

                await waitFor(() => {
                    const submitButton = screen.getByRole('button', {
                        name: 'Submit',
                    })
                    expect(
                        screen.getByText(
                            'Error: This is not a valid file type.'
                        )
                    ).toBeInTheDocument()
                    expect(submitButton).not.toHaveAttribute('aria-disabled')
                })
            })

            it('disabled with alert if previously submitted with more than one rate cert file', async () => {
                const rateID = 'abc-123'
                renderWithProviders(
                    <Routes>
                        <Route
                            path={RoutesRecord.RATE_EDIT}
                            element={<RateDetails type="SINGLE" />}
                        />
                    </Routes>,
                    {
                        apolloProvider: {
                            mocks: [
                                fetchCurrentUserMock({ statusCode: 200 }),
                                fetchDraftRateMockSuccess({
                                    id: rateID,
                                    draftRevision: {
                                        ...rateRevisionDataMock(),
                                        formData: {
                                            ...rateRevisionDataMock().formData,
                                            rateDocuments: [
                                                {
                                                    s3URL: 's3://bucketname/one-one/one-one.png',
                                                    name: 'one one',
                                                    sha256: 'fakeSha1',
                                                    dateAdded:
                                                        new Date().toISOString(),
                                                },
                                                {
                                                    s3URL: 's3://bucketname/one-two/one-two.png',
                                                    name: 'one two',
                                                    sha256: 'fakeSha2',
                                                    dateAdded:
                                                        new Date().toISOString(),
                                                },
                                                {
                                                    s3URL: 's3://bucketname/one-three/one-three.png',
                                                    name: 'one three',
                                                    sha256: 'fakeSha3',
                                                    dateAdded:
                                                        new Date().toISOString(),
                                                },
                                            ],
                                        },
                                    },
                                }),
                            ],
                        },
                        routerProvider: {
                            route: `/rates/${rateID}/edit`,
                        },
                    }
                )

                await screen.findByText('Rate certification')
                const submitButton = screen.getByRole('button', {
                    name: 'Submit',
                })
                expect(submitButton).not.toHaveAttribute('aria-disabled')

                submitButton.click()

                await waitFor(() => {
                    expect(
                        screen.getAllByText(
                            'Only one document is allowed for a rate certification. You must remove documents before continuing.'
                        )
                    ).toHaveLength(2)

                    expect(submitButton).toHaveAttribute(
                        'aria-disabled',
                        'true'
                    )
                })
            })

            it.todo(
                'disabled with alert after first attempt to continue with invalid rate doc file'
            )
            it.todo(
                'disabled with alert when trying to continue while a file is still uploading'
            )
        })

        describe('Save as draft button', () => {
            it.todo('saves documents that were uploaded')
            it.todo('does not trigger form validations')
            it.todo('trigger duplicate file validations')
        })

        describe('Back button', () => {
            it.todo('saves documents that were uploaded')
            it.todo('does not trigger form validations')
            it.todo('does not trigger duplicate file validations')
        })
    })

    describe('handles editing multiple rates', () => {
        it('renders linked rates without errors', async () => {
            renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({
                                contract: {
                                    ...mockContractWithLinkedRateDraft(),
                                    id: 'test-abc-123',
                                    contractSubmissionType: 'HEALTH_PLAN',
                                },
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/test-abc-123/edit/rate-details`,
                    },
                    featureFlags: {
                        'rate-edit-unlock': false,
                    },
                }
            )

            await screen.findByText('Rate Details')
            expect(
                screen.getByText(
                    'Was this rate certification included with another submission?'
                )
            ).toBeInTheDocument()
            expect(
                screen.queryByText('Upload one rate certification document')
            ).not.toBeInTheDocument()
        })

        it.each(['already linked', 'newly selected'])(
            'preserves the signed link and canonical key for a rate that is %s',
            async (mode) => {
                const rateID = 'linked-rate-id'
                const rateName = 'Linked rate certification'
                const documentName = 'linked-certificate.pdf'
                const s3Key = 'allusers/canonical.pdf'
                const expired =
                    'https://example.com/doc?X-Amz-Date=20200101T000000Z&X-Amz-Expires=900&X-Amz-Signature=test'
                const revision = rateRevisionDataMock()
                const linkedRevision = {
                    ...revision,
                    formData: {
                        ...revision.formData,
                        rateCertificationName: rateName,
                        rateDocuments: [
                            {
                                __typename: 'GenericDocument' as const,
                                id: 'linked-document',
                                name: documentName,
                                s3URL: `s3://bucket/stale-key/${documentName}`,
                                s3Key,
                                s3BucketName: 'test-bucket',
                                sha256: 'hash',
                                dateAdded: '2026-01-01T00:00:00.000Z',
                                downloadURL: expired,
                            },
                        ],
                    },
                }
                const getURL = vi
                    .fn()
                    .mockResolvedValue('https://example.com/fresh')
                const { user } = renderWithProviders(
                    <Routes>
                        <Route
                            path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                            element={<RateDetails type="MULTI" />}
                        />
                    </Routes>,
                    {
                        apolloProvider: {
                            mocks: [
                                fetchCurrentUserMock({ statusCode: 200 }),
                                fetchContractMockSuccess({
                                    contract: mockContractWithLinkedRateDraft({
                                        draftRates:
                                            mode === 'already linked'
                                                ? [
                                                      rateDataMock(
                                                          linkedRevision,
                                                          { id: rateID }
                                                      ),
                                                  ]
                                                : [],
                                    }),
                                }),
                                indexRatesStrippedMockSuccess(undefined, [
                                    strippedRateDataMock(linkedRevision, {
                                        id: rateID,
                                    }),
                                ]),
                                fetchRateMockSuccess(
                                    { id: rateID },
                                    linkedRevision
                                ),
                            ],
                        },
                        routerProvider: {
                            route: '/submissions/health-plan/test-abc-123/edit/rate-details',
                        },
                        s3Provider: { ...testS3Client(), getURL },
                    }
                )

                if (mode === 'newly selected') {
                    await user.click(
                        await screen.findByRole('radio', {
                            name: 'Yes, this rate certification is part of another submission',
                        })
                    )
                    await user.click(await screen.findByRole('combobox'))
                    await user.click(
                        await screen.findByRole('option', {
                            name: new RegExp(rateName),
                        })
                    )
                }

                const link = await screen.findByRole('link', {
                    name: `${documentName} (opens in new window)`,
                })
                expect(link).toHaveAttribute('href', expired)
                expect(getURL).not.toHaveBeenCalled()

                const replace = vi.fn()
                const open = vi.spyOn(window, 'open').mockReturnValue({
                    opener: null,
                    location: { replace },
                    close: vi.fn(),
                } as unknown as Window)
                try {
                    await user.click(link)
                    await waitFor(() =>
                        expect(replace).toHaveBeenCalledWith(
                            'https://example.com/fresh'
                        )
                    )
                    expect(getURL).toHaveBeenCalledTimes(1)
                    expect(getURL).toHaveBeenCalledWith(
                        s3Key,
                        'HEALTH_PLAN_DOCS'
                    )
                } finally {
                    open.mockRestore()
                }
            }
        )

        it('add rate button will increase number of rate certification fields', async () => {
            renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({
                                contract: {
                                    ...mockContractPackageDraft(),
                                    id: 'test-abc-123',
                                    contractSubmissionType: 'HEALTH_PLAN',
                                },
                            }),
                            updateDraftContractRatesMockSuccess({
                                contract: {
                                    id: 'test-abc-123',
                                    contractSubmissionType: 'HEALTH_PLAN',
                                },
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/test-abc-123/edit/rate-details`,
                    },
                    featureFlags: {
                        'rate-edit-unlock': false,
                        'contact-data-model-update': true,
                    },
                }
            )

            await screen.findByText('Rate Details')
            const rateCertsOnLoad = rateCertifications(screen)
            expect(rateCertsOnLoad).toHaveLength(1)
            await fillOutFirstRate(screen)

            await clickAddNewRate(screen)

            await waitFor(() => {
                const rateCertsAfterAddAnother = rateCertifications(screen)
                expect(rateCertsAfterAddAnother).toHaveLength(2)
            })
        }, 10000)

        it('display rest of the form when linked rates question is answered with NO', async () => {
            const { user } = renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({
                                contract: {
                                    ...mockContractWithLinkedRateDraft(),
                                    id: 'test-abc-123',
                                    contractSubmissionType: 'HEALTH_PLAN',
                                    // clean draft rates for this test.
                                    draftRates: [],
                                },
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/test-abc-123/edit/rate-details`,
                    },
                    featureFlags: {
                        'rate-edit-unlock': false,
                        dsnp: true,
                    },
                }
            )
            await screen.findByText('Rate Details')

            await userEvent.click(
                screen.getByLabelText(
                    'No, this rate certification was not included with any other submissions'
                )
            )

            const input = screen.getByLabelText(
                'Upload one rate certification document'
            )
            expect(input).toBeInTheDocument()
            const submitButton = screen.getByRole('button', {
                name: 'Continue',
            })

            // trigger validations
            await user.click(submitButton)
            await waitFor(() => {
                expect(
                    screen.getByText('Rate certification 1')
                ).toBeInTheDocument()
                expect(submitButton).toHaveAttribute('aria-disabled', 'true')
                expect(
                    screen.getByText('There are 10 errors on this page')
                ).toBeInTheDocument()
            })
        })

        it('duplicate supporting documents only show the file input error after a continue attempt', async () => {
            const { user } = renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({
                                contract: {
                                    ...mockContractWithLinkedRateDraft(),
                                    id: 'test-abc-123',
                                    contractSubmissionType: 'HEALTH_PLAN',
                                    // clean draft rates for this test.
                                    draftRates: [],
                                },
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/test-abc-123/edit/rate-details`,
                    },
                    featureFlags: {
                        'rate-edit-unlock': false,
                        dsnp: true,
                    },
                }
            )
            await screen.findByText('Rate Details')

            await userEvent.click(
                screen.getByLabelText(
                    'No, this rate certification was not included with any other submissions'
                )
            )

            const supportingInput = screen.getByLabelText(
                'Upload supporting documents'
            )
            await userEvent.upload(supportingInput, [TEST_DOC_FILE])
            await userEvent.upload(supportingInput, [TEST_DOC_FILE])

            // The duplicate is flagged on the file row right away
            await waitFor(() => {
                expect(
                    screen.queryAllByText(
                        'You already added a file with this name and extension. Remove one.'
                    )
                ).toHaveLength(1)
            })

            // ...but the file input's own visual error does not appear until the
            // user attempts to continue
            expect(
                screen.queryAllByText(
                    'You must remove all documents with error messages before continuing'
                )
            ).toHaveLength(0)

            const submitButton = screen.getByRole('button', {
                name: 'Continue',
            })
            await user.click(submitButton)

            await waitFor(() => {
                expect(submitButton).toHaveAttribute('aria-disabled', 'true')
                // Shown both in the error summary and as the file input's
                // inline visual error
                expect(
                    screen.queryAllByText(
                        'You must remove all documents with error messages before continuing'
                    )
                ).toHaveLength(2)
            })
        })

        it('validate form when the linked rate question is answered as YES', async () => {
            const { user } = renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({
                                contract: {
                                    ...mockContractWithLinkedRateDraft(),
                                    id: 'test-abc-123',
                                    contractSubmissionType: 'HEALTH_PLAN',
                                    // clean draft rates for this test.
                                    draftRates: [],
                                },
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/test-abc-123/edit/rate-details`,
                    },
                    featureFlags: {
                        'rate-edit-unlock': false,
                    },
                }
            )
            await screen.findByText('Rate Details')

            await userEvent.click(
                screen.getByLabelText(
                    'Yes, this rate certification is part of another submission'
                )
            )

            const submitButton = screen.getByRole('button', {
                name: 'Continue',
            })

            // trigger validations
            await user.click(submitButton)
            await waitFor(() => {
                expect(
                    screen.getByText('Rate certification 1')
                ).toBeInTheDocument()
                expect(submitButton).toHaveAttribute('aria-disabled', 'true')
                expect(
                    screen.getByText('There is 1 error on this page')
                ).toBeInTheDocument()
                expect(
                    screen.getAllByText('You must select a rate certification')
                ).toHaveLength(2)
            })
        })

        it('renders remove rate certification button, which removes set of rate certification fields from the form', async () => {
            renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({
                                contract: {
                                    ...mockContractPackageDraft(),
                                    id: 'test-abc-123',
                                    contractSubmissionType: 'HEALTH_PLAN',
                                },
                            }),
                            updateDraftContractRatesMockSuccess({
                                contract: {
                                    id: 'test-abc-123',
                                    contractSubmissionType: 'HEALTH_PLAN',
                                },
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/test-abc-123/edit/rate-details`,
                    },
                    featureFlags: {
                        'rate-edit-unlock': false,
                        'contact-data-model-update': true,
                    },
                }
            )

            await screen.findByText('Rate Details')
            const rateCertsOnLoad = rateCertifications(screen)
            expect(rateCertsOnLoad).toHaveLength(1)
            await fillOutFirstRate(screen)

            await clickAddNewRate(screen)
            await fillOutIndexRate(screen, 1)
            await clickRemoveIndexRate(screen, 1)

            await waitFor(() => {
                const rateCertsAfterAddAnother = rateCertifications(screen)
                expect(rateCertsAfterAddAnother).toHaveLength(1)
            })
        }, 40000)

        it('does not render remove certification button for non-draft rates', async () => {
            renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({
                                contract: {
                                    ...mockContractPackageDraft({
                                        draftRates: [
                                            draftRateDataMock({
                                                parentContractID:
                                                    'test-abc-123',
                                                status: 'SUBMITTED',
                                                consolidatedStatus: 'SUBMITTED',
                                            }),
                                            draftRateDataMock({
                                                parentContractID:
                                                    'test-abc-123',
                                                status: 'SUBMITTED',
                                                consolidatedStatus: 'SUBMITTED',
                                            }),
                                        ],
                                    }),
                                    id: 'test-abc-123',
                                    contractSubmissionType: 'HEALTH_PLAN',
                                },
                            }),
                            updateDraftContractRatesMockSuccess({
                                contract: {
                                    id: 'test-abc-123',
                                    contractSubmissionType: 'HEALTH_PLAN',
                                },
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/test-abc-123/edit/rate-details`,
                    },
                    featureFlags: {
                        'rate-edit-unlock': false,
                    },
                }
            )
            await screen.findByText('Rate Details')
            const rateCertsOnLoad = rateCertifications(screen)
            expect(rateCertsOnLoad).toHaveLength(2)
            expect(
                screen.queryByRole('button', {
                    name: /Remove rate certification/,
                })
            ).not.toBeInTheDocument()
        })

        it('does render the remove certification button for a linked rate regardless of status', async () => {
            renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({
                                contract: {
                                    ...mockContractPackageUnlockedWithUnlockedType(
                                        {
                                            draftRates: [
                                                draftRateDataMock({
                                                    parentContractID:
                                                        'test-abc-123',
                                                    status: 'SUBMITTED',
                                                    consolidatedStatus:
                                                        'SUBMITTED',
                                                }),
                                                //This will be considered a linked rate due to the mismatching parentContractID
                                                //Expect the remove button to render eventhough this rate is a non-draft state
                                                draftRateDataMock({
                                                    parentContractID:
                                                        'mismatched-id',
                                                    status: 'SUBMITTED',
                                                    consolidatedStatus:
                                                        'SUBMITTED',
                                                }),
                                            ],
                                        }
                                    ),
                                    id: 'test-abc-123',
                                    contractSubmissionType: 'HEALTH_PLAN',
                                },
                            }),
                            updateDraftContractRatesMockSuccess({
                                contract: {
                                    id: 'test-abc-123',
                                    contractSubmissionType: 'HEALTH_PLAN',
                                },
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/test-abc-123/edit/rate-details`,
                    },
                    featureFlags: {
                        'rate-edit-unlock': false,
                    },
                }
            )
            await screen.findByText('Rate Details')
            const rateCertsOnLoad = rateCertifications(screen)
            expect(rateCertsOnLoad).toHaveLength(2)
            expect(
                screen.queryByRole('button', {
                    name: /Remove rate certification/,
                })
            ).toBeInTheDocument()
        })

        it('accepts documents on second rate', async () => {
            renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({
                                contract: {
                                    ...mockContractWithLinkedRateDraft(),
                                    id: 'test-abc-123',
                                    contractSubmissionType: 'HEALTH_PLAN',
                                },
                            }),
                            updateDraftContractRatesMockSuccess({
                                contract: {
                                    id: 'test-abc-123',
                                    contractSubmissionType: 'HEALTH_PLAN',
                                },
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/test-abc-123/edit/rate-details`,
                    },
                    featureFlags: {
                        'rate-edit-unlock': false,
                        'contact-data-model-update': true,
                    },
                }
            )

            await screen.findByText('Rate Details')
            const rateCertsOnLoad = rateCertifications(screen)
            expect(rateCertsOnLoad).toHaveLength(1)
            await fillOutIndexRate(screen, 0)

            await clickAddNewRate(screen)
            await fillOutIndexRate(screen, 1)

            await waitFor(() => {
                expect(screen.getAllByText(/1 complete/)).toHaveLength(2)
            })
        }, 40000)
        it('cannot continue with partially filled out second rate', async () => {
            const { user } = renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({
                                contract: {
                                    ...mockContractWithLinkedRateDraft(),
                                    id: 'test-abc-123',
                                    contractSubmissionType: 'HEALTH_PLAN',
                                },
                            }),
                            indexRatesStrippedMockSuccess(),
                            updateDraftContractRatesMockSuccess({
                                contract: {
                                    id: 'test-abc-123',
                                    contractSubmissionType: 'HEALTH_PLAN',
                                },
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/test-abc-123/edit/rate-details`,
                    },
                    featureFlags: {
                        'rate-edit-unlock': false,
                    },
                }
            )

            await screen.findByText('Rate Details')
            const rateCertsOnLoad = rateCertifications(screen)
            expect(rateCertsOnLoad).toHaveLength(1)

            await clickAddNewRate(screen)
            const submitButton = screen.getByRole('button', {
                name: 'Continue',
            })

            // trigger validations
            await user.click(submitButton)
            await waitFor(() => {
                expect(
                    screen.getByText('Rate certification 1')
                ).toBeInTheDocument()
                expect(submitButton).toHaveAttribute('aria-disabled', 'true')
                expect(
                    screen.getByText('There is 1 error on this page')
                ).toBeInTheDocument()
                expect(
                    screen.getAllByText('You must select yes or no')
                ).toHaveLength(2)
            })
        })

        it.each(['before opening the form', 'in the current session'])(
            'keeps a rate certificate saved %s until a replacement passes scanning',
            async (savedWhen) => {
                const savedOnLoad = savedWhen === 'before opening the form'
                const contractID = 'test-abc-123'
                const rateID = 'draft-rate-id'
                const revision = rateRevisionDataMock()
                const contract = mockContractWithLinkedRateDraft({
                    draftRates: [
                        draftRateDataMock(
                            { id: rateID, parentContractID: contractID },
                            revision
                        ),
                    ],
                })
                // Leave Formik mounted when the mutation fills the cache with a
                // new draft rate. Missing mock fields otherwise trigger a refetch.
                const cache = new InMemoryCache()
                const variables = { input: { contractID } }
                writeCompleteQuery(cache, {
                    query: FetchContractDocument,
                    variables,
                    data: { fetchContract: { contract } },
                })
                const savedContract = cache.readQuery({
                    query: FetchContractDocument,
                    variables,
                })?.fetchContract.contract
                if (!savedContract) throw new Error('Missing test contract')

                const matchInitialSaveVariables = vi.fn(() => true)
                const matchSaveVariables = vi.fn(() => true)
                const upload = Promise.withResolvers<string>()
                const scan = Promise.withResolvers<void>()
                const replacement = TEST_PDF_FILE
                const uploadFile = vi.fn().mockResolvedValue('clean-key')
                const scanFile = vi.fn().mockResolvedValue(undefined)
                const initialSaveMock = {
                    ...updateDraftContractRatesMockSuccess({
                        contract: savedContract,
                    }),
                    request: {
                        query: UpdateDraftContractRatesDocument,
                        variables: matchInitialSaveVariables,
                    },
                }
                const { user } = renderWithProviders(
                    <Routes>
                        <Route
                            path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                            element={<RateDetails type="MULTI" />}
                        />
                    </Routes>,
                    {
                        apolloProvider: {
                            mocks: [
                                fetchCurrentUserMock({ statusCode: 200 }),
                                fetchContractMockSuccess({
                                    contract: savedOnLoad
                                        ? savedContract
                                        : { ...savedContract, draftRates: [] },
                                }),
                                ...(!savedOnLoad ? [initialSaveMock] : []),
                                {
                                    ...initialSaveMock,
                                    request: {
                                        query: UpdateDraftContractRatesDocument,
                                        variables: matchSaveVariables,
                                    },
                                },
                            ],
                        },
                        routerProvider: {
                            route: `/submissions/health-plan/${contractID}/edit/rate-details`,
                        },
                        s3Provider: { ...testS3Client(), uploadFile, scanFile },
                    }
                )

                if (savedOnLoad) {
                    expect(
                        await screen.findByText(
                            revision.formData.rateDocuments[0].name
                        )
                    ).toBeInTheDocument()
                } else {
                    await user.click(
                        await screen.findByRole('radio', {
                            name: 'No, this rate certification was not included with any other submissions',
                        })
                    )
                }
                const input = screen.getByLabelText(
                    'Upload one rate certification document'
                )
                const saveButton = screen.getByRole('button', {
                    name: 'Save as draft',
                })
                if (!savedOnLoad) {
                    await user.upload(input, TEST_DOC_FILE)
                    await waitFor(() =>
                        expect(
                            screen.getByRole('progressbar', {
                                name: `Status of file ${TEST_DOC_FILE.name}`,
                            })
                        ).toHaveAttribute('aria-valuetext', 'upload complete')
                    )
                    await user.click(saveButton)
                    expect(
                        await screen.findByTestId('saveAsDraftSuccessBanner')
                    ).toBeInTheDocument()
                    expect(matchInitialSaveVariables).toHaveBeenCalledTimes(1)
                    expect(
                        screen.getByLabelText(
                            'Upload one rate certification document'
                        )
                    ).toBe(input)
                }

                uploadFile.mockReturnValueOnce(upload.promise)
                scanFile.mockReturnValueOnce(scan.promise)
                const replacementStatus = () =>
                    screen.getByRole('progressbar', {
                        name: `Status of file ${replacement.name}`,
                    })
                const expectBlockedSave = async (message: RegExp) => {
                    await user.click(saveButton)
                    expect(screen.getByText(message)).toBeInTheDocument()
                    expect(matchSaveVariables).not.toHaveBeenCalled()
                    expect(
                        screen.queryByTestId('saveAsDraftSuccessBanner')
                    ).not.toBeInTheDocument()
                }

                await user.upload(input, replacement)
                expect(replacementStatus()).toHaveAttribute(
                    'aria-valuetext',
                    'uploading'
                )
                await expectBlockedSave(
                    /Wait for rate documents to finish uploading and scanning/
                )

                upload.resolve('pending-key')
                await waitFor(() =>
                    expect(replacementStatus()).toHaveAttribute(
                        'aria-valuetext',
                        'scanning for viruses'
                    )
                )
                await expectBlockedSave(
                    /Wait for rate documents to finish uploading and scanning/
                )

                scan.reject(new Error('Scan failed'))
                const retry = await screen.findByRole('button', {
                    name: `Retry upload for ${replacement.name} document`,
                })
                await expectBlockedSave(
                    /Retry or replace the failed rate certificate upload/
                )

                await user.click(retry)
                await waitFor(() =>
                    expect(replacementStatus()).toHaveAttribute(
                        'aria-valuetext',
                        'upload complete'
                    )
                )
                await user.click(saveButton)
                expect(
                    await screen.findByTestId('saveAsDraftSuccessBanner')
                ).toBeInTheDocument()
                expect(
                    screen.queryByText('Draft not saved')
                ).not.toBeInTheDocument()
                expect(matchSaveVariables).toHaveBeenCalledTimes(1)
                expect(matchSaveVariables).toHaveBeenCalledWith(
                    expect.objectContaining({
                        input: expect.objectContaining({
                            contractID,
                            updatedRates: [
                                expect.objectContaining({
                                    ...(savedOnLoad
                                        ? { rateID, type: 'UPDATE' }
                                        : {}),
                                    formData: expect.objectContaining({
                                        rateDocuments: [
                                            expect.objectContaining({
                                                name: replacement.name,
                                                s3URL: `s3://fake-bucket/clean-key/${replacement.name}`,
                                                sha256: expect.any(String),
                                            }),
                                        ],
                                    }),
                                }),
                            ],
                        }),
                    })
                )
            }
        )

        it('finishes scanning and saves a new rate after the previous rate is removed', async () => {
            const contract = mockContractWithLinkedRateDraft({ draftRates: [] })
            const matchSaveVariables = vi.fn(() => true)
            const scan = Promise.withResolvers<void>()
            const scanFile = vi.fn(
                (_key: string, _bucket: string, _signal?: AbortSignal) =>
                    scan.promise
            )
            const { user } = renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({ contract }),
                            {
                                ...updateDraftContractRatesMockSuccess({
                                    contract,
                                }),
                                request: {
                                    query: UpdateDraftContractRatesDocument,
                                    variables: matchSaveVariables,
                                },
                            },
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/${contract.id}/edit/rate-details`,
                    },
                    s3Provider: { ...testS3Client(), scanFile },
                }
            )
            await screen.findByText('Rate Details')
            await clickAddNewRate(screen)
            await clickAddNewRate(screen)
            const [, secondRate, thirdRate] = rateCertifications(screen)
            const lastRate = within(thirdRate)
            await user.click(
                lastRate.getByRole('radio', {
                    name: 'No, this rate certification was not included with any other submissions',
                })
            )
            await user.upload(
                lastRate.getByLabelText(
                    'Upload one rate certification document'
                ),
                TEST_PDF_FILE
            )
            const fileStatus = () =>
                screen.getByRole('progressbar', {
                    name: `Status of file ${TEST_PDF_FILE.name}`,
                })
            await waitFor(() =>
                expect(fileStatus()).toHaveAttribute(
                    'aria-valuetext',
                    'scanning for viruses'
                )
            )
            const signal = scanFile.mock.calls[0][2]
            expect(signal).toBeDefined()

            await user.click(
                within(secondRate).getByRole('button', {
                    name: 'Remove rate certification',
                })
            )
            expect(rateCertifications(screen)).toHaveLength(2)
            expect(signal?.aborted).toBe(false)

            scan.resolve()
            await waitFor(() =>
                expect(fileStatus()).toHaveAttribute(
                    'aria-valuetext',
                    'upload complete'
                )
            )
            await user.click(
                screen.getByRole('button', { name: 'Save as draft' })
            )
            expect(
                await screen.findByTestId('saveAsDraftSuccessBanner')
            ).toBeInTheDocument()
            expect(matchSaveVariables).toHaveBeenCalledWith(
                expect.objectContaining({
                    input: expect.objectContaining({
                        updatedRates: [
                            expect.objectContaining({
                                formData: expect.objectContaining({
                                    rateDocuments: [],
                                }),
                            }),
                            expect.objectContaining({
                                formData: expect.objectContaining({
                                    rateDocuments: [
                                        expect.objectContaining({
                                            name: TEST_PDF_FILE.name,
                                        }),
                                    ],
                                }),
                            }),
                        ],
                    }),
                })
            )
        })

        it('save as draft with partial data without error', async () => {
            let testLocation: Location // set up location to track URL changes
            const { user } = renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                    <Route
                        path={RoutesRecord.DASHBOARD_SUBMISSIONS}
                        element={<div>Dashboard page placeholder</div>}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({
                                contract: {
                                    ...mockContractWithLinkedRateDraft({
                                        contractSubmissionType: 'HEALTH_PLAN',
                                        draftRates: [
                                            rateDataMock(
                                                {
                                                    formData: {
                                                        ...rateRevisionDataMock()
                                                            .formData,
                                                        rateCapitationType:
                                                            undefined,
                                                        rateType: undefined,
                                                    },
                                                },
                                                { id: 'test-abc-123' }
                                            ),
                                        ],
                                    }),
                                },
                            }),
                            updateDraftContractRatesMockSuccess({
                                contract: {
                                    ...mockContractWithLinkedRateDraft({
                                        contractSubmissionType: 'HEALTH_PLAN',
                                        draftRates: [
                                            rateDataMock(
                                                {
                                                    formData: {
                                                        ...rateRevisionDataMock()
                                                            .formData,
                                                        rateCapitationType:
                                                            undefined,
                                                        rateType: undefined,
                                                    },
                                                },
                                                { id: 'test-abc-123' }
                                            ),
                                        ],
                                    }),
                                },
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/test-abc-123/edit/rate-details`,
                    },
                    featureFlags: {
                        'rate-edit-unlock': false,
                    },
                    location: (location) => (testLocation = location),
                }
            )
            await screen.findByText('Rate Details')

            await userEvent.click(
                screen.getByLabelText(
                    'No, this rate certification was not included with any other submissions'
                )
            )

            const saveButton = screen.getByRole('button', {
                name: 'Save as draft',
            })

            await user.click(saveButton)

            //Expect the user to remain on the same page and render success banner
            await waitFor(() => {
                expect(testLocation.pathname).toBe(
                    `/submissions/health-plan/test-abc-123/edit/rate-details`
                )
                expect(
                    screen.getByTestId('saveAsDraftSuccessBanner')
                ).toBeInTheDocument()
            })
        })
    })

    describe('can link existing rate', () => {
        it('does not display dropdown menu if no is selected', async () => {
            const { user } = renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({
                                contract: {
                                    ...mockContractWithLinkedRateDraft(),
                                    id: 'test-abc-123',
                                    contractSubmissionType: 'HEALTH_PLAN',
                                },
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/test-abc-123/edit/rate-details`,
                    },
                    featureFlags: {
                        'rate-edit-unlock': false,
                    },
                }
            )

            //Making sure page loads
            await screen.findByText('Rate Details')
            expect(
                screen.getByText(
                    'Was this rate certification included with another submission?'
                )
            ).toBeInTheDocument()

            //Click the no button and assert the dropdown does not appear
            const noRadioButton = screen.getByLabelText(
                'No, this rate certification was not included with any other submissions'
            )
            await user.click(noRadioButton)
            await waitFor(() => {
                expect(
                    screen.queryByText('Which rate certification was it?')
                ).not.toBeInTheDocument()
            })
        })

        it('displays dropdown menu if yes is selected and dropdown is clicked', async () => {
            const testContract = {
                ...mockContractWithLinkedRateDraft({
                    contractSubmissionType: 'HEALTH_PLAN',
                    draftRates: [
                        draftRateDataMock(
                            { id: 'test-abc-124' },
                            {
                                formData: {
                                    ...rateRevisionDataMock().formData,
                                    rateDocuments: [
                                        {
                                            s3URL: 's3://bucketname/one-one/one-one.png',
                                            name: 'one one',
                                            sha256: 'fakeSha1',
                                        },
                                        {
                                            s3URL: 's3://bucketname/one-two/one-two.png',
                                            name: 'one two',
                                            sha256: 'fakeSha2',
                                        },
                                        {
                                            s3URL: 's3://bucketname/one-three/one-three.png',
                                            name: 'one three',
                                            sha256: 'fakeSha3',
                                        },
                                    ],
                                },
                            }
                        ),
                    ],
                }),
            }

            const { user } = renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            indexRatesStrippedMockSuccess(),
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({
                                contract: testContract,
                            }),
                            indexRatesStrippedMockSuccess(),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/test-abc-123/edit/rate-details`,
                    },
                    featureFlags: {
                        'rate-edit-unlock': false,
                    },
                }
            )

            //Making sure page loads
            await screen.findByText('Rate Details')
            expect(
                screen.getByText(
                    'Was this rate certification included with another submission?'
                )
            ).toBeInTheDocument()

            //Click the yes button and assert it's clickable and checked
            const yesRadioButton = screen.getByRole('radio', {
                name: 'Yes, this rate certification is part of another submission',
            })
            expect(yesRadioButton).toBeInTheDocument()
            await user.click(yesRadioButton)
            expect(yesRadioButton).toBeChecked()

            // Assert the dropdown has rendered
            await waitFor(() => {
                expect(
                    screen.getByText('Which rate certification was it?')
                ).toBeInTheDocument()
                expect(screen.getByRole('combobox')).toBeInTheDocument()
            })

            // Assert the options menu is open when clicked
            const dropdown = screen.getByRole('combobox')
            expect(dropdown).toBeInTheDocument()
            await user.click(dropdown)
            const dropdownMenu = screen.getByRole('listbox')
            expect(dropdownMenu).toBeInTheDocument()

            // Assert options are present
            const dropdownOptions = screen.getAllByRole('option')
            expect(dropdownOptions).toHaveLength(3)
        })

        it('lists dropdown options in desc order by latest submission date', async () => {
            const rates: RateStripped[] = [
                {
                    ...strippedRateDataMock(),
                    id: 'test-id-123',
                    stateNumber: 1,
                    latestSubmittedRevision: {
                        ...strippedRateDataMock().latestSubmittedRevision,
                        submitInfo: {
                            __typename: 'UpdateInformation',
                            updatedAt: '2022-04-10T00:00:00.000Z',
                            updatedBy: {
                                email: 'aang@example.com',
                                role: 'ADMIN_USER',
                                familyName: 'Hotman',
                                givenName: 'Iroh',
                            },
                            updatedReason: 'Resubmit',
                        },
                        formData: {
                            ...strippedRateDataMock().latestSubmittedRevision
                                .formData,
                            rateCertificationName: 'Third-Position-Rate',
                        },
                    },
                },
                {
                    ...strippedRateDataMock(),
                    id: 'test-id-124',
                    stateNumber: 2,
                    latestSubmittedRevision: {
                        ...strippedRateDataMock().latestSubmittedRevision,
                        submitInfo: {
                            __typename: 'UpdateInformation',
                            updatedAt: '2024-04-10T00:00:00.000Z',
                            updatedBy: {
                                email: 'aang@example.com',
                                role: 'STATE_USER',
                                familyName: 'Airman',
                                givenName: 'Aang',
                            },
                            updatedReason: 'Resubmit',
                        },
                        formData: {
                            ...strippedRateDataMock().latestSubmittedRevision
                                .formData,
                            rateCertificationName: 'First-Position-Rate',
                        },
                    },
                },
                {
                    ...strippedRateDataMock(),
                    id: 'test-id-125',
                    stateNumber: 3,
                    latestSubmittedRevision: {
                        ...strippedRateDataMock().latestSubmittedRevision,
                        submitInfo: {
                            __typename: 'UpdateInformation',
                            updatedAt: '2024-04-08T00:00:00.000Z',
                            updatedBy: {
                                email: 'aang@example.com',
                                role: 'STATE_USER',
                                familyName: 'Airman',
                                givenName: 'Aang',
                            },
                            updatedReason: 'Resubmit',
                        },
                        formData: {
                            ...strippedRateDataMock().latestSubmittedRevision
                                .formData,
                            rateCertificationName: 'Second-Position-Rate',
                        },
                    },
                },
            ]

            const { user } = renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            indexRatesStrippedMockSuccess(undefined, rates),
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({
                                contract: mockContractWithLinkedRateDraft({
                                    contractSubmissionType: 'HEALTH_PLAN',
                                }),
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/test-abc-123/edit/rate-details`,
                    },
                    featureFlags: {
                        'rate-edit-unlock': false,
                    },
                }
            )

            //Making sure page loads
            await screen.findByText('Rate Details')
            expect(
                screen.getByText(
                    'Was this rate certification included with another submission?'
                )
            ).toBeInTheDocument()

            //Click the yes button and assert it's clickable and checked
            const yesRadioButton = screen.getByRole('radio', {
                name: 'Yes, this rate certification is part of another submission',
            })
            expect(yesRadioButton).toBeInTheDocument()
            await user.click(yesRadioButton)
            expect(yesRadioButton).toBeChecked()

            // Assert the dropdown has rendered
            await waitFor(() => {
                expect(
                    screen.getByText('Which rate certification was it?')
                ).toBeInTheDocument()
                expect(screen.getByRole('combobox')).toBeInTheDocument()
            })

            // Assert the options menu is open when clicked
            const dropdown = screen.getByRole('combobox')
            expect(dropdown).toBeInTheDocument()
            await user.click(dropdown)
            const dropdownMenu = screen.getByRole('listbox')
            expect(dropdownMenu).toBeInTheDocument()

            // Assert options are present
            const dropdownOptions = screen.getAllByRole('option')
            expect(dropdownOptions).toHaveLength(3)

            expect(dropdownOptions[0]).toHaveTextContent('First-Position-Rate')
            expect(dropdownOptions[1]).toHaveTextContent('Second-Position-Rate')
            expect(dropdownOptions[2]).toHaveTextContent('Third-Position-Rate')
        })

        it('omits withdrawn rates from the dropdown options', async () => {
            const rates: RateStripped[] = [
                {
                    ...strippedRateDataMock(),
                    id: 'test-id-123',
                    stateNumber: 1,
                    consolidatedStatus: 'WITHDRAWN',
                    reviewStatus: 'WITHDRAWN',
                    latestSubmittedRevision: {
                        ...strippedRateDataMock().latestSubmittedRevision,
                        submitInfo: {
                            __typename: 'UpdateInformation',
                            updatedAt: '2022-04-10T00:00:00.000Z',
                            updatedBy: {
                                email: 'aang@example.com',
                                role: 'ADMIN_USER',
                                familyName: 'Hotman',
                                givenName: 'Iroh',
                            },
                            updatedReason: 'Resubmit',
                        },
                        formData: {
                            ...strippedRateDataMock().latestSubmittedRevision
                                .formData,
                            rateCertificationName: 'Third-Position-Rate',
                        },
                    },
                },
                {
                    ...strippedRateDataMock(),
                    id: 'test-id-124',
                    stateNumber: 2,
                    latestSubmittedRevision: {
                        ...strippedRateDataMock().latestSubmittedRevision,
                        submitInfo: {
                            __typename: 'UpdateInformation',
                            updatedAt: '2024-04-10T00:00:00.000Z',
                            updatedBy: {
                                email: 'aang@example.com',
                                role: 'STATE_USER',
                                familyName: 'Airman',
                                givenName: 'Aang',
                            },
                            updatedReason: 'Resubmit',
                        },
                        formData: {
                            ...strippedRateDataMock().latestSubmittedRevision
                                .formData,
                            rateCertificationName: 'First-Position-Rate',
                        },
                    },
                },
                {
                    ...strippedRateDataMock(),
                    id: 'test-id-125',
                    stateNumber: 3,
                    latestSubmittedRevision: {
                        ...strippedRateDataMock().latestSubmittedRevision,
                        submitInfo: {
                            __typename: 'UpdateInformation',
                            updatedAt: '2024-04-08T00:00:00.000Z',
                            updatedBy: {
                                email: 'aang@example.com',
                                role: 'STATE_USER',
                                familyName: 'Airman',
                                givenName: 'Aang',
                            },
                            updatedReason: 'Resubmit',
                        },
                        formData: {
                            ...strippedRateDataMock().latestSubmittedRevision
                                .formData,
                            rateCertificationName: 'Second-Position-Rate',
                        },
                    },
                },
            ]

            const { user } = renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            indexRatesStrippedMockSuccess(undefined, rates),
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({
                                contract: mockContractWithLinkedRateDraft({
                                    contractSubmissionType: 'HEALTH_PLAN',
                                }),
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/test-abc-123/edit/rate-details`,
                    },
                    featureFlags: {
                        'rate-edit-unlock': false,
                    },
                }
            )

            //Making sure page loads
            await screen.findByText('Rate Details')
            expect(
                screen.getByText(
                    'Was this rate certification included with another submission?'
                )
            ).toBeInTheDocument()

            //Click the yes button and assert it's clickable and checked
            const yesRadioButton = screen.getByRole('radio', {
                name: 'Yes, this rate certification is part of another submission',
            })
            expect(yesRadioButton).toBeInTheDocument()
            await user.click(yesRadioButton)
            expect(yesRadioButton).toBeChecked()

            // Assert the dropdown has rendered
            await waitFor(() => {
                expect(
                    screen.getByText('Which rate certification was it?')
                ).toBeInTheDocument()
                expect(screen.getByRole('combobox')).toBeInTheDocument()
            })

            // Assert the options menu is open when clicked
            const dropdown = screen.getByRole('combobox')
            expect(dropdown).toBeInTheDocument()
            await user.click(dropdown)
            const dropdownMenu = screen.getByRole('listbox')
            expect(dropdownMenu).toBeInTheDocument()

            // Assert options are present
            const dropdownOptions = screen.getAllByRole('option')
            expect(dropdownOptions).toHaveLength(2)
        })

        it('removes the selected option from the dropdown list', async () => {
            const rateID = 'test-abc-123'
            const { user } = renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            indexRatesStrippedMockSuccess(),
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchDraftRateMockSuccess({ id: rateID }),
                            fetchContractMockSuccess({
                                contract: {
                                    ...mockContractPackageDraft(),
                                    id: 'test-abc-123',
                                    contractSubmissionType: 'HEALTH_PLAN',
                                },
                            }),
                            fetchDraftRateMockSuccess({
                                id: rateID,
                                draftRevision: {
                                    ...rateRevisionDataMock(),
                                    formData: {
                                        ...rateRevisionDataMock().formData,
                                        rateDocuments: [
                                            {
                                                s3URL: 's3://bucketname/one-one/one-one.png',
                                                name: 'one one',
                                                sha256: 'fakeSha1',
                                            },
                                            {
                                                s3URL: 's3://bucketname/one-two/one-two.png',
                                                name: 'one two',
                                                sha256: 'fakeSha2',
                                            },
                                            {
                                                s3URL: 's3://bucketname/one-three/one-three.png',
                                                name: 'one three',
                                                sha256: 'fakeSha3',
                                            },
                                        ],
                                    },
                                },
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/test-abc-123/edit/rate-details`,
                    },
                    featureFlags: {
                        'rate-edit-unlock': false,
                    },
                }
            )

            //Making sure page loads
            await screen.findByText('Rate Details')
            expect(
                screen.getByText(
                    'Was this rate certification included with another submission?'
                )
            ).toBeInTheDocument()

            //Click the yes button to trigger dropdown
            const yesRadioButton = screen.getByRole('radio', {
                name: 'Yes, this rate certification is part of another submission',
            })
            await user.click(yesRadioButton)

            // Assert that the selected value is removed from the list of options
            const dropdown = screen.getByRole('combobox')
            expect(dropdown).toBeInTheDocument()
            await user.click(dropdown)
            const option = screen
                .getByRole('listbox')
                .querySelector('#react-select-2-option-0')

            await user.click(option!)

            await waitFor(() => {
                expect(screen.getByRole('listbox')).toBeInTheDocument()
                expect(option).not.toBeInTheDocument()
            })
        })

        it('returns the unselected option to the dropdown list', async () => {
            const rateID = 'test-abc-123'
            const { user } = renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            indexRatesStrippedMockSuccess(),
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchDraftRateMockSuccess({ id: rateID }),
                            fetchContractMockSuccess({
                                contract: {
                                    ...mockContractPackageDraft(),
                                    id: 'test-abc-123',
                                    contractSubmissionType: 'HEALTH_PLAN',
                                },
                            }),
                            fetchDraftRateMockSuccess({
                                id: rateID,
                                draftRevision: {
                                    ...rateRevisionDataMock(),
                                    formData: {
                                        ...rateRevisionDataMock().formData,
                                        rateDocuments: [
                                            {
                                                s3URL: 's3://bucketname/one-one/one-one.png',
                                                name: 'one one',
                                                sha256: 'fakeSha1',
                                            },
                                            {
                                                s3URL: 's3://bucketname/one-two/one-two.png',
                                                name: 'one two',
                                                sha256: 'fakeSha2',
                                            },
                                            {
                                                s3URL: 's3://bucketname/one-three/one-three.png',
                                                name: 'one three',
                                                sha256: 'fakeSha3',
                                            },
                                        ],
                                    },
                                },
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/test-abc-123/edit/rate-details`,
                    },
                    featureFlags: {
                        'rate-edit-unlock': false,
                    },
                }
            )

            //Making sure page loads
            await screen.findByText('Rate Details')
            expect(
                screen.getByText(
                    'Was this rate certification included with another submission?'
                )
            ).toBeInTheDocument()

            //Click the yes button to trigger dropdown
            const yesRadioButton = screen.getByRole('radio', {
                name: 'Yes, this rate certification is part of another submission',
            })
            await user.click(yesRadioButton)

            // Checking that the selected value is removed from the list of options
            const dropdown = screen.getByRole('combobox')
            expect(dropdown).toBeInTheDocument()
            await user.click(dropdown)
            const option = screen
                .getByRole('listbox')
                .querySelector('#react-select-2-option-0')

            await user.click(option!)

            const clearSelectionButton = screen
                .getByRole('combobox')
                .querySelector('.select__clear-indicator')

            await user.click(clearSelectionButton!)

            const open = screen
                .getByRole('combobox')
                .querySelector('.select__dropdown-indicator')

            await user.click(open!)
            expect(screen.getByRole('listbox')).toBeInTheDocument()

            await waitFor(() => {
                const options = screen.getAllByRole('option')
                expect(options).toHaveLength(3)
            })
        })

        it('link rate radio group should be disabled depending on the rate status', async () => {
            renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({
                                contract: {
                                    ...mockContractPackageDraft({
                                        contractSubmissionType: 'HEALTH_PLAN',
                                        draftRates: [
                                            draftRateDataMock({
                                                parentContractID:
                                                    'test-abc-123',
                                                status: 'UNLOCKED',
                                                consolidatedStatus: 'UNLOCKED',
                                            }),
                                            draftRateDataMock({
                                                parentContractID:
                                                    'this-is-a-linked-rate',
                                                status: 'SUBMITTED',
                                                consolidatedStatus: 'SUBMITTED',
                                            }),
                                            draftRateDataMock({
                                                parentContractID:
                                                    'test-abc-123',
                                                status: 'DRAFT',
                                                consolidatedStatus: 'DRAFT',
                                            }),
                                        ],
                                    }),
                                    id: 'test-abc-123',
                                },
                            }),
                            updateDraftContractRatesMockSuccess({
                                contract: {
                                    id: 'test-abc-123',
                                },
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/test-abc-123/edit/rate-details`,
                    },
                    featureFlags: {
                        'rate-edit-unlock': false,
                    },
                }
            )

            await screen.findByText('Rate Details')

            const linkRateRadioGroup =
                screen.getAllByTestId('linkRateRadioGroup')
            //Unlocked rate should be disabled
            expect(linkRateRadioGroup[0]).toBeDisabled()
            //Linked rate should be enabled regardless of status
            expect(linkRateRadioGroup[1]).not.toBeDisabled()
            //Should be enabled since its a draft
            expect(linkRateRadioGroup[2]).not.toBeDisabled()

            //We only have one disabled radio group so expect to find only one message
            expect(
                screen.getAllByText(
                    'If you need to change your response, contact CMS.'
                )
            ).toHaveLength(1)
        })
    })

    describe('error summary displays as expected', () => {
        it('when rate previously submitted question is not answered', async () => {
            const contractID = 'test-abc-123'
            const { user } = renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({
                                contract: {
                                    ...mockContractPackageDraft(),
                                    id: contractID,
                                    contractSubmissionType: 'HEALTH_PLAN',
                                    draftRates: [], //clear out rates
                                },
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/${contractID}/edit/rate-details`,
                    },
                    featureFlags: {
                        'rate-edit-unlock': false,
                    },
                }
            )

            await screen.findByText('Rate Details')
            expect(
                screen.getByText(
                    'Was this rate certification included with another submission?'
                )
            ).toBeInTheDocument()

            // do nothing and try to continue to trigger validations
            await user.click(
                screen.getByRole('button', {
                    name: 'Continue',
                })
            )
            await screen.findByTestId('error-summary')

            // check that both inline and error summary validations appear for radio buttons being empty
            expect(
                screen.getAllByText('You must select yes or no')
            ).toHaveLength(2)

            // check that focus travels to radio buttons when clicking error in summary
            await user.click(
                screen.getByRole('link', {
                    name: 'You must select yes or no',
                })
            )

            expect(
                screen.getByLabelText(
                    'No, this rate certification was not included with any other submissions'
                )
            ).toHaveFocus()
        })

        it('when rate previously submitted question is answered with YES', async () => {
            const contractID = 'test-abc-123'
            const { user } = renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({
                                contract: {
                                    ...mockContractPackageDraft(),
                                    id: contractID,
                                    contractSubmissionType: 'HEALTH_PLAN',
                                    draftRates: [], //clear out rates
                                },
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/${contractID}/edit/rate-details`,
                    },
                    featureFlags: {
                        'rate-edit-unlock': false,
                    },
                }
            )

            await screen.findByText('Rate Details')

            // select yes and trigger validations
            await user.click(
                screen.getByRole('radio', {
                    name: 'Yes, this rate certification is part of another submission',
                })
            )
            await screen.findByText('Which rate certification was it?')
            await user.click(
                screen.getByRole('button', {
                    name: 'Continue',
                })
            )

            // check that both inline and error summary validations appear for dropdown being empty
            await screen.findByTestId('error-summary')
            expect(
                screen.getAllByText('You must select a rate certification')
            ).toHaveLength(2)

            // check that focus travels to dropdown when clicking link from summary
            expect(
                screen.getByRole('link', {
                    name: 'You must select a rate certification',
                })
            ).toBeInTheDocument()

            await user.click(
                screen.getByRole('link', {
                    name: 'You must select a rate certification',
                })
            )

            expect(
                screen.getByRole('combobox', { name: /linked rate/ })
            ).toBeInTheDocument()
            expect(
                screen.getByRole('combobox', { name: /linked rate/ })
            ).toHaveFocus()
        })

        it('when rate previously submitted question is answered with NO', async () => {
            const contract = mockContractPackageDraft()
            contract.id = 'test-abc-123'
            contract.draftRevision!.formData.dsnpContract = true
            const { user } = renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({
                                contract: {
                                    ...contract,
                                    contractSubmissionType: 'HEALTH_PLAN',
                                    draftRates: [], //clear out rates
                                },
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/${contract.id}/edit/rate-details`,
                    },
                    featureFlags: {
                        'rate-edit-unlock': false,
                        dsnp: true,
                    },
                }
            )

            await screen.findByText('Rate Details')

            // select no and trigger validations
            await user.click(
                screen.getByRole('radio', {
                    name: 'No, this rate certification was not included with any other submissions',
                })
            )
            await user.click(
                screen.getByRole('button', {
                    name: 'Continue',
                })
            )

            // check that general form errors appear both in summary and inline
            await screen.findByTestId('error-summary')
            expect(
                screen.getAllByText('You must upload a rate certification')
            ).toHaveLength(2)
            expect(
                screen.queryByText(
                    'Only one document is allowed for a rate certification. You must remove documents before continuing.'
                )
            ).not.toBeInTheDocument()
            expect(
                screen.getAllByText(
                    'You must select which rate(s) are included in this certification'
                )
            ).toHaveLength(2)
            expect(
                screen.getAllByText('You must choose a rate certification type')
            ).toHaveLength(2)
            expect(
                screen.getAllByText(
                    'You must select at least one Medicaid population'
                )
            ).toHaveLength(2)
            expect(
                screen.getAllByText(
                    "You must select whether you're certifying rates or rate ranges"
                )
            ).toHaveLength(2)
            expect(
                screen.getAllByText('You must select an actuarial firm')
            ).toHaveLength(2)
            // check that linked rates errors do not appear
            expect(
                screen.queryAllByText('You must select a rate certification')
            ).toHaveLength(0)
        })
    })

    describe('handles multiple actuary contacts', () => {
        it('should be able to add and remove additional actuary contacts', async () => {
            const rateID = 'test-abc-123'
            const { user } = renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchDraftRateMockSuccess({ id: rateID }),
                            fetchContractMockSuccess({
                                contract: {
                                    ...mockContractPackageDraft(),
                                    id: 'test-abc-123',
                                    contractSubmissionType: 'HEALTH_PLAN',
                                },
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/test-abc-123/edit/rate-details`,
                    },
                    featureFlags: {
                        'rate-edit-unlock': false,
                    },
                }
            )

            //Making sure page loads
            await screen.findByText('Rate Details')
            expect(
                screen.getByText(
                    'Was this rate certification included with another submission?'
                )
            ).toBeInTheDocument()

            //Clicking no for the proper form flow
            const noRadioButton = screen.getByRole('radio', {
                name: 'No, this rate certification was not included with any other submissions',
            })
            expect(noRadioButton).toBeInTheDocument()
            await user.click(noRadioButton)
            expect(noRadioButton).toBeChecked()

            //Add actuary contact button should render
            const addActuaryContact = screen.getByRole('button', {
                name: 'Add a certifying actuary',
            })
            expect(addActuaryContact).toBeInTheDocument()

            await user.click(addActuaryContact)

            //Additional actuary contacts
            const contacts = screen.getAllByTestId('addtnl-actuary-contact')
            expect(contacts).toHaveLength(2)

            //Adding another addtional actuary contact
            await user.click(addActuaryContact)

            const contactsPostClick = screen.getAllByTestId(
                'addtnl-actuary-contact'
            )
            expect(contactsPostClick).toHaveLength(3)

            //Testing removal of actuary contact
            const removeButtons = screen.getAllByTestId('removeContactBtn')
            expect(removeButtons).toHaveLength(3)
            await user.click(removeButtons[0])

            const removeButtonsPostRemoval =
                screen.getAllByTestId('removeContactBtn')
            expect(removeButtonsPostRemoval).toHaveLength(2)
        })
    })

    describe('handles withdrawn rates', () => {
        const withdrawnRates = mockWithdrawnRates()
        it('renders withdrawn rates', async () => {
            renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({
                                contract: {
                                    ...mockContractWithLinkedRateDraft(),
                                    id: 'test-abc-123',
                                    contractSubmissionType: 'HEALTH_PLAN',
                                    withdrawnRates,
                                },
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/test-abc-123/edit/rate-details`,
                    },
                    featureFlags: {
                        'rate-edit-unlock': false,
                    },
                }
            )

            await screen.findByText('Rate Details')
            expect(
                screen.getByText(
                    'Was this rate certification included with another submission?'
                )
            ).toBeInTheDocument()

            // expect withdrawn rates to be on the screen
            expect(
                screen.getByRole('heading', {
                    level: 3,
                    name: /WITHDRAWN-RATE-1-NAME/,
                })
            ).toBeInTheDocument()
            expect(
                screen.getByRole('heading', {
                    level: 3,
                    name: /WITHDRAWN-RATE-2-NAME/,
                })
            ).toBeInTheDocument()
        })
    })

    describe('handles medicaid populations for D-SNP associated rates', () => {
        it('renders rate Medicaid populations question', async () => {
            const contract = mockContractPackageDraft()
            contract.draftRevision!.formData.dsnpContract = true
            renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({
                                contract: {
                                    ...contract,
                                    id: 'test-abc-123',
                                    contractSubmissionType: 'HEALTH_PLAN',
                                },
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/test-abc-123/edit/rate-details`,
                    },
                    featureFlags: {
                        'rate-edit-unlock': false,
                        dsnp: true,
                    },
                }
            )

            await screen.findByText('Rate Details')
            // rate Medicaid populations question to be present
            expect(
                screen.getByText(
                    'Which Medicaid populations are included in this rate certification?'
                )
            ).toBeInTheDocument()
        })

        it('does not render rate Medicaid populations question without dsnp', async () => {
            const contract = mockContractPackageDraft()
            contract.draftRevision!.formData.dsnpContract = false
            renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_RATE_DETAILS}
                        element={<RateDetails type="MULTI" />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({
                                contract: {
                                    ...contract,
                                    id: 'test-abc-123',
                                    contractSubmissionType: 'HEALTH_PLAN',
                                },
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/health-plan/test-abc-123/edit/rate-details`,
                    },
                    featureFlags: {
                        'rate-edit-unlock': false,
                        dsnp: true,
                    },
                }
            )

            await screen.findByText('Rate Details')
            // rate Medicaid populations question to not be present
            expect(
                screen.queryByText(
                    'Which Medicaid populations are included in this rate certification'
                )
            ).not.toBeInTheDocument()
        })
    })
})
