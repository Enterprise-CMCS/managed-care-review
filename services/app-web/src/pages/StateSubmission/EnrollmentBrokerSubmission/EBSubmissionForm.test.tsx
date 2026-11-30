import { RoutesRecord } from '@mc-review/constants'
import {
    mockContractPackageDraft,
    fetchCurrentUserMock,
    fetchContractWithQuestionsMockSuccess,
    fetchContractMockSuccess,
} from '@mc-review/mocks'
import { act, screen } from '@testing-library/react'
import { NavigateFunction, Routes, Route } from 'react-router-dom'
import { renderWithProviders } from '../../../testHelpers'
import { SubmissionSideNav } from '../../SubmissionSideNav'
import { StateSubmissionForm } from '../StateSubmissionForm'

describe('EBSubmissionForm', () => {
    it('routes EB drafts to each EB form page', async () => {
        let testNavigate: NavigateFunction
        const mockContract = {
            ...mockContractPackageDraft(),
            id: '12',
            contractSubmissionType: 'ENROLLMENT_BROKER' as const,
        }

        renderWithProviders(
            <Routes>
                <Route element={<SubmissionSideNav />}>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_EDIT_TOP_LEVEL}
                        element={<StateSubmissionForm />}
                    />
                </Route>
            </Routes>,
            {
                apolloProvider: {
                    mocks: [
                        fetchCurrentUserMock({ statusCode: 200 }),
                        fetchContractWithQuestionsMockSuccess({
                            contract: mockContract,
                        }),
                        fetchContractMockSuccess({ contract: mockContract }),
                    ],
                },
                routerProvider: {
                    route: '/submissions/eb/12/edit/contract-details',
                },
                featureFlags: { 'enrollment-broker-submissions': true },
                navigate: (nav) => (testNavigate = nav),
            }
        )

        expect(
            await screen.findByTestId('eb-submission-form-page')
        ).toBeInTheDocument()
        expect(screen.getByTestId('contractDetails')).toBeInTheDocument()

        await act(async () => {
            await testNavigate('/submissions/eb/12/edit/associated-contracts')
        })
        expect(
            await screen.findByTestId('associatedContracts')
        ).toBeInTheDocument()

        await act(async () => {
            await testNavigate('/submissions/eb/12/edit/contacts')
        })
        expect(
            await screen.findByRole('heading', { name: 'State contacts' })
        ).toBeInTheDocument()

        await act(async () => {
            await testNavigate('/submissions/eb/12/edit/review-and-submit')
        })
        expect(await screen.findByText('Review and submit')).toBeInTheDocument()
    })
})
