import {
    fetchContractMockSuccess,
    fetchCurrentUserMock,
    mockEQROContractPackageDraft,
    mockContractPackageDraft,
} from '@mc-review/mocks'
import { renderWithProviders } from '../../../../testHelpers'
import { EQROReviewSubmit } from './EQROReviewSubmit'
import { Route, Routes } from 'react-router-dom'
import { RoutesRecord } from '@mc-review/constants'
import { waitFor, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

it('renders EQRO fields', async () => {
    const testData = mockEQROContractPackageDraft({
        id: 'test-id',
    })

    renderWithProviders(
        <Routes>
            <Route
                path={RoutesRecord.SUBMISSIONS_REVIEW_SUBMIT}
                element={<EQROReviewSubmit />}
            />
        </Routes>,
        {
            apolloProvider: {
                mocks: [
                    fetchCurrentUserMock({ statusCode: 200 }),
                    fetchContractMockSuccess({
                        contract: testData,
                    }),
                ],
            },
            routerProvider: {
                route: '/submissions/eqro/test-id/edit/review-and-submit',
            },
        }
    )

    await waitFor(() => {
        expect(
            screen.getByText('Is this contract with a new EQRO contractor')
        ).toBeInTheDocument()
    })

    expect(
        screen.getByRole('heading', { name: 'MCR-EQRO-MN-0005' })
    ).toBeInTheDocument()

    expect(
        within(screen.getByTestId('contractExecutionStatus')).getByText(
            'Fully executed'
        )
    ).toBeInTheDocument()

    const withinInclude = within(
        screen.getByLabelText(
            'This contract action includes new or modified provisions related to the following'
        )
    )
    const withinExclude = within(
        screen.getByLabelText(
            'This contract action does NOT include new or modified provisions related to the following'
        )
    )

    //expect included provisions
    expect(
        withinInclude.getByText(
            'New optional activities to be performed on MCOs in accordance with 42 CFR § 438.358(c)'
        )
    ).toBeInTheDocument()
    expect(
        withinInclude.getByText(
            'EQR-related activities performed on the CHIP population'
        )
    ).toBeInTheDocument()

    //expect excluded provisions
    expect(
        withinExclude.getByText(
            'EQR-related activities for a new MCO managed care program'
        )
    ).toBeInTheDocument()

    // expect provisions to not be shown
    expect(
        screen.queryByText('EQR or EQR-related activities performed on MCOs')
    ).toBeNull()

    // expect review decision to not be on screen
    expect(screen.queryByLabelText('Review decision')).not.toBeInTheDocument()
})

it('does not render EQRO fields when conditions are unmet', async () => {
    const testData = mockEQROContractPackageDraft({
        id: 'test-id',
        formData: {
            populationCovered: 'MEDICAID',
            managedCareEntities: ['PCCM'],
        },
    })

    renderWithProviders(
        <Routes>
            <Route
                path={RoutesRecord.SUBMISSIONS_REVIEW_SUBMIT}
                element={<EQROReviewSubmit />}
            />
        </Routes>,
        {
            apolloProvider: {
                mocks: [
                    fetchCurrentUserMock({ statusCode: 200 }),
                    fetchContractMockSuccess({
                        contract: testData,
                    }),
                ],
            },
            routerProvider: {
                route: '/submissions/eqro/test-id/edit/review-and-submit',
            },
        }
    )

    await waitFor(() => {
        expect(
            screen.queryByText('Contract effective dates')
        ).toBeInTheDocument()
    })

    //expect provision fields to not be on screen
    expect(
        screen.queryByText(
            'This contract action includes new or modified provisions related to the following'
        )
    ).toBeNull()
    expect(
        screen.queryByText(
            'This contract action does NOT include new or modified provisions related to the following'
        )
    ).toBeNull()
})

it('renders 404 error page on health plan submission', async () => {
    const testData = mockContractPackageDraft({ id: 'test-id' })

    renderWithProviders(
        <Routes>
            <Route
                path={RoutesRecord.SUBMISSIONS_REVIEW_SUBMIT}
                element={<EQROReviewSubmit />}
            />
        </Routes>,
        {
            apolloProvider: {
                mocks: [
                    fetchCurrentUserMock({ statusCode: 200 }),
                    fetchContractMockSuccess({
                        contract: testData,
                    }),
                ],
            },
            routerProvider: {
                route: '/submissions/eqro/test-id/edit/review-and-submit',
            },
        }
    )

    await waitFor(() => {
        expect(screen.queryByText('System error')).toBeInTheDocument()
        expect(
            screen.queryByText(
                /We're having trouble loading this page. Please refresh your browser and if you continue to experience an error/
            )
        ).toBeInTheDocument()
    })
})

it('opens submit modal', async () => {
    const testData = mockEQROContractPackageDraft({
        id: 'test-id',
    })

    renderWithProviders(
        <Routes>
            <Route
                path={RoutesRecord.SUBMISSIONS_REVIEW_SUBMIT}
                element={<EQROReviewSubmit />}
            />
        </Routes>,
        {
            apolloProvider: {
                mocks: [
                    fetchCurrentUserMock({ statusCode: 200 }),
                    fetchContractMockSuccess({
                        contract: testData,
                    }),
                ],
            },
            routerProvider: {
                route: '/submissions/eqro/test-id/edit/review-and-submit',
            },
        }
    )

    await waitFor(() => {
        expect(
            screen.getByTestId('eqro-review-submit-modal-open-button')
        ).toBeInTheDocument()
    })

    await userEvent.click(
        screen.getByTestId('eqro-review-submit-modal-open-button')
    )

    expect(screen.getByText('Ready to submit?')).toBeInTheDocument()
    expect(
        screen.getByText(
            'When you click submit, your responses determine whether this submission is subject to formal CMS review and approval.'
        )
    ).toBeInTheDocument()
})
