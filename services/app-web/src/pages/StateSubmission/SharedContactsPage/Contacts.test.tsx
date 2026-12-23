import { screen, waitFor, within } from '@testing-library/react'

import { Location, Route, Routes } from 'react-router-dom'
import { RoutesRecord } from '@mc-review/constants'
import { renderWithProviders } from '../../../testHelpers/jestHelpers'
import { Contacts } from './index'
import userEvent from '@testing-library/user-event'
import {
    type ContractWithQuestions,
    fetchCurrentUserMock,
    fetchContractMockSuccess,
    mockContractPackageDraft,
    mockContractPackageUnlockedWithUnlockedType,
} from '@mc-review/mocks'
import {
    UpdateContractDraftRevisionDocument,
    type UpdateContractDraftRevisionMutation,
    type UpdateContractDraftRevisionMutationVariables,
} from '../../../gen/gqlClient'
import type { MockLink } from '@apollo/client/testing'

describe('Contacts', () => {
    it('renders without errors', async () => {
        const draftContract = mockContractPackageUnlockedWithUnlockedType()
        renderWithProviders(
            <Routes>
                <Route
                    path={RoutesRecord.SUBMISSIONS_CONTACTS}
                    element={<Contacts />}
                />
            </Routes>,
            {
                apolloProvider: {
                    mocks: [
                        fetchCurrentUserMock({ statusCode: 200 }),
                        fetchContractMockSuccess({
                            contract: {
                                ...draftContract,
                                id: '15',
                                contractSubmissionType: 'HEALTH_PLAN',
                            },
                        }),
                    ],
                },
                routerProvider: {
                    route: '/submissions/health-plan/15/edit/contacts',
                },
                featureFlags: {
                    'contact-data-model-update': true,
                },
            }
        )

        await waitFor(() => {
            expect(screen.getByTestId('state-contacts')).toBeInTheDocument()
            expect(screen.getByText('State contacts 1')).toBeInTheDocument()
            expect(screen.getByLabelText('First name')).toBeInTheDocument()
            expect(screen.getByLabelText('Last name')).toBeInTheDocument()
            expect(screen.getByLabelText('Suffix')).toBeInTheDocument()
            expect(screen.queryByLabelText('Name')).not.toBeInTheDocument()
            expect(screen.getByLabelText('Title/Role')).toBeInTheDocument()
            expect(screen.getByLabelText('Email')).toBeInTheDocument()
        })
    })

    it('displays correct form guidance for contract only submission', async () => {
        const draftContract = mockContractPackageUnlockedWithUnlockedType()
        renderWithProviders(
            <Routes>
                <Route
                    path={RoutesRecord.SUBMISSIONS_CONTACTS}
                    element={<Contacts />}
                />
            </Routes>,
            {
                apolloProvider: {
                    mocks: [
                        fetchCurrentUserMock({ statusCode: 200 }),
                        fetchContractMockSuccess({
                            contract: {
                                ...draftContract,
                                id: '15',
                                contractSubmissionType: 'HEALTH_PLAN',
                            },
                        }),
                    ],
                },
                routerProvider: {
                    route: '/submissions/health-plan/15/edit/contacts',
                },
                featureFlags: {
                    'contact-data-model-update': true,
                },
            }
        )

        // First name, last name, title/role, and email are required. Suffix is
        // optional.
        const requiredLabels = await screen.findAllByText('Required')
        expect(requiredLabels).toHaveLength(4)
        const optionalLabels = await screen.queryAllByText('Optional')
        expect(optionalLabels).toHaveLength(1)
    })

    it('checks saved mocked state contacts correctly', async () => {
        const draftContract = mockContractPackageUnlockedWithUnlockedType()
        renderWithProviders(
            <Routes>
                <Route
                    path={RoutesRecord.SUBMISSIONS_CONTACTS}
                    element={<Contacts />}
                />
            </Routes>,
            {
                apolloProvider: {
                    mocks: [
                        fetchCurrentUserMock({ statusCode: 200 }),
                        fetchContractMockSuccess({
                            contract: {
                                ...draftContract,
                                id: '15',
                                contractSubmissionType: 'HEALTH_PLAN',
                            },
                        }),
                    ],
                },
                routerProvider: {
                    route: '/submissions/health-plan/15/edit/contacts',
                },
                featureFlags: {
                    'contact-data-model-update': true,
                },
            }
        )
        await screen.findAllByText('Contacts')

        // checks the submission values in apollohelper mock
        expect(screen.getByLabelText('First name')).toHaveValue('State')
        expect(screen.getByLabelText('Last name')).toHaveValue('Contact')
        expect(screen.getByLabelText('Suffix')).toHaveValue('1')
        expect(screen.getByLabelText('Title/Role')).toHaveValue(
            'Test State Contact 1'
        )
        expect(screen.getByLabelText('Email')).toHaveValue(
            'actuarycontact1@test.com'
        )
    })

    it('should not error if whitespace added to email addresses', async () => {
        const draftContract = mockContractPackageUnlockedWithUnlockedType()
        renderWithProviders(
            <Routes>
                <Route
                    path={RoutesRecord.SUBMISSIONS_CONTACTS}
                    element={<Contacts />}
                />
            </Routes>,
            {
                apolloProvider: {
                    mocks: [
                        fetchCurrentUserMock({ statusCode: 200 }),
                        fetchContractMockSuccess({
                            contract: {
                                ...draftContract,
                                id: '15',
                                contractSubmissionType: 'HEALTH_PLAN',
                            },
                        }),
                    ],
                },
                routerProvider: {
                    route: '/submissions/health-plan/15/edit/contacts',
                },
                featureFlags: {
                    'contact-data-model-update': true,
                },
            }
        )
        await screen.findAllByText('Contacts')

        const firstName = screen.getAllByLabelText('First name')[0]
        firstName.focus()
        await userEvent.clear(firstName)
        await userEvent.paste('State')

        const lastName = screen.getAllByLabelText('Last name')[0]
        lastName.focus()
        await userEvent.clear(lastName)
        await userEvent.paste('Contact 1')

        screen.getAllByLabelText('Title/Role')[0].focus()
        await userEvent.paste('State Contact Title')
        const email = screen.getAllByLabelText('Email')[0]
        email.focus()
        await userEvent.clear(email)
        await userEvent.paste('statecontactwithtrailingwhitespace@test.com  ')

        const continueButton = screen.getByRole('button', {
            name: 'Continue',
        })

        continueButton.click()

        await waitFor(() => {
            // check that validations won't error
            expect(screen.queryAllByTestId('errorMessage')).toHaveLength(0)
            expect(
                screen.queryByText(/You must enter a valid email address/)
            ).toBeNull()

            // check that display value is trimmed which is default behavior for FieldTextInput
            expect(
                screen.queryByDisplayValue(
                    'statecontactwithtrailingwhitespace@test.com  '
                )
            ).toBeNull()
            expect(
                screen.getByDisplayValue(
                    'statecontactwithtrailingwhitespace@test.com'
                )
            ).toBeInTheDocument()
        })
    })

    it('should error and not continue if state contacts are not filled out', async () => {
        const draftContract = mockContractPackageUnlockedWithUnlockedType()
        draftContract.draftRevision.formData.stateContacts = [
            {
                __typename: 'StateContact',
                name: '',
                givenName: '',
                familyName: '',
                suffix: '',
                titleRole: '',
                email: '',
            },
        ]
        renderWithProviders(
            <Routes>
                <Route
                    path={RoutesRecord.SUBMISSIONS_CONTACTS}
                    element={<Contacts />}
                />
            </Routes>,
            {
                apolloProvider: {
                    mocks: [
                        fetchCurrentUserMock({ statusCode: 200 }),
                        fetchContractMockSuccess({
                            contract: {
                                ...draftContract,
                                id: '15',
                                contractSubmissionType: 'HEALTH_PLAN',
                            },
                        }),
                    ],
                },
                routerProvider: {
                    route: '/submissions/health-plan/15/edit/contacts',
                },
                featureFlags: {
                    'contact-data-model-update': true,
                },
            }
        )
        await screen.findAllByText('Contacts')

        const continueButton = screen.getByRole('button', { name: 'Continue' })
        expect(continueButton).not.toHaveAttribute('aria-disabled')

        await userEvent.click(continueButton)

        await waitFor(() => {
            expect(
                screen.getAllByText('You must provide a first name')
            ).toHaveLength(2)
            expect(
                screen.getAllByText('You must provide a last name')
            ).toHaveLength(2)
            expect(
                screen.getAllByText('You must provide a title/role')
            ).toHaveLength(2)
            expect(
                screen.getAllByText('You must provide an email address')
            ).toHaveLength(2)
            expect(continueButton).toHaveAttribute('aria-disabled', 'true')
        })

        await userEvent.type(screen.getByLabelText('First name'), 'Test')
        await userEvent.type(screen.getByLabelText('Last name'), 'Name')
        await userEvent.type(screen.getByLabelText('Suffix'), 'Jr.')
        await userEvent.type(screen.getByLabelText('Title/Role'), 'Test Role')
        await userEvent.type(screen.getByLabelText('Email'), 'test@example.com')

        await waitFor(() => {
            expect(continueButton).not.toHaveAttribute('aria-disabled')
        })
    })

    it('after "Add state contact" button click, should focus on the first name of the new contact', async () => {
        const draftContract = mockContractPackageUnlockedWithUnlockedType()
        renderWithProviders(
            <Routes>
                <Route
                    path={RoutesRecord.SUBMISSIONS_CONTACTS}
                    element={<Contacts />}
                />
            </Routes>,
            {
                apolloProvider: {
                    mocks: [
                        fetchCurrentUserMock({ statusCode: 200 }),
                        fetchContractMockSuccess({
                            contract: {
                                ...draftContract,
                                id: '15',
                                contractSubmissionType: 'HEALTH_PLAN',
                            },
                        }),
                    ],
                },
                routerProvider: {
                    route: '/submissions/health-plan/15/edit/contacts',
                },
                featureFlags: {
                    'contact-data-model-update': true,
                },
            }
        )
        await screen.findAllByText('Contacts')

        const addStateContactButton = screen.getByRole('button', {
            name: 'Add another state contact',
        })
        const firstContactFirstName = screen.getByLabelText('First name')
        const firstContactLastName = screen.getByLabelText('Last name')
        await userEvent.clear(firstContactFirstName)
        await userEvent.clear(firstContactLastName)

        await userEvent.type(firstContactFirstName, 'First')
        await userEvent.type(firstContactLastName, 'Person')
        firstContactFirstName.focus()
        expect(firstContactFirstName).toHaveFocus()

        addStateContactButton.click()

        await waitFor(() => {
            expect(screen.getAllByLabelText('First name')).toHaveLength(2)
            expect(screen.getAllByLabelText('Last name')).toHaveLength(2)
            expect(screen.getAllByLabelText('Suffix')).toHaveLength(2)
            const secondContactFirstName =
                screen.getAllByLabelText('First name')[1]
            const secondContactLastName =
                screen.getAllByLabelText('Last name')[1]
            const secondContactSuffix = screen.getAllByLabelText('Suffix')[1]
            expect(firstContactFirstName).toHaveValue('First')
            expect(firstContactLastName).toHaveValue('Person')
            expect(firstContactFirstName).not.toHaveFocus()

            expect(secondContactFirstName).toHaveValue('')
            expect(secondContactLastName).toHaveValue('')
            expect(secondContactSuffix).toHaveValue('')
            expect(secondContactFirstName).toHaveFocus()
        })
    })

    it('after state contact "Remove contact" button click, should focus on add new contact button', async () => {
        const draftContract = mockContractPackageUnlockedWithUnlockedType()
        renderWithProviders(
            <Routes>
                <Route
                    path={RoutesRecord.SUBMISSIONS_CONTACTS}
                    element={<Contacts />}
                />
            </Routes>,
            {
                apolloProvider: {
                    mocks: [
                        fetchCurrentUserMock({ statusCode: 200 }),
                        fetchContractMockSuccess({
                            contract: {
                                ...draftContract,
                                id: '15',
                                contractSubmissionType: 'HEALTH_PLAN',
                            },
                        }),
                    ],
                },
                routerProvider: {
                    route: '/submissions/health-plan/15/edit/contacts',
                },
                featureFlags: {
                    'contact-data-model-update': true,
                },
            }
        )
        await screen.findAllByText('Contacts')

        const addStateContactButton = screen.getByRole('button', {
            name: 'Add another state contact',
        })
        expect(addStateContactButton).toBeInTheDocument()
        await userEvent.click(addStateContactButton)

        expect(
            screen.getByRole('button', { name: 'Remove contact' })
        ).toBeInTheDocument()

        await userEvent.click(
            screen.getByRole('button', { name: 'Remove contact' })
        )

        expect(addStateContactButton).toHaveFocus()
    })

    it('when there are multiple state contacts, they should numbered', async () => {
        const draftContract = mockContractPackageUnlockedWithUnlockedType()
        draftContract.draftRevision.formData.stateContacts = [
            {
                __typename: 'StateContact',
                name: '',
                givenName: '',
                familyName: '',
                suffix: '',
                titleRole: '',
                email: '',
            },
        ]
        renderWithProviders(
            <Routes>
                <Route
                    path={RoutesRecord.SUBMISSIONS_CONTACTS}
                    element={<Contacts />}
                />
            </Routes>,
            {
                apolloProvider: {
                    mocks: [
                        fetchCurrentUserMock({ statusCode: 200 }),
                        fetchContractMockSuccess({
                            contract: {
                                ...draftContract,
                                id: '15',
                                contractSubmissionType: 'HEALTH_PLAN',
                            },
                        }),
                    ],
                },
                routerProvider: {
                    route: '/submissions/health-plan/15/edit/contacts',
                },
                featureFlags: {
                    'contact-data-model-update': true,
                },
            }
        )
        await screen.findAllByText('Contacts')

        const addStateContactButton = screen.getByRole('button', {
            name: 'Add another state contact',
        })
        addStateContactButton.click()

        await waitFor(() => {
            expect(screen.getByText(/State contacts 1/)).toBeInTheDocument()
            expect(screen.getByText('State contacts 2')).toBeInTheDocument()
        })
    })

    describe('EQRO submissions', () => {
        it('renders the contacts page for EQRO submissions', async () => {
            const draftContract = mockContractPackageUnlockedWithUnlockedType()
            renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_CONTACTS}
                        element={<Contacts />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({
                                contract: {
                                    ...draftContract,
                                    id: '15',
                                    contractSubmissionType: 'EQRO',
                                },
                            }),
                        ],
                    },
                    routerProvider: {
                        route: '/submissions/eqro/15/edit/contacts',
                    },
                    featureFlags: {
                        'contact-data-model-update': true,
                    },
                }
            )

            await waitFor(() => {
                expect(screen.getByTestId('state-contacts')).toBeInTheDocument()
                expect(screen.getByText('State contacts 1')).toBeInTheDocument()
                expect(screen.getByLabelText('First name')).toBeInTheDocument()
                expect(screen.getByLabelText('Last name')).toBeInTheDocument()
                expect(screen.getByLabelText('Suffix')).toBeInTheDocument()
                expect(screen.queryByLabelText('Name')).not.toBeInTheDocument()
                expect(screen.getByLabelText('Title/Role')).toBeInTheDocument()
                expect(screen.getByLabelText('Email')).toBeInTheDocument()
            })
        })

        // TODO: Uncomment when EQRO Contract Details Page is created.
        // it('navigates back to contract details for EQRO when back button is selected', async () => {
        //     const draftContract = mockContractPackageUnlockedWithUnlockedType()
        //
        //     renderWithProviders(
        //         <Routes>
        //             <Route
        //                 path={RoutesRecord.SUBMISSIONS_CONTACTS}
        //                 element={<Contacts />}
        //             />
        //             <Route
        //                 path={RoutesRecord.SUBMISSIONS_CONTRACT_DETAILS}
        //                 element={<div>Contract Details Page</div>}
        //             />
        //         </Routes>,
        //         {
        //             apolloProvider: {
        //                 mocks: [
        //                     fetchCurrentUserMock({ statusCode: 200 }),
        //                     fetchContractMockSuccess({
        //                         contract: {
        //                             ...draftContract,
        //                             id: '15',
        //                             contractSubmissionType: 'EQRO',
        //                         },
        //                     }),
        //                 ],
        //             },
        //             routerProvider: {
        //                 route: '/submissions/eqro/15/edit/contacts',
        //             },
        //             featureFlags: {
        //                 'contact-data-model-update': true,
        //             },
        //         }
        //     )
        //
        //     await waitFor(() => {
        //         expect(screen.getByTestId('state-contacts')).toBeInTheDocument()
        //     })
        //
        //     const backButton = screen.getByRole('button', { name: 'Back' })
        //     await userEvent.click(backButton)
        //
        //     await waitFor(() => {
        //         // Should see Contract Details page
        //         expect(screen.getByText('Contract Details Page')).toBeInTheDocument()
        //     })
        // })

        it('continues to navigate to review and submit for EQRO when the continue button is selected', async () => {
            const draftContract = mockContractPackageUnlockedWithUnlockedType()

            renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_CONTACTS}
                        element={<Contacts />}
                    />
                    <Route
                        path={RoutesRecord.SUBMISSIONS_REVIEW_SUBMIT}
                        element={<div>Review and Submit Page</div>}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({
                                contract: {
                                    ...draftContract,
                                    id: '15',
                                    contractSubmissionType: 'EQRO',
                                },
                            }),
                        ],
                    },
                    routerProvider: {
                        route: '/submissions/eqro/15/edit/contacts',
                    },
                    featureFlags: {
                        'contact-data-model-update': true,
                    },
                }
            )

            await waitFor(() => {
                expect(screen.getByTestId('state-contacts')).toBeInTheDocument()
            })

            // Fill out required fields for form validation to pass
            const firstNameInput = screen.getByLabelText('First name')
            const lastNameInput = screen.getByLabelText('Last name')
            const suffixInput = screen.getByLabelText('Suffix')
            const titleInput = screen.getByLabelText('Title/Role')
            const emailInput = screen.getByLabelText('Email')

            await userEvent.clear(firstNameInput)
            await userEvent.type(firstNameInput, 'Test')

            await userEvent.clear(lastNameInput)
            await userEvent.type(lastNameInput, 'Name')

            await userEvent.clear(suffixInput)
            await userEvent.type(suffixInput, 'Jr.')

            await userEvent.clear(titleInput)
            await userEvent.type(titleInput, 'Test Title')

            await userEvent.clear(emailInput)
            await userEvent.type(emailInput, 'test@example.com')

            const continueButton = screen.getByRole('button', {
                name: 'Continue',
            })
            await userEvent.click(continueButton)

            await waitFor(() => {
                // Navigates to Review & Submit page in the EQRO flow
                expect(
                    screen.getByText('Review and submit')
                ).toBeInTheDocument()
            })
        })
    })
    describe('ILOS submissions', () => {
        // A new ILOS draft with one empty state contact, as a state user sees it on first visit
        const ilosDraft = (): ContractWithQuestions => {
            const draft = mockContractPackageDraft()
            return {
                ...draft,
                id: '15',
                contractSubmissionType: 'ILOS',
                draftRevision: {
                    ...draft.draftRevision!,
                    formData: {
                        ...draft.draftRevision!.formData,
                        stateContacts: [],
                    },
                },
            }
        }

        // Accepts any save of this draft whose first contact has the given first name
        const updateIlosContactsMock = (
            contract: ContractWithQuestions,
            givenName: string
        ): MockLink.MockedResponse<UpdateContractDraftRevisionMutation> => ({
            request: {
                query: UpdateContractDraftRevisionDocument,
                variables: (
                    vars: UpdateContractDraftRevisionMutationVariables
                ) =>
                    vars.input.contractID === contract.id &&
                    vars.input.formData.stateContacts[0]?.givenName ===
                        givenName,
            },
            result: {
                data: {
                    updateContractDraftRevision: {
                        __typename: 'UpdateContractDraftRevisionPayload',
                        contract,
                    },
                },
            },
        })

        const renderIlosContacts = ({
            contract = ilosDraft(),
            extraMocks = [],
            onLocation,
        }: {
            contract?: ContractWithQuestions
            extraMocks?: MockLink.MockedResponse[]
            onLocation?: (location: Location) => Location
        } = {}) =>
            renderWithProviders(
                <Routes>
                    <Route
                        path={RoutesRecord.SUBMISSIONS_CONTACTS}
                        element={<Contacts />}
                    />
                </Routes>,
                {
                    apolloProvider: {
                        mocks: [
                            fetchCurrentUserMock({ statusCode: 200 }),
                            fetchContractMockSuccess({ contract }),
                            ...extraMocks,
                        ],
                    },
                    routerProvider: {
                        route: '/submissions/ilos/15/edit/contacts',
                    },
                    featureFlags: {
                        'contact-data-model-update': true,
                        'ilos-submissions': true,
                    },
                    location: onLocation,
                }
            )

        const fillInContact = async () => {
            await userEvent.type(screen.getByLabelText('First name'), 'Ada')
            await userEvent.type(screen.getByLabelText('Last name'), 'Lovelace')
            await userEvent.type(
                screen.getByLabelText('Title/Role'),
                'ILOS program lead'
            )
            await userEvent.type(
                screen.getByLabelText('Email'),
                'ada.lovelace@state.gov'
            )
        }

        it('renders the contact fields from the contact data model', async () => {
            renderIlosContacts()

            await screen.findByTestId('state-contacts')
            expect(
                screen.getByRole('heading', { name: 'State contacts' })
            ).toBeInTheDocument()
            expect(screen.getByText('State contacts 1')).toBeInTheDocument()
            expect(screen.getByLabelText('First name')).toBeInTheDocument()
            expect(screen.getByLabelText('Last name')).toBeInTheDocument()
            expect(screen.getByLabelText('Suffix')).toBeInTheDocument()
            expect(screen.getByLabelText('Title/Role')).toBeInTheDocument()
            expect(screen.getByLabelText('Email')).toBeInTheDocument()
            expect(screen.queryByLabelText('Name')).not.toBeInTheDocument()
        })

        it('shows the ILOS steps, with Contacts current and earlier steps complete', async () => {
            renderIlosContacts()
            await screen.findByTestId('state-contacts')

            const stepIndicator = document.querySelector(
                '.usa-step-indicator'
            ) as HTMLElement
            const steps = within(stepIndicator).getAllByRole('listitem')

            expect(steps.map((step) => step.textContent)).toEqual([
                expect.stringContaining('ILOS Actuarial Report'),
                expect.stringContaining('Associated rate certifications'),
                expect.stringContaining('Contacts'),
                expect.stringContaining('Review and submit'),
            ])
            expect(steps[0]).toHaveClass(
                'usa-step-indicator__segment--complete'
            )
            expect(steps[1]).toHaveClass(
                'usa-step-indicator__segment--complete'
            )
            expect(steps[2]).toHaveClass('usa-step-indicator__segment--current')
            expect(steps[3]).not.toHaveClass(
                'usa-step-indicator__segment--complete'
            )
            expect(steps[3]).not.toHaveClass(
                'usa-step-indicator__segment--current'
            )
            expect(
                within(stepIndicator).queryByText(
                    /Contract details|Rate details|Attestations|Supporting documents/
                )
            ).not.toBeInTheDocument()
        })

        it('shows errors on required fields only, and greys out Continue until they are filled in', async () => {
            renderIlosContacts()
            await screen.findByTestId('state-contacts')

            const continueButton = screen.getByRole('button', {
                name: 'Continue',
            })
            expect(continueButton).not.toHaveAttribute('aria-disabled')

            await userEvent.click(continueButton)

            // Each message shows in the error summary and next to the field
            await waitFor(() => {
                expect(
                    screen.getAllByText('You must provide a first name')
                ).toHaveLength(2)
                expect(
                    screen.getAllByText('You must provide a last name')
                ).toHaveLength(2)
                expect(
                    screen.getAllByText('You must provide a title/role')
                ).toHaveLength(2)
                expect(
                    screen.getAllByText('You must provide an email address')
                ).toHaveLength(2)
                expect(continueButton).toHaveAttribute('aria-disabled', 'true')
            })
            // Suffix is optional, so it never shows an error
            expect(screen.queryByText(/suffix/i, { selector: 'a' })).toBeNull()
            expect(screen.getByLabelText('Suffix')).not.toHaveClass(
                'usa-input--error'
            )

            await fillInContact()

            await waitFor(() => {
                expect(continueButton).not.toHaveAttribute('aria-disabled')
            })
        })

        it('adds another state contact', async () => {
            renderIlosContacts()
            await screen.findByTestId('state-contacts')

            await userEvent.click(
                screen.getByRole('button', {
                    name: 'Add another state contact',
                })
            )

            expect(
                await screen.findByText('State contacts 2')
            ).toBeInTheDocument()
            expect(screen.getAllByLabelText('First name')).toHaveLength(2)
            expect(screen.getAllByLabelText('First name')[1]).toHaveFocus()
            expect(
                screen.getByRole('button', { name: 'Remove contact' })
            ).toBeInTheDocument()
        })

        it('goes back to Associated rate certifications', async () => {
            let testLocation: Location | undefined
            renderIlosContacts({
                onLocation: (location) => (testLocation = location),
            })
            await screen.findByTestId('state-contacts')

            await userEvent.click(screen.getByRole('button', { name: 'Back' }))

            await waitFor(() =>
                expect(testLocation?.pathname).toBe(
                    '/submissions/ilos/15/edit/associated-rate-certifications'
                )
            )
        })

        it('saves the contacts and continues to Review and submit', async () => {
            const contract = ilosDraft()
            const saveResult = vi.fn(() => ({
                data: {
                    updateContractDraftRevision: {
                        __typename: 'UpdateContractDraftRevisionPayload',
                        contract,
                    },
                },
            }))
            let testLocation: Location | undefined
            renderIlosContacts({
                contract,
                extraMocks: [
                    {
                        ...updateIlosContactsMock(contract, 'Ada'),
                        result: saveResult,
                    },
                ],
                onLocation: (location) => (testLocation = location),
            })
            await screen.findByTestId('state-contacts')

            await fillInContact()
            await userEvent.click(
                screen.getByRole('button', { name: 'Continue' })
            )

            await waitFor(() =>
                expect(testLocation?.pathname).toBe(
                    '/submissions/ilos/15/edit/review-and-submit'
                )
            )
            expect(saveResult).toHaveBeenCalledTimes(1)
            expect(saveResult).toHaveBeenCalledWith(
                expect.objectContaining({
                    input: expect.objectContaining({
                        contractID: contract.id,
                        formData: expect.objectContaining({
                            stateContacts: [
                                expect.objectContaining({
                                    givenName: 'Ada',
                                    familyName: 'Lovelace',
                                    titleRole: 'ILOS program lead',
                                    email: 'ada.lovelace@state.gov',
                                }),
                            ],
                        }),
                    }),
                })
            )
        })
    })
})
