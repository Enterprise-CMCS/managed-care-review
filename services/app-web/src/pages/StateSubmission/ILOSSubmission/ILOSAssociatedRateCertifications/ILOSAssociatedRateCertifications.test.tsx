import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import type { MockLink } from '@apollo/client/testing'
import { Location, Route, Routes } from 'react-router-dom'
import { RoutesRecord } from '@mc-review/constants'
import {
    type ContractWithQuestions,
    type ContractFormData,
    type Rate,
    fetchContractMockSuccess,
    fetchCurrentUserMock,
    fetchRateMockSuccess,
    indexRatesStrippedMockSuccess,
    mockContractPackageDraft,
    rateDataMock,
    updateDraftContractRatesMockFail,
    updateDraftContractRatesMockSuccess,
} from '@mc-review/mocks'
import {
    getExternalInputFromDateRange,
    renderWithProviders,
} from '../../../../testHelpers'
import type { UpdateContractRateInput } from '../../../../gen/gqlClient'
import { ILOSAssociatedRateCertifications } from './ILOSAssociatedRateCertifications'

const PAGE_URL =
    '/submissions/ilos/test-abc-123/edit/associated-rate-certifications'
const CONTACTS_URL = '/submissions/ilos/test-abc-123/edit/contacts'

// The radio group is named by its legend: the context sentence, then the question
const QUESTION =
    'This actuarial cost report covers ILOS services included in a rate certification from two years ago. Was that rate certification submitted through MC-Review?'
const NO_LABEL = 'No, this rate certification was not submitted in MC-Review'
const YES_LABEL = 'Yes, this rate certification was submitted in MC-Review'
const LINK_QUESTION = 'Which rate certification was it?'
const RATING_PERIOD = 'Rating period this report covers'
const ADD_BUTTON = 'Add another associated rate certification'
// Name of every rate certification in indexRatesStrippedMockSuccess and fetchRateMockSuccess
const RATE_NAME = 'MCR-MN-0003-PMAP-RATE-20240301-20250301-AMENDMENT-20240301'

// An ILOS draft with the given linked and external rates
const ilosDraftMock = (rates?: {
    draftRates?: Rate[]
    ilosExternalRates?: ContractFormData['ilosExternalRates']
}): ContractWithQuestions => {
    const contract = mockContractPackageDraft({
        contractSubmissionType: 'ILOS',
        draftRates: rates?.draftRates ?? [],
    })
    if (contract.draftRevision) {
        contract.draftRevision.formData.ilosExternalRates =
            rates?.ilosExternalRates ?? []
    }
    return contract
}

const externalRateInput = (
    externalRate: UpdateContractRateInput['externalRate']
): UpdateContractRateInput => ({
    type: 'EXTERNAL',
    externalRate: {
        id: externalRate?.id,
        rateControlName: externalRate?.rateControlName,
        rateDateStart: externalRate?.rateDateStart,
        rateDateEnd: externalRate?.rateDateEnd,
    },
})

// A mock that answers every matching request, not only the first
const reusableMock = (
    mock: MockLink.MockedResponse
): MockLink.MockedResponse => ({
    request: mock.request,
    result: mock.result,
    maxUsageCount: Number.POSITIVE_INFINITY,
})

const renderPage = (options?: {
    contract?: ContractWithQuestions
    mocks?: MockLink.MockedResponse[]
    onLocation?: (location: Location) => Location
}) =>
    renderWithProviders(
        <Routes>
            <Route
                path={RoutesRecord.SUBMISSIONS_ASSOCIATED_RATE_CERTIFICATIONS}
                element={<ILOSAssociatedRateCertifications />}
            />
        </Routes>,
        {
            apolloProvider: {
                mocks: [
                    fetchCurrentUserMock({ statusCode: 200 }),
                    fetchContractMockSuccess({
                        contract: options?.contract ?? ilosDraftMock(),
                    }),
                    // Each rate certification dropdown fetches the state's rates
                    reusableMock(indexRatesStrippedMockSuccess()),
                    // A picked rate certification is fetched for its summary
                    ...['test-id-123', 'test-id-124', 'test-id-125'].map(
                        (rateID) =>
                            reusableMock(fetchRateMockSuccess({ id: rateID }))
                    ),
                    ...(options?.mocks ?? []),
                ],
            },
            routerProvider: { route: PAGE_URL },
            location: options?.onLocation,
        }
    )

// Opens the rate certification dropdown at comboboxIndex and picks the option at optionIndex
const selectRate = async (
    user: UserEvent,
    comboboxIndex: number,
    optionIndex: number
) => {
    await user.click(screen.getAllByRole('combobox')[comboboxIndex])
    const options = await screen.findAllByRole('option')
    await user.click(options[optionIndex])
}

// The Yes or No radio of the rate certification at rateIndex
const answerRadio = (label: string, rateIndex: number) =>
    screen.getAllByRole('radio', { name: label })[rateIndex]

// The form fields of the rate certification at rateIndex
const rateFields = (rateIndex: number) =>
    within(
        screen.getAllByTestId('associated-rate-certification-form')[rateIndex]
    )

// The date picker keeps a hidden input under the same label as the visible one
const dateInput = (label: 'Start date' | 'End date', rateIndex = 0) =>
    getExternalInputFromDateRange(
        rateFields(rateIndex).getAllByLabelText(label)
    )

// Types the rating period of the rate certification outside MC-Review at rateIndex
const typeRatingPeriod = async (
    user: UserEvent,
    startDate: string,
    endDate: string,
    rateIndex = 0
) => {
    if (startDate) {
        await user.type(dateInput('Start date', rateIndex), startDate)
    }
    if (endDate) {
        await user.type(dateInput('End date', rateIndex), endDate)
    }
}

describe('ILOSAssociatedRateCertifications', () => {
    it('shows Associated rate certifications as the current step and ILOS Actuarial Report as complete', async () => {
        renderPage()

        expect(
            await screen.findByTestId('associatedRateCertifications')
        ).toBeInTheDocument()

        const stepIndicator = document.querySelector(
            '.usa-step-indicator'
        ) as HTMLElement
        const steps = within(stepIndicator).getAllByRole('listitem')
        expect(steps).toHaveLength(4)

        // ILOS Actuarial Report: completed
        expect(steps[0]).toHaveTextContent('ILOS Actuarial Report')
        expect(steps[0]).toHaveClass('usa-step-indicator__segment--complete')

        // Associated rate certifications: current
        expect(steps[1]).toHaveTextContent('Associated rate certifications')
        expect(steps[1]).toHaveClass('usa-step-indicator__segment--current')
        expect(steps[1]).toHaveAttribute('aria-current', 'true')

        // Later steps: not started
        expect(steps[2]).toHaveTextContent('Contacts')
        expect(steps[3]).toHaveTextContent('Review and submit')
        steps.slice(2).forEach((step) => {
            expect(step).not.toHaveClass(
                'usa-step-indicator__segment--complete'
            )
            expect(step).not.toHaveClass('usa-step-indicator__segment--current')
        })
    })

    it('shows the first rate certification question, the additional section and the page actions', async () => {
        renderPage()

        expect(
            await screen.findByRole('heading', {
                name: 'Associated rate certification 1',
            })
        ).toBeInTheDocument()

        const radioGroup = screen.getByRole('radiogroup', { name: QUESTION })
        expect(within(radioGroup).getByText('Required')).toBeInTheDocument()
        const radios = within(radioGroup).getAllByRole('radio')
        expect(radios).toHaveLength(2)
        expect(radios[0]).toHaveAccessibleName(NO_LABEL)
        expect(radios[1]).toHaveAccessibleName(YES_LABEL)
        expect(radios[0]).not.toBeChecked()
        expect(radios[1]).not.toBeChecked()

        // Neither follow-up field shows before an answer
        expect(screen.queryByText(LINK_QUESTION)).not.toBeInTheDocument()
        expect(screen.queryByText(RATING_PERIOD)).not.toBeInTheDocument()
        expect(
            screen.queryByLabelText('Rate control name')
        ).not.toBeInTheDocument()

        expect(
            screen.getByRole('heading', {
                name: 'Additional associated rate certification',
            })
        ).toBeInTheDocument()
        expect(
            screen.getByRole('button', { name: ADD_BUTTON })
        ).toBeInTheDocument()

        expect(
            screen.getByRole('button', { name: 'Save as draft' })
        ).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument()
        expect(
            screen.getByRole('button', { name: 'Continue' })
        ).toBeInTheDocument()
        // Browser validation is off, the page shows its own errors
        expect(
            document.getElementById('ILOSAssociatedRateCertificationsForm')
        ).toHaveAttribute('novalidate')
    })

    it('shows a required rating period and an optional rate control name when the answer is No', async () => {
        const { user } = renderPage()

        await user.click(await screen.findByRole('radio', { name: NO_LABEL }))

        const ratingPeriod = screen.getByRole('group', { name: RATING_PERIOD })
        expect(within(ratingPeriod).getByText('Required')).toBeInTheDocument()
        expect(dateInput('Start date')).toHaveValue('')
        expect(dateInput('End date')).toHaveValue('')

        expect(screen.getByLabelText('Rate control name')).toBeInTheDocument()
        expect(screen.getByText('Optional')).toBeInTheDocument()
        const rateControlNameHint = screen.getByRole('note', {
            name: 'Rate control name',
        })
        expect(rateControlNameHint).toHaveTextContent(
            'Enter the rate control name assigned to your rate submission by CMS.'
        )
        expect(rateControlNameHint).toHaveTextContent(
            'Washington_BHO_20200101-20201231_Certification_20191002'
        )
        expect(screen.queryByText(LINK_QUESTION)).not.toBeInTheDocument()
        expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    })

    it('shows a required rate certification dropdown and a summary of the picked rate when the answer is Yes', async () => {
        const { user } = renderPage()

        await user.click(await screen.findByRole('radio', { name: YES_LABEL }))

        expect(screen.getByText(LINK_QUESTION)).toBeInTheDocument()
        expect(screen.queryByText(RATING_PERIOD)).not.toBeInTheDocument()
        expect(
            screen.queryByLabelText('Rate control name')
        ).not.toBeInTheDocument()
        expect(
            screen.queryByRole('heading', { name: `Rate ID: ${RATE_NAME}` })
        ).not.toBeInTheDocument()

        await user.click(screen.getByRole('combobox'))
        const options = await screen.findAllByRole('option')
        expect(options).toHaveLength(3)
        await user.click(options[0])

        expect(
            await screen.findByRole('heading', {
                name: `Rate ID: ${RATE_NAME}`,
            })
        ).toBeInTheDocument()
        const summary = document.getElementById(
            'linked-rate-test-id-123'
        ) as HTMLElement
        expect(within(summary).getByText('Submission date')).toBeInTheDocument()
        expect(within(summary).getByText('Rating period')).toBeInTheDocument()
        expect(
            within(summary).queryByRole('table', { name: 'Rate certification' })
        ).not.toBeInTheDocument()

        // Clearing the dropdown removes the summary, picking the same rate again brings it back
        await user.click(
            document.querySelector('.select__clear-indicator') as HTMLElement
        )
        expect(
            screen.queryByRole('heading', { name: `Rate ID: ${RATE_NAME}` })
        ).not.toBeInTheDocument()
        await selectRate(user, 0, 0)
        expect(
            await screen.findByRole('heading', {
                name: `Rate ID: ${RATE_NAME}`,
            })
        ).toBeInTheDocument()
    })

    it('adds and removes additional rate certifications', async () => {
        const { user } = renderPage()

        const addButton = await screen.findByRole('button', {
            name: ADD_BUTTON,
        })
        await user.click(addButton)
        await user.click(addButton)

        expect(
            screen.getByRole('heading', {
                name: 'Associated rate certification 2',
            })
        ).toBeInTheDocument()
        expect(
            screen.getByRole('heading', {
                name: 'Associated rate certification 3',
            })
        ).toBeInTheDocument()
        // Each additional rate certification asks the same question, unanswered
        expect(
            screen.getAllByRole('radiogroup', { name: QUESTION })
        ).toHaveLength(3)
        expect(screen.queryAllByRole('radio', { checked: true })).toHaveLength(
            0
        )
        expect(screen.queryByText(LINK_QUESTION)).not.toBeInTheDocument()
        expect(screen.queryByText(RATING_PERIOD)).not.toBeInTheDocument()
        // The newest question takes focus
        expect(answerRadio(NO_LABEL, 2)).toHaveFocus()
        // The button stays
        expect(addButton).toBeInTheDocument()

        // Rate certifications 2 and 3 are outside MC-Review, only the third has a start date
        await user.click(answerRadio(NO_LABEL, 1))
        await user.click(answerRadio(NO_LABEL, 2))
        await user.type(dateInput('Start date', 2), '05/05/2025')

        // The first rate certification cannot be removed
        const removeButtons = screen.getAllByRole('button', {
            name: 'Remove rate certification',
        })
        expect(removeButtons).toHaveLength(2)
        await user.click(removeButtons[0])

        // The third rate certification moves up into second place with its own start date
        expect(
            screen.queryByRole('heading', {
                name: 'Associated rate certification 3',
            })
        ).not.toBeInTheDocument()
        expect(screen.getAllByRole('radiogroup')).toHaveLength(2)
        expect(dateInput('Start date', 1)).toHaveValue('05/05/2025')
        expect(addButton).toHaveFocus()
    })

    it('shows a validation error for each rate certification without an answer', async () => {
        let testLocation: Location | undefined
        const { user } = renderPage({
            onLocation: (location) => (testLocation = location),
        })

        await user.click(
            await screen.findByRole('button', { name: ADD_BUTTON })
        )
        await user.click(screen.getByRole('button', { name: 'Continue' }))

        const errorSummary = await screen.findByTestId('error-summary')
        expect(
            within(errorSummary).getAllByText('You must select yes or no')
        ).toHaveLength(2)
        // Two in the summary, one inline under each question
        expect(screen.getAllByText('You must select yes or no')).toHaveLength(4)
        expect(
            screen.getByRole('button', { name: 'Continue' })
        ).toHaveAttribute('aria-disabled', 'true')
        expect(testLocation?.pathname).toBe(PAGE_URL)

        // Each summary message moves focus to its question
        const summaryLinks = within(errorSummary).getAllByRole('link', {
            name: 'You must select yes or no',
        })
        await user.click(summaryLinks[1])
        expect(answerRadio(NO_LABEL, 1)).toHaveFocus()

        // Answering a question clears its error
        await user.click(answerRadio(NO_LABEL, 1))
        await waitFor(() => {
            expect(
                screen.getAllByText('You must select yes or no')
            ).toHaveLength(2)
        })
    })

    it('shows validation errors for each rate certification dropdown left empty', async () => {
        const { user } = renderPage()

        await user.click(await screen.findByRole('radio', { name: YES_LABEL }))
        await user.click(screen.getByRole('button', { name: ADD_BUTTON }))
        await user.click(answerRadio(YES_LABEL, 1))
        await user.click(screen.getByRole('button', { name: 'Continue' }))

        const errorSummary = await screen.findByTestId('error-summary')
        const summaryLinks = within(errorSummary).getAllByRole('link', {
            name: 'You must select a rate certification',
        })
        expect(summaryLinks).toHaveLength(2)
        // Two in the summary, one inline under each dropdown
        expect(
            screen.getAllByText('You must select a rate certification')
        ).toHaveLength(4)
        // Each summary message moves focus to its dropdown
        await user.click(summaryLinks[1])
        expect(screen.getAllByRole('combobox')[1]).toHaveFocus()

        // Picking a rate certification clears its error
        await selectRate(user, 0, 0)
        await waitFor(() => {
            expect(
                screen.getAllByText('You must select a rate certification')
            ).toHaveLength(2)
        })
    })

    it.each([
        {
            description: 'the start date is empty',
            startDate: '',
            endDate: '12/31/2025',
            field: 'rateDateStart',
            error: 'You must enter a start date',
        },
        {
            description: 'the end date is incomplete',
            startDate: '01/01/2025',
            endDate: '12/31/',
            field: 'rateDateEnd',
            error: 'The end date must be in MM/DD/YYYY format, like 01/01/2030',
        },
        {
            description: 'the end date is before the start date',
            startDate: '01/01/2025',
            endDate: '12/31/2024',
            field: 'rateDateEnd',
            error: 'The end date must come after the start date',
        },
    ])(
        'shows a rating period validation error when $description',
        async ({ startDate, endDate, field, error }) => {
            let testLocation: Location | undefined
            const { user } = renderPage({
                onLocation: (location) => (testLocation = location),
            })

            await user.click(
                await screen.findByRole('radio', { name: NO_LABEL })
            )
            await typeRatingPeriod(user, startDate, endDate)
            await user.click(screen.getByRole('button', { name: 'Continue' }))

            const errorSummary = await screen.findByTestId('error-summary')
            // One in the summary, one inline under the date field
            expect(screen.getAllByText(error)).toHaveLength(2)
            // No other error, such as an end date error for a missing start date
            expect(within(errorSummary).getAllByRole('link')).toHaveLength(1)
            expect(
                screen.getByRole('button', { name: 'Continue' })
            ).toHaveAttribute('aria-disabled', 'true')
            expect(testLocation?.pathname).toBe(PAGE_URL)

            // The summary message moves focus to the visible date picker input
            await user.click(
                within(errorSummary).getByRole('link', { name: error })
            )
            expect(
                document.getElementById(`rateForms.0.${field}`)
            ).toHaveFocus()
        }
    )

    it('saves linked and outside MC-Review rate certifications in page order and continues to Contacts', async () => {
        let testLocation: Location | undefined
        const { user } = renderPage({
            mocks: [
                updateDraftContractRatesMockSuccess({
                    contract: ilosDraftMock(),
                    updatedRates: [
                        { type: 'LINK', rateID: 'test-id-123' },
                        { type: 'LINK', rateID: 'test-id-125' },
                        externalRateInput({
                            rateControlName: 'RCN-2025-01',
                            rateDateStart: '2025-01-01',
                            rateDateEnd: '2025-12-31',
                        }),
                    ],
                }),
            ],
            onLocation: (location) => (testLocation = location),
        })

        await user.click(await screen.findByRole('radio', { name: YES_LABEL }))
        await selectRate(user, 0, 0)
        await user.click(screen.getByRole('button', { name: ADD_BUTTON }))
        await user.click(answerRadio(YES_LABEL, 1))
        // test-id-123 is already picked, so the options are test-id-124 and test-id-125
        await user.click(screen.getAllByRole('combobox')[1])
        const options = await screen.findAllByRole('option')
        expect(options).toHaveLength(2)
        await user.click(options[1])
        await user.click(screen.getByRole('button', { name: ADD_BUTTON }))
        await user.click(answerRadio(NO_LABEL, 2))
        await typeRatingPeriod(user, '01/01/2025', '12/31/2025', 2)
        // The rate control name is saved without the spaces around it
        await user.type(
            screen.getByLabelText('Rate control name'),
            ' RCN-2025-01 '
        )
        await user.click(screen.getByRole('button', { name: 'Continue' }))

        await waitFor(() => {
            expect(testLocation?.pathname).toBe(CONTACTS_URL)
        })
    })

    it('saves the draft without validating and shows an error banner when the save fails', async () => {
        let testLocation: Location | undefined
        const { user } = renderPage({
            mocks: [
                // The API rejects the save of the one linked rate
                updateDraftContractRatesMockFail({
                    contract: ilosDraftMock(),
                    updatedRates: [{ type: 'LINK', rateID: 'test-id-123' }],
                }),
                // The additional rate certification has no answer, so it is left out of the save
                updateDraftContractRatesMockSuccess({
                    contract: ilosDraftMock(),
                    updatedRates: [{ type: 'LINK', rateID: 'test-id-123' }],
                }),
            ],
            onLocation: (location) => (testLocation = location),
        })

        await user.click(await screen.findByRole('radio', { name: YES_LABEL }))
        await selectRate(user, 0, 0)
        await user.click(screen.getByRole('button', { name: 'Save as draft' }))

        expect(await screen.findByTestId('error-alert')).toBeInTheDocument()
        expect(testLocation?.pathname).toBe(PAGE_URL)

        await user.click(screen.getByRole('button', { name: ADD_BUTTON }))
        await user.click(screen.getByRole('button', { name: 'Save as draft' }))

        expect(
            await screen.findByTestId('saveAsDraftSuccessBanner')
        ).toBeInTheDocument()
        expect(screen.queryByTestId('error-alert')).not.toBeInTheDocument()
        expect(screen.queryByTestId('error-summary')).not.toBeInTheDocument()
        expect(testLocation?.pathname).toBe(PAGE_URL)
    })

    it('loads the saved rates in position order, saves edits and replaces a rate certification whose answer is picked again', async () => {
        const contract = ilosDraftMock({
            draftRates: [
                rateDataMock(undefined, { id: 'test-id-124', ratePosition: 2 }),
            ],
            ilosExternalRates: [
                {
                    __typename: 'ILOSExternalRate',
                    id: 'external-rate-2',
                    rateControlName: 'RCN-2024-01',
                    rateDateStart: '2024-01-01',
                    rateDateEnd: '2024-12-31',
                    position: 3,
                },
                {
                    __typename: 'ILOSExternalRate',
                    id: 'external-rate-1',
                    rateControlName: 'RCN-2025-01',
                    rateDateStart: '2025-01-01',
                    rateDateEnd: '2025-12-31',
                    position: 1,
                },
            ],
        })
        const { user } = renderPage({
            contract,
            mocks: [
                updateDraftContractRatesMockSuccess({
                    contract,
                    updatedRates: [
                        // The edited external rate keeps its ID
                        externalRateInput({
                            id: 'external-rate-1',
                            rateControlName: 'RCN-2025-02',
                            rateDateStart: '2025-01-01',
                            rateDateEnd: '2026-06-30',
                        }),
                        // The external rate whose answer was picked again has nothing
                        // filled in, so it is left out and removed from the draft
                        { type: 'LINK', rateID: 'test-id-124' },
                    ],
                }),
            ],
        })

        await screen.findByRole('heading', {
            name: 'Associated rate certification 3',
        })
        expect(answerRadio(NO_LABEL, 0)).toBeChecked()
        expect(answerRadio(YES_LABEL, 1)).toBeChecked()
        expect(answerRadio(NO_LABEL, 2)).toBeChecked()
        const rateControlName =
            rateFields(0).getByLabelText('Rate control name')
        expect(rateControlName).toHaveValue('RCN-2025-01')
        expect(dateInput('Start date')).toHaveValue('01/01/2025')
        const endDate = dateInput('End date')
        expect(endDate).toHaveValue('12/31/2025')
        // The saved linked rate shows its summary under the dropdown
        expect(
            await screen.findByRole('heading', {
                name: `Rate ID: ${RATE_NAME}`,
            })
        ).toBeInTheDocument()
        expect(rateFields(2).getByLabelText('Rate control name')).toHaveValue(
            'RCN-2024-01'
        )

        await user.clear(endDate)
        await user.type(endDate, '06/30/2026')
        await user.clear(rateControlName)
        await user.type(rateControlName, 'RCN-2025-02')
        // Picking an answer again empties the rate certification
        await user.click(answerRadio(YES_LABEL, 2))
        await user.click(answerRadio(NO_LABEL, 2))
        expect(rateFields(2).getByLabelText('Rate control name')).toHaveValue(
            ''
        )
        await user.click(screen.getByRole('button', { name: 'Save as draft' }))

        expect(
            await screen.findByTestId('saveAsDraftSuccessBanner')
        ).toBeInTheDocument()
    })

    it('goes back to the ILOS Actuarial Report on Back without saving', async () => {
        let testLocation: Location | undefined
        const { user } = renderPage({
            onLocation: (location) => (testLocation = location),
        })

        await user.click(await screen.findByRole('radio', { name: NO_LABEL }))
        await user.click(screen.getByRole('button', { name: 'Back' }))

        expect(testLocation?.pathname).toBe(
            '/submissions/ilos/test-abc-123/edit/type'
        )
    })
})
