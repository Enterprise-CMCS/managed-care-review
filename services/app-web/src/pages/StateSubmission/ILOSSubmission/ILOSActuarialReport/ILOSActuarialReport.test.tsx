import { fireEvent, screen, waitFor } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { Location, Route, Routes } from 'react-router-dom'
import { GraphQLError } from 'graphql'
import type { Mock } from 'vitest'
import type { ApolloLink } from '@apollo/client'
import selectEvent from 'react-select-event'
import { RoutesRecord } from '@mc-review/constants'
import {
    fetchContractMockSuccess,
    fetchCurrentUserMock,
    mockContractPackageDraft,
} from '@mc-review/mocks'
import {
    getExternalInputFromDateRange,
    renderWithProviders,
    TEST_PDF_FILE,
} from '../../../../testHelpers'
import {
    CreateContractDocument,
    CreateContractMutation,
    CreateContractMutationVariables,
    UpdateContractDraftRevisionDocument,
    UpdateContractDraftRevisionMutation,
} from '../../../../gen/gqlClient'
import { ILOSActuarialReport } from './ILOSActuarialReport'
import { Header } from '../../../../components/Header'
import { NewSubmissionForm } from '../../SharedSubmissionComponents/NewSubmissionForm/NewSubmissionForm'

// An ILOS draft with every field on the first page saved
const ilosDraft = (() => {
    const draft = mockContractPackageDraft({
        id: 'ilos-draft-123',
        contractSubmissionType: 'ILOS',
    })
    if (!draft.draftRevision) {
        throw new Error('mockContractPackageDraft returned no draftRevision')
    }
    draft.draftRevision.formData = {
        ...draft.draftRevision.formData,
        ilosRateDateStart: '2023-07-01',
        ilosRateDateEnd: '2024-06-30',
        ilosDocuments: [
            {
                __typename: 'GenericDocument',
                id: 'ilos-report',
                name: 'ilos-report.pdf',
                s3URL: 's3://bucketname/key/ilos-report.pdf',
                s3BucketName: 'bucketname',
                s3Key: 'key/ilos-report.pdf',
                sha256: 'fakesha',
                dateAdded: '2024-02-17T00:00:00.000Z',
                downloadURL: 'https://fakes3.com/key/ilos-report.pdf',
            },
        ],
    }
    return draft
})()

// Where Save & Continue should land for the draft above
const ASSOCIATED_RATE_CERTIFICATIONS_PATH =
    '/submissions/ilos/ilos-draft-123/edit/associated-rate-certifications'

// Records each createContract call so tests can check its variables and call count
type CreateContractResultFn = Mock<
    (
        variables: CreateContractMutationVariables
    ) => ApolloLink.Result<CreateContractMutation>
>

const createContractSuccess: ApolloLink.Result<CreateContractMutation> = {
    data: {
        createContract: {
            __typename: 'CreateContractPayload',
            contract: ilosDraft,
        },
    },
}

const createContractFailure: ApolloLink.Result<CreateContractMutation> = {
    errors: [new GraphQLError('Error attempting to submit.')],
}

const updateContractSuccess: ApolloLink.Result<UpdateContractDraftRevisionMutation> =
    {
        data: {
            updateContractDraftRevision: {
                __typename: 'UpdateContractDraftRevisionPayload',
                contract: ilosDraft,
            },
        },
    }

const updateContractMock = {
    request: {
        query: UpdateContractDraftRevisionDocument,
        variables: () => true,
    },
    result: updateContractSuccess,
}

// PMAP is one of the default mock user's state (MN) programs
const PMAP_ID = 'd95394e5-44d1-45df-8151-1cc1ee66f100'

// The input the page should send to createContract after fillOutValidForm
const expectedCreateInput = {
    input: {
        contractSubmissionType: 'ILOS',
        submissionType: 'CONTRACT_AND_RATES',
        contractType: 'BASE',
        submissionDescription: '',
        programIDs: [PMAP_ID],
        ilosRateDateStart: '2023-07-01',
        ilosRateDateEnd: '2024-06-30',
        ilosDocuments: [
            {
                name: 'testFile.pdf',
                s3URL: expect.stringContaining('testFile.pdf'),
                sha256: expect.stringMatching(/.+/),
            },
        ],
    },
}

// Uploads a PDF, picks PMAP, and enters a valid rating period
const fillOutValidForm = async () => {
    await userEvent.upload(await screen.findByLabelText('Upload documents'), [
        TEST_PDF_FILE,
    ])
    await waitFor(() =>
        expect(screen.getByTestId('file-input-preview-image')).not.toHaveClass(
            'is-loading'
        )
    )

    const programSelect = screen.getByRole('combobox', {
        name: 'Programs this report covers (required)',
    })
    selectEvent.openMenu(programSelect)
    await selectEvent.select(programSelect, 'PMAP')

    // The date inputs listen for input events; set each full date in one event
    // so per-keystroke re-renders can't drop or reorder characters
    const startDateInput = getExternalInputFromDateRange(
        screen.getAllByLabelText('Start date')
    )
    fireEvent.input(startDateInput, { target: { value: '07/01/2023' } })
    const endDateInput = getExternalInputFromDateRange(
        screen.getAllByLabelText('End date')
    )
    fireEvent.input(endDateInput, { target: { value: '06/30/2024' } })

    // Fail here, not later, if a date didn't take
    expect(startDateInput).toHaveValue('07/01/2023')
    expect(endDateInput).toHaveValue('06/30/2024')
}

// A createContract mock that matches any variables and records every call,
// so tests can assert on the exact input and on how many times it ran.
const createContractSpyMock = (resultFn: CreateContractResultFn) => ({
    request: { query: CreateContractDocument, variables: () => true },
    result: resultFn,
    maxUsageCount: Number.POSITIVE_INFINITY,
})

const renderNewILOSSubmission = (
    createContractResult: CreateContractResultFn,
    onLocation?: (location: Location) => Location
) =>
    renderWithProviders(
        <Routes>
            <Route
                path={RoutesRecord.SUBMISSIONS_NEW_SUBMISSION_FORM}
                element={<ILOSActuarialReport />}
            />
            <Route
                path={RoutesRecord.SUBMISSIONS_ASSOCIATED_RATE_CERTIFICATIONS}
                element={
                    <div data-testid="associated-rate-certifications-page" />
                }
            />
        </Routes>,
        {
            apolloProvider: {
                mocks: [
                    fetchCurrentUserMock({ statusCode: 200 }),
                    fetchCurrentUserMock({ statusCode: 200 }),
                    createContractSpyMock(createContractResult),
                ],
            },
            routerProvider: { route: '/submissions/new/ilos' },
            location: onLocation,
        }
    )

describe('ILOSActuarialReport', () => {
    const renderPage = (onLocation?: (location: Location) => Location) =>
        renderWithProviders(
            <Routes>
                <Route
                    path={RoutesRecord.SUBMISSIONS_NEW_SUBMISSION_FORM}
                    element={<ILOSActuarialReport />}
                />
            </Routes>,
            {
                apolloProvider: {
                    mocks: [fetchCurrentUserMock({ statusCode: 200 })],
                },
                routerProvider: { route: '/submissions/new/ilos' },
                location: onLocation,
            }
        )

    it('renders the ILOS steps with the first step current', async () => {
        renderPage()

        expect(
            await screen.findByRole('heading', {
                level: 2,
                name: /Step\s*1\s*of 4\s*ILOS Actuarial Report/,
            })
        ).toBeInTheDocument()
        expect(
            screen.getByText('Associated rate certifications')
        ).toBeInTheDocument()
        expect(screen.getByText('Contacts')).toBeInTheDocument()
        expect(screen.getByText('Review and submit')).toBeInTheDocument()
    })

    it('shows ILOS as the contract type in the page header', async () => {
        renderWithProviders(
            <>
                <Header authMode="AWS_COGNITO" />
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_NEW_SUBMISSION_FORM}
                        element={<NewSubmissionForm />}
                    />
                </Routes>
            </>,
            {
                apolloProvider: {
                    mocks: [
                        fetchCurrentUserMock({ statusCode: 200 }),
                        fetchCurrentUserMock({ statusCode: 200 }),
                    ],
                },
                routerProvider: { route: '/submissions/new/ilos' },
            }
        )

        expect(await screen.findByTestId('contractType')).toHaveTextContent(
            'ILOS'
        )
    })

    it('returns to the dashboard on Cancel', async () => {
        let testLocation: Location | undefined
        renderPage((location) => (testLocation = location))

        await userEvent.click(
            await screen.findByRole('button', { name: 'Cancel' })
        )

        expect(testLocation?.pathname).toBe(RoutesRecord.DASHBOARD_SUBMISSIONS)
    })

    describe('Save & Continue', () => {
        it('creates an ILOS draft with the values entered', async () => {
            const createContractResult: CreateContractResultFn = vi.fn(
                () => createContractSuccess
            )
            renderNewILOSSubmission(createContractResult)

            await fillOutValidForm()
            await userEvent.click(
                screen.getByRole('button', { name: 'Save & Continue' })
            )

            await waitFor(() =>
                expect(createContractResult).toHaveBeenCalledTimes(1)
            )
            expect(createContractResult).toHaveBeenCalledWith(
                expectedCreateInput
            )
        })

        it('navigates to Associated rate certifications using the returned draft ID', async () => {
            let testLocation: Location | undefined
            renderNewILOSSubmission(
                vi.fn(() => createContractSuccess),
                (location) => (testLocation = location)
            )

            await fillOutValidForm()
            await userEvent.click(
                screen.getByRole('button', { name: 'Save & Continue' })
            )

            expect(
                await screen.findByTestId('associated-rate-certifications-page')
            ).toBeInTheDocument()
            expect(testLocation?.pathname).toBe(
                ASSOCIATED_RATE_CERTIFICATIONS_PATH
            )
        })

        it('shows the error banner and allows a retry after a failed create', async () => {
            let testLocation: Location | undefined
            const createContractResult: CreateContractResultFn = vi
                .fn()
                .mockReturnValueOnce(createContractFailure)
                .mockReturnValueOnce(createContractSuccess)
            renderNewILOSSubmission(
                createContractResult,
                (location) => (testLocation = location)
            )

            await fillOutValidForm()

            // First attempt fails: banner shows and the user stays on the page
            await userEvent.click(
                screen.getByRole('button', { name: 'Save & Continue' })
            )

            expect(await screen.findByText('System error')).toBeInTheDocument()
            expect(testLocation?.pathname).toBe('/submissions/new/ilos')
            expect(createContractResult).toHaveBeenCalledTimes(1)

            // Button is usable again once the failed request settles
            const retryButton = await screen.findByRole('button', {
                name: 'Save & Continue',
            })
            await waitFor(() =>
                expect(retryButton).not.toHaveAttribute('aria-disabled', 'true')
            )

            // Retry succeeds with the same input and navigates on
            await userEvent.click(retryButton)

            expect(
                await screen.findByTestId('associated-rate-certifications-page')
            ).toBeInTheDocument()
            expect(testLocation?.pathname).toBe(
                ASSOCIATED_RATE_CERTIFICATIONS_PATH
            )
            expect(createContractResult).toHaveBeenCalledTimes(2)
            expect(createContractResult).toHaveBeenNthCalledWith(
                2,
                expectedCreateInput
            )
        })

        it('continues an existing draft without creating another contract', async () => {
            let testLocation: Location | undefined
            const createContractResult: CreateContractResultFn = vi.fn(
                () => createContractSuccess
            )

            renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_TYPE}
                        element={<ILOSActuarialReport />}
                    />
                    <Route
                        path={
                            RoutesRecord.SUBMISSIONS_ASSOCIATED_RATE_CERTIFICATIONS
                        }
                        element={
                            <div data-testid="associated-rate-certifications-page" />
                        }
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({ contract: ilosDraft }),
                            fetchContractMockSuccess({ contract: ilosDraft }),
                            createContractSpyMock(createContractResult),
                            updateContractMock,
                        ],
                    },
                    routerProvider: {
                        route: '/submissions/ilos/ilos-draft-123/edit/type',
                    },
                    location: (location) => (testLocation = location),
                }
            )

            // Editing an existing draft uses the EDIT_FIRST variant, labelled "Continue"
            await userEvent.click(
                await screen.findByRole('button', { name: 'Continue' })
            )

            expect(
                await screen.findByTestId('associated-rate-certifications-page')
            ).toBeInTheDocument()
            expect(testLocation?.pathname).toBe(
                ASSOCIATED_RATE_CERTIFICATIONS_PATH
            )
            expect(createContractResult).not.toHaveBeenCalled()
        })
    })
})
