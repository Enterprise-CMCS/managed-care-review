import { createRef } from 'react'
import { ModalRef } from '@trussworks/react-uswds'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import {
    mockContractPackageDraft,
    mockContractPackageSubmitted,
} from '@mc-review/mocks'
import { UnlockSubmitModal } from './UnlockSubmitModal'
import { renderWithProviders } from '../../testHelpers'
import { Location } from 'react-router-dom'
import { ApolloClient } from '@apollo/client'
import {
    FetchContractDocument,
    FetchContractWithQuestionsDocument,
} from '../../gen/gqlClient'
import {
    submitContractMockError,
    submitContractMockSuccess,
} from '@mc-review/mocks'
import {
    unlockContractMockError,
    unlockContractMockSuccess,
} from '@mc-review/mocks'

describe('UnlockSubmitModal', () => {
    // mock implementation so we can clear it between tests, otherwise the last tests will count function calls from previous tests.
    const mockSetIsSubmitting = vi.fn().mockImplementation(vi.fn())
    afterEach(() => {
        vi.clearAllMocks()
    })

    describe('initial submission modal', () => {
        it('displays correct modal when submitting initial submission', async () => {
            const modalRef = createRef<ModalRef>()
            const handleOpen = () =>
                modalRef.current?.toggleModal(undefined, true)
            renderWithProviders(
                <UnlockSubmitModal
                    submissionData={mockContractPackageDraft()}
                    modalType="SUBMIT_CONTRACT"
                    modalRef={modalRef}
                    setIsSubmitting={mockSetIsSubmitting}
                />
            )
            await waitFor(() => handleOpen())
            const dialog = screen.getByRole('dialog')
            await waitFor(() => expect(dialog).toHaveClass('is-visible'))

            const confirmSubmit = screen.getByTestId(
                'submit_contract-modal-submit'
            )
            expect(confirmSubmit).toBeInTheDocument()
            expect(screen.getByText('Ready to submit?')).toBeInTheDocument()
            expect(
                screen.getByText(
                    'Submitting this contract will send it to CMS to begin their review.'
                )
            ).toBeInTheDocument()
        })

        it('redirects if submission succeeds', async () => {
            let testLocation: Location
            const modalRef = createRef<ModalRef>()
            const handleOpen = () =>
                modalRef.current?.toggleModal(undefined, true)
            renderWithProviders(
                <UnlockSubmitModal
                    submissionData={mockContractPackageDraft()}
                    modalType="SUBMIT_CONTRACT"
                    modalRef={modalRef}
                    setIsSubmitting={mockSetIsSubmitting}
                />,
                {
                    apolloProvider: {
                        mocks: [
                            submitContractMockSuccess({
                                id: mockContractPackageDraft().id,
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/${
                            mockContractPackageDraft().id
                        }/review-and-submit`,
                    },
                    location: (location) => (testLocation = location),
                }
            )

            await waitFor(() => handleOpen())
            const dialog = screen.getByRole('dialog')
            await waitFor(() => expect(dialog).toHaveClass('is-visible'))

            await userEvent.click(
                screen.getByTestId('submit_contract-modal-submit')
            )

            await waitFor(() =>
                expect(testLocation.pathname).toBe(
                    `/submissions/health-plan/${mockContractPackageDraft().id}`
                )
            )
            await waitFor(() =>
                expect(testLocation.search).toBe(
                    '?showTempSubmissionSuccessBanner=true'
                )
            )
        })
        it('refetches the contract, then redirects if submission succeeds, but failed sending emails', async () => {
            let testLocation: Location
            // Record where the user is when the refetch runs, it must happen before the redirect
            let pathnameAtRefetch: string | undefined
            const refetchSpy = vi
                .spyOn(ApolloClient.prototype, 'refetchQueries')
                .mockImplementation(() => {
                    pathnameAtRefetch = testLocation.pathname
                    return Promise.resolve([]) as unknown as ReturnType<
                        ApolloClient['refetchQueries']
                    >
                })
            const modalRef = createRef<ModalRef>()
            const handleOpen = () =>
                modalRef.current?.toggleModal(undefined, true)
            renderWithProviders(
                <UnlockSubmitModal
                    submissionData={mockContractPackageDraft()}
                    modalType="SUBMIT_CONTRACT"
                    modalRef={modalRef}
                    setIsSubmitting={mockSetIsSubmitting}
                />,
                {
                    apolloProvider: {
                        mocks: [
                            submitContractMockError({
                                id: mockContractPackageDraft().id,
                                error: {
                                    code: 'INTERNAL_SERVER_ERROR',
                                    cause: 'EMAIL_ERROR',
                                },
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `submissions/${
                            mockContractPackageDraft().id
                        }/review-and-submit`,
                    },
                    location: (location) => (testLocation = location),
                }
            )

            await waitFor(() => handleOpen())
            const dialog = screen.getByRole('dialog')
            await waitFor(() => expect(dialog).toHaveClass('is-visible'))

            await userEvent.click(
                screen.getByTestId('submit_contract-modal-submit')
            )

            await waitFor(() =>
                expect(testLocation.pathname).toBe(
                    `/submissions/health-plan/${mockContractPackageDraft().id}`
                )
            )
            await waitFor(() =>
                expect(testLocation.search).toBe(
                    '?showTempSubmissionSuccessBanner=true'
                )
            )
            expect(refetchSpy).toHaveBeenCalledWith({
                include: [
                    FetchContractDocument,
                    FetchContractWithQuestionsDocument,
                ],
            })
            expect(pathnameAtRefetch).toBe(
                `submissions/${mockContractPackageDraft().id}/review-and-submit`
            )
            refetchSpy.mockRestore()
        })
        it('displays modal alert banner error if submit api request fails', async () => {
            const modalRef = createRef<ModalRef>()
            const handleOpen = () =>
                modalRef.current?.toggleModal(undefined, true)
            renderWithProviders(
                <UnlockSubmitModal
                    submissionData={mockContractPackageDraft()}
                    modalType="SUBMIT_CONTRACT"
                    modalRef={modalRef}
                    setIsSubmitting={mockSetIsSubmitting}
                />,
                {
                    apolloProvider: {
                        mocks: [
                            submitContractMockError({
                                id: mockContractPackageDraft().id,
                            }),
                        ],
                    },
                }
            )
            await waitFor(() => handleOpen())
            const dialog = screen.getByRole('dialog')
            await waitFor(() => expect(dialog).toHaveClass('is-visible'))

            await userEvent.click(
                screen.getByTestId('submit_contract-modal-submit')
            )

            expect(
                await screen.findByText('Error attempting to submit.')
            ).toBeInTheDocument()
            expect(
                screen.queryByRole('heading', {
                    name: /Submission error/,
                })
            ).toBeInTheDocument()
            await waitFor(() =>
                expect(mockSetIsSubmitting).toHaveBeenCalledTimes(2)
            )
        })
    })

    describe('CHIP-only initial submission modal', () => {
        it('displays correct modal when submitting CHIP-only submission', async () => {
            const modalRef = createRef<ModalRef>()
            const handleOpen = () =>
                modalRef.current?.toggleModal(undefined, true)
            renderWithProviders(
                <UnlockSubmitModal
                    submissionData={mockContractPackageDraft()}
                    modalType="SUBMIT_CHIP_ONLY"
                    modalRef={modalRef}
                    setIsSubmitting={mockSetIsSubmitting}
                />
            )
            await waitFor(() => handleOpen())
            const dialog = screen.getByRole('dialog')
            await waitFor(() => expect(dialog).toHaveClass('is-visible'))

            expect(screen.getByText('Ready to submit?')).toBeInTheDocument()
            expect(
                screen.getByText(
                    'Once you submit, your submission will be locked. CMS must unlock it before you can edit your responses.'
                )
            ).toBeInTheDocument()
            expect(
                screen.getByText(
                    'We will send an email with the following information:'
                )
            ).toBeInTheDocument()
            expect(
                screen.queryByTestId('unlockSubmitModalInput')
            ).not.toBeInTheDocument()
            expect(
                screen.getByTestId('submit_chip_only-modal-submit')
            ).toHaveTextContent('Submit')
        })

        it('redirects to submission summary if CHIP-only submission succeeds', async () => {
            let testLocation: Location
            const modalRef = createRef<ModalRef>()
            const handleOpen = () =>
                modalRef.current?.toggleModal(undefined, true)
            renderWithProviders(
                <UnlockSubmitModal
                    submissionData={mockContractPackageDraft()}
                    modalType="SUBMIT_CHIP_ONLY"
                    modalRef={modalRef}
                    setIsSubmitting={mockSetIsSubmitting}
                />,
                {
                    apolloProvider: {
                        mocks: [
                            submitContractMockSuccess({
                                id: mockContractPackageDraft().id,
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `/submissions/${
                            mockContractPackageDraft().id
                        }/review-and-submit`,
                    },
                    location: (location) => (testLocation = location),
                }
            )

            await waitFor(() => handleOpen())
            const dialog = screen.getByRole('dialog')
            await waitFor(() => expect(dialog).toHaveClass('is-visible'))

            await userEvent.click(
                screen.getByTestId('submit_chip_only-modal-submit')
            )

            await waitFor(() =>
                expect(testLocation.pathname).toBe(
                    `/submissions/health-plan/${mockContractPackageDraft().id}`
                )
            )
            await waitFor(() =>
                expect(testLocation.search).toBe(
                    '?showTempSubmissionSuccessBanner=true'
                )
            )
        })
    })

    describe('CHIP-only resubmission modal', () => {
        it('displays the CHIP-only description plus a summary-of-changes textarea', async () => {
            const modalRef = createRef<ModalRef>()
            const handleOpen = () =>
                modalRef.current?.toggleModal(undefined, true)
            renderWithProviders(
                <UnlockSubmitModal
                    submissionData={mockContractPackageDraft()}
                    modalType="RESUBMIT_CHIP_ONLY"
                    modalRef={modalRef}
                    setIsSubmitting={mockSetIsSubmitting}
                />
            )
            await waitFor(() => handleOpen())
            const dialog = screen.getByRole('dialog')
            await waitFor(() => expect(dialog).toHaveClass('is-visible'))

            // Reuses the SUBMIT_CHIP_ONLY description verbatim
            expect(screen.getByText('Ready to submit?')).toBeInTheDocument()
            expect(
                screen.getByText(
                    'Once you submit, your submission will be locked. CMS must unlock it before you can edit your responses.'
                )
            ).toBeInTheDocument()
            // The only material difference: input is shown for the change summary
            expect(
                screen.getByTestId('unlockSubmitModalInput')
            ).toBeInTheDocument()
            expect(
                screen.getByText(
                    'Provide summary of all changes made to this contract'
                )
            ).toBeInTheDocument()
        })

        it('shows a validation error when resubmitting without a change summary', async () => {
            const modalRef = createRef<ModalRef>()
            const handleOpen = () =>
                modalRef.current?.toggleModal(undefined, true)
            renderWithProviders(
                <UnlockSubmitModal
                    submissionData={mockContractPackageDraft()}
                    modalType="RESUBMIT_CHIP_ONLY"
                    modalRef={modalRef}
                    setIsSubmitting={mockSetIsSubmitting}
                />
            )
            await waitFor(() => handleOpen())
            const dialog = screen.getByRole('dialog')
            await waitFor(() => expect(dialog).toHaveClass('is-visible'))

            await userEvent.click(
                screen.getByTestId('resubmit_chip_only-modal-submit')
            )

            expect(
                await screen.findByText('You must provide a summary of changes')
            ).toBeInTheDocument()
        })
    })

    describe('unlock submission modal', () => {
        it('displays correct modal when unlocking submission', async () => {
            const modalRef = createRef<ModalRef>()
            const handleOpen = () =>
                modalRef.current?.toggleModal(undefined, true)
            renderWithProviders(
                <UnlockSubmitModal
                    modalRef={modalRef}
                    modalType="UNLOCK_CONTRACT"
                    submissionData={mockContractPackageSubmitted()}
                />
            )
            await waitFor(() => handleOpen())
            const dialog = screen.getByRole('dialog')
            await waitFor(() => expect(dialog).toHaveClass('is-visible'))

            expect(
                screen.getByText('Reason for unlocking submission')
            ).toBeInTheDocument()
            expect(
                screen.getByText('Provide reason for unlocking')
            ).toBeInTheDocument()
            expect(
                screen.getByTestId('unlockSubmitModalInput')
            ).toBeInTheDocument()
            expect(
                screen.getByTestId('unlock_contract-modal-submit')
            ).toHaveTextContent('Unlock')
        })

        it('displays form validation error when submitting without a unlock reason', async () => {
            const modalRef = createRef<ModalRef>()
            const handleOpen = () =>
                modalRef.current?.toggleModal(undefined, true)
            renderWithProviders(
                <UnlockSubmitModal
                    modalRef={modalRef}
                    modalType="UNLOCK_CONTRACT"
                    submissionData={mockContractPackageSubmitted()}
                />
            )
            await waitFor(() => handleOpen())
            await screen.findByTestId('unlockSubmitModalInput')

            const modalSubmit = screen.getByTestId(
                'unlock_contract-modal-submit'
            )
            expect(modalSubmit).toHaveTextContent('Unlock')
            await userEvent.click(modalSubmit)
            const dialog = screen.getByRole('dialog')
            await waitFor(() => {
                expect(dialog).toHaveClass('is-visible')
            })
            expect(
                await screen.findByText(
                    'You must provide a reason for unlocking this submission'
                )
            ).toBeInTheDocument()
        })

        it('draws focus to unlock reason input when form validation errors exist', async () => {
            const modalRef = createRef<ModalRef>()
            const handleOpen = () =>
                modalRef.current?.toggleModal(undefined, true)
            renderWithProviders(
                <UnlockSubmitModal
                    modalRef={modalRef}
                    modalType="UNLOCK_CONTRACT"
                    submissionData={mockContractPackageSubmitted()}
                />
            )

            await waitFor(() => handleOpen())
            screen.getByText('Provide reason for unlocking')

            const textbox = await screen.findByTestId('unlockSubmitModalInput')

            // submit without entering anything
            await userEvent.click(
                screen.getByTestId('unlock_contract-modal-submit')
            )

            expect(
                await screen.findByText(
                    'You must provide a reason for unlocking this submission'
                )
            ).toBeInTheDocument()

            // check focus after error
            await waitFor(() => {
                expect(textbox).toHaveFocus()
            })
        })

        it('displays no modal alert banner error if unlock api request succeeds', async () => {
            const modalRef = createRef<ModalRef>()
            const handleOpen = () =>
                modalRef.current?.toggleModal(undefined, true)
            renderWithProviders(
                <UnlockSubmitModal
                    modalRef={modalRef}
                    modalType="UNLOCK_CONTRACT"
                    submissionData={mockContractPackageSubmitted()}
                />,
                {
                    apolloProvider: {
                        mocks: [
                            unlockContractMockSuccess({
                                id: mockContractPackageSubmitted().id,
                                reason: 'Test unlock summary',
                            }),
                        ],
                    },
                }
            )
            await waitFor(() => handleOpen())
            const dialog = screen.getByRole('dialog')
            await waitFor(() => {
                expect(dialog).toHaveClass('is-visible')
            })

            await userEvent.type(
                screen.getByTestId('unlockSubmitModalInput'),
                'Test unlock summary'
            )

            await userEvent.click(
                screen.getByTestId('unlock_contract-modal-submit')
            )

            // the popup dialog should be hidden again
            await waitFor(() => {
                const dialog = screen.queryByRole('dialog', { hidden: true })
                expect(dialog).toHaveClass('is-hidden')
            })

            expect(
                screen.queryByText(
                    'Error attempting to unlock. Submission may be already unlocked. Please refresh and try again.'
                )
            ).not.toBeInTheDocument()
        })

        it('displays modal alert banner error if unlock api request fails', async () => {
            const modalRef = createRef<ModalRef>()
            const handleOpen = () =>
                modalRef.current?.toggleModal(undefined, true)
            renderWithProviders(
                <UnlockSubmitModal
                    modalRef={modalRef}
                    modalType="UNLOCK_CONTRACT"
                    submissionData={mockContractPackageSubmitted()}
                />,
                {
                    apolloProvider: {
                        mocks: [
                            unlockContractMockError({
                                id: mockContractPackageSubmitted().id,
                                reason: 'Test unlock summary',
                            }),
                        ],
                    },
                }
            )
            await waitFor(() => handleOpen())
            const dialog = screen.getByRole('dialog')
            await waitFor(() => expect(dialog).toHaveClass('is-visible'))

            await userEvent.type(
                screen.getByTestId('unlockSubmitModalInput'),
                'Test unlock summary'
            )

            await userEvent.click(
                screen.getByTestId('unlock_contract-modal-submit')
            )

            await waitFor(() => {
                expect(
                    screen.queryByRole('heading', {
                        name: /Unlock error/,
                    })
                ).toBeInTheDocument()
                expect(
                    screen.queryByText('Error attempting to unlock.')
                ).toBeInTheDocument()
            })
        })
        it('does not display modal alert banner error if unlock succeeds, but fails sending emails', async () => {
            const modalRef = createRef<ModalRef>()
            const handleOpen = () =>
                modalRef.current?.toggleModal(undefined, true)
            renderWithProviders(
                <UnlockSubmitModal
                    modalRef={modalRef}
                    modalType="UNLOCK_CONTRACT"
                    submissionData={mockContractPackageSubmitted()}
                />,
                {
                    apolloProvider: {
                        mocks: [
                            unlockContractMockError({
                                id: mockContractPackageSubmitted().id,
                                reason: 'Test unlock summary',
                                error: {
                                    code: 'INTERNAL_SERVER_ERROR',
                                    cause: 'EMAIL_ERROR',
                                },
                            }),
                        ],
                    },
                }
            )
            await waitFor(() => handleOpen())
            const dialog = screen.getByRole('dialog')
            await waitFor(() => expect(dialog).toHaveClass('is-visible'))

            await userEvent.type(
                screen.getByTestId('unlockSubmitModalInput'),
                'Test unlock summary'
            )

            await userEvent.click(
                screen.getByTestId('unlock_contract-modal-submit')
            )

            await waitFor(() => {
                expect(
                    screen.queryByRole('heading', {
                        name: /Unlock error/,
                    })
                ).not.toBeInTheDocument()
                expect(
                    screen.queryByText('Error attempting to unlock.')
                ).not.toBeInTheDocument()
            })

            await waitFor(() => expect(dialog).toHaveClass('is-hidden'))
        })
    })

    describe('resubmit unlocked submission modal', () => {
        it('displays correct modal when re-submitting unlocked health plan submission', async () => {
            const modalRef = createRef<ModalRef>()
            const handleOpen = () =>
                modalRef.current?.toggleModal(undefined, true)
            renderWithProviders(
                <UnlockSubmitModal
                    submissionData={mockContractPackageDraft()}
                    modalType="RESUBMIT_CONTRACT"
                    modalRef={modalRef}
                    setIsSubmitting={mockSetIsSubmitting}
                />
            )
            await waitFor(() => handleOpen())
            const dialog = screen.getByRole('dialog')
            await waitFor(() => expect(dialog).toHaveClass('is-visible'))

            expect(screen.getByText('Summarize changes')).toBeInTheDocument()
            expect(
                screen.getByText(
                    'Once you submit, this contract will be sent to CMS for review and you will no longer be able to make changes.'
                )
            ).toBeInTheDocument()
            expect(
                screen.getByText(
                    'Provide summary of all changes made to this contract'
                )
            ).toBeInTheDocument()
            expect(
                screen.getByTestId('unlockSubmitModalInput')
            ).toBeInTheDocument()
            expect(
                screen.getByTestId('resubmit_contract-modal-submit')
            ).toHaveTextContent('Resubmit')
        })
        it('displays correct modal when re-submitting unlocked EQRO submission', async () => {
            const modalRef = createRef<ModalRef>()
            const handleOpen = () =>
                modalRef.current?.toggleModal(undefined, true)
            renderWithProviders(
                <UnlockSubmitModal
                    submissionData={mockContractPackageDraft({
                        contractSubmissionType: 'EQRO',
                    })}
                    modalType="RESUBMIT_EQRO_CONTRACT"
                    modalRef={modalRef}
                    setIsSubmitting={mockSetIsSubmitting}
                />
            )
            await waitFor(() => handleOpen())
            const dialog = screen.getByRole('dialog')
            await waitFor(() => expect(dialog).toHaveClass('is-visible'))

            expect(screen.getByText('Summarize changes')).toBeInTheDocument()
            expect(
                screen.getByText(
                    "When you resubmit, your submission will be sent to CMS for review and you won't be able to make further changes."
                )
            ).toBeInTheDocument()
            expect(screen.getByText('Summary of changes')).toBeInTheDocument()
            expect(
                screen.getByText('Include all changes made to this submission')
            ).toBeInTheDocument()
            expect(
                screen.getByTestId('unlockSubmitModalInput')
            ).toBeInTheDocument()
            expect(
                screen.getByTestId('resubmit_eqro_contract-modal-submit')
            ).toHaveTextContent('Resubmit')
        })
        it('displays form validation error when submitting without an submission summary', async () => {
            const modalRef = createRef<ModalRef>()
            const handleOpen = () =>
                modalRef.current?.toggleModal(undefined, true)
            renderWithProviders(
                <UnlockSubmitModal
                    submissionData={mockContractPackageDraft()}
                    modalType="RESUBMIT_CONTRACT"
                    modalRef={modalRef}
                    setIsSubmitting={mockSetIsSubmitting}
                />
            )
            await waitFor(() => handleOpen())
            const dialog = screen.getByRole('dialog')
            await waitFor(() => expect(dialog).toHaveClass('is-visible'))

            expect(screen.getByRole('dialog')).toHaveClass('is-visible')
            expect(screen.getByText('Summarize changes')).toBeInTheDocument()

            await userEvent.click(
                screen.getByTestId('resubmit_contract-modal-submit')
            )

            expect(
                await screen.findByText('You must provide a summary of changes')
            ).toBeInTheDocument()
        })
        it('draws focus to submitted summary textarea when form validation errors exist', async () => {
            const modalRef = createRef<ModalRef>()
            const handleOpen = () =>
                modalRef.current?.toggleModal(undefined, true)
            renderWithProviders(
                <UnlockSubmitModal
                    submissionData={mockContractPackageDraft()}
                    modalType="RESUBMIT_CONTRACT"
                    modalRef={modalRef}
                    setIsSubmitting={mockSetIsSubmitting}
                />
            )

            await waitFor(() => handleOpen())
            const dialog = screen.getByRole('dialog')
            await waitFor(() => expect(dialog).toHaveClass('is-visible'))

            const textbox = screen.getByTestId('unlockSubmitModalInput')

            // submit without entering anything
            await userEvent.click(
                screen.getByTestId('resubmit_contract-modal-submit')
            )

            expect(
                await screen.findByText('You must provide a summary of changes')
            ).toBeInTheDocument()

            // check focus after error
            await waitFor(() => {
                expect(textbox).toHaveFocus()
            })
        })
        it('displays modal alert banner error if resubmit api request fails', async () => {
            const modalRef = createRef<ModalRef>()
            const handleOpen = () =>
                modalRef.current?.toggleModal(undefined, true)
            renderWithProviders(
                <UnlockSubmitModal
                    modalRef={modalRef}
                    modalType="RESUBMIT_CONTRACT"
                    submissionData={mockContractPackageDraft()}
                />,
                {
                    apolloProvider: {
                        mocks: [
                            submitContractMockError({
                                id: mockContractPackageDraft().id,
                            }),
                        ],
                    },
                }
            )
            await waitFor(() => handleOpen())
            const dialog = screen.getByRole('dialog')
            await waitFor(() => expect(dialog).toHaveClass('is-visible'))

            await userEvent.type(
                screen.getByTestId('unlockSubmitModalInput'),
                'Test unlock resubmit'
            )

            await userEvent.click(
                screen.getByTestId('resubmit_contract-modal-submit')
            )

            await waitFor(() => {
                expect(
                    screen.queryByRole('heading', {
                        name: /Resubmission error/,
                    })
                ).toBeInTheDocument()
            })
        })
        it('redirects if submission succeeds on unlocked contract', async () => {
            let testLocation: Location
            const modalRef = createRef<ModalRef>()
            const handleOpen = () =>
                modalRef.current?.toggleModal(undefined, true)

            renderWithProviders(
                <UnlockSubmitModal
                    submissionData={mockContractPackageDraft()}
                    modalType="RESUBMIT_CONTRACT"
                    modalRef={modalRef}
                    setIsSubmitting={mockSetIsSubmitting}
                />,
                {
                    apolloProvider: {
                        mocks: [
                            submitContractMockSuccess({
                                id: mockContractPackageDraft().id,
                                submittedReason: 'Test submission summary',
                            }),
                        ],
                    },
                    routerProvider: {
                        route: `submissions/${
                            mockContractPackageDraft().id
                        }/review-and-submit`,
                    },
                    location: (location) => (testLocation = location),
                }
            )
            await waitFor(() => handleOpen())
            const dialog = screen.getByRole('dialog')
            await waitFor(() => expect(dialog).toHaveClass('is-visible'))

            await userEvent.type(
                screen.getByTestId('unlockSubmitModalInput'),
                'Test submission summary'
            )

            await userEvent.click(
                screen.getByTestId('resubmit_contract-modal-submit')
            )

            await waitFor(() =>
                expect(
                    screen.getByRole('dialog', { hidden: true })
                ).toHaveClass('is-hidden')
            )

            await waitFor(() =>
                expect(mockSetIsSubmitting).toHaveBeenCalledTimes(2)
            )

            await waitFor(() =>
                expect(testLocation.pathname).toBe(
                    `/submissions/health-plan/${mockContractPackageDraft().id}`
                )
            )
            await waitFor(() => expect(testLocation.search).toBe(''))
        })
    })
})
