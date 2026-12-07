import { screen, waitFor, within } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { Location, Route, Routes } from 'react-router-dom'
import { RoutesRecord } from '@mc-review/constants'
import {
    fetchContractMockSuccess,
    fetchCurrentUserMock,
    mockContractFormData,
    mockContractPackageDraft,
    submitContractMockSuccess,
} from '@mc-review/mocks'
import { Contract, ContractFormData, Rate } from '../../../../gen/gqlClient'
import { renderWithProviders } from '../../../../testHelpers'
import { ILOSReviewSubmit } from './ILOSReviewSubmit'

const CONTRACT_ID = 'test-abc-123'
const PAGE_URL = `/submissions/ilos/${CONTRACT_ID}/edit/review-and-submit`
const SNBC_PROGRAM_ID = 'abbdf9b0-c49e-4c4c-bb6f-040cb7b51cce'
const PMAP_PROGRAM_ID = 'd95394e5-44d1-45df-8151-1cc1ee66f100'

const mockILOSFormData = (
    overrides?: Partial<ContractFormData>
): ContractFormData =>
    mockContractFormData({
        submissionType: 'CONTRACT_AND_RATES',
        contractType: 'BASE',
        submissionDescription: '',
        programIDs: [SNBC_PROGRAM_ID, PMAP_PROGRAM_ID],
        ilosRateDateStart: new Date('2024-01-01'),
        ilosRateDateEnd: new Date('2024-12-31'),
        ilosDocuments: [
            {
                __typename: 'GenericDocument',
                id: 'ilos-doc-1',
                name: 'ilos-cost-report.pdf',
                s3URL: 's3://bucketname/key/ilos-cost-report.pdf',
                sha256: 'fakesha',
                dateAdded: new Date('2026-11-30'),
            },
        ],
        ilosExternalRates: [],
        // The ILOS form never asks the D-SNP question
        dsnpContract: null,
        ...overrides,
    })

// A submitted rate from another submission, associated with the ILOS submission
const mockLinkedRate = (): Rate => {
    const childRate = mockContractPackageDraft().draftRates![0]
    const revision = childRate.draftRevision!
    return {
        ...childRate,
        id: 'linked-rate-id',
        parentContractID: 'another-contract-id',
        status: 'SUBMITTED',
        consolidatedStatus: 'SUBMITTED',
        draftRevision: null,
        revisions: [
            {
                ...revision,
                id: 'linked-rate-revision-id',
                rateID: 'linked-rate-id',
                formData: {
                    ...revision.formData,
                    rateType: 'NEW',
                    rateCertificationName:
                        'MCR-MN-0003-SNBC-RATE-20240101-20241231-CERTIFICATION-20231201',
                },
            },
        ],
    }
}

const mockILOSContract = (
    contractOverrides: Partial<Contract> = {},
    formDataOverrides?: Partial<ContractFormData>
): Contract => {
    const contract = mockContractPackageDraft({
        id: CONTRACT_ID,
        contractSubmissionType: 'ILOS',
        draftRates: [mockLinkedRate()],
        ...contractOverrides,
    })
    contract.draftRevision!.formData = mockILOSFormData(formDataOverrides)
    return contract
}

const renderPage = ({
    contract = mockILOSContract(),
    extraMocks = [],
    onLocation,
}: {
    contract?: Contract
    extraMocks?: ReturnType<typeof submitContractMockSuccess>[]
    onLocation?: (location: Location) => Location
} = {}) =>
    renderWithProviders(
        <Routes>
            <Route
                path={RoutesRecord.SUBMISSIONS_REVIEW_SUBMIT}
                element={<ILOSReviewSubmit />}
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
            routerProvider: { route: PAGE_URL },
            location: onLocation,
        }
    )

describe('ILOSReviewSubmit', () => {
    it('shows Review and submit as the current step and earlier steps as complete', async () => {
        renderPage()
        await screen.findByTestId('ilos-review-submit')

        const stepIndicator = document.querySelector(
            '.usa-step-indicator'
        ) as HTMLElement
        const steps = within(stepIndicator).getAllByRole('listitem')
        expect(steps).toHaveLength(4)

        expect(steps[0]).toHaveTextContent('ILOS actuarial report')
        expect(steps[1]).toHaveTextContent('Associated rate certifications')
        expect(steps[2]).toHaveTextContent('Contacts')
        steps.slice(0, 3).forEach((step) => {
            expect(step).toHaveClass('usa-step-indicator__segment--complete')
        })

        expect(steps[3]).toHaveTextContent('Review and submit')
        expect(steps[3]).toHaveClass('usa-step-indicator__segment--current')
        expect(steps[3]).toHaveAttribute('aria-current', 'true')

        // Step counter heading above the sections, e.g. "4 of 4 Review and submit"
        const stepHeading = stepIndicator.querySelector(
            '.usa-step-indicator__heading'
        ) as HTMLElement
        expect(stepHeading).toHaveTextContent(/4\s*of\s*4\s*Review and submit/)
    })

    it('does not show the submission name header used on MCP and EQRO review pages', async () => {
        renderPage()
        await screen.findByTestId('ilos-review-submit')

        expect(
            screen.queryByRole('heading', { name: 'MCR-ILOS-MN-0005' })
        ).not.toBeInTheDocument()
        expect(
            screen.queryByText(
                /determines whether this submission is subject to formal CMS review/
            )
        ).not.toBeInTheDocument()
    })

    it('shows the ILOS actuarial report section with the data entered on the form', async () => {
        renderPage()
        await screen.findByTestId('ilos-review-submit')

        const section = document.getElementById(
            'ilosActuarialReport'
        ) as HTMLElement
        expect(
            within(section).getByRole('heading', {
                level: 2,
                name: 'ILOS actuarial report',
            })
        ).toBeInTheDocument()

        const programs = within(section).getByTestId('ilosPrograms')
        expect(programs).toHaveTextContent('Programs this report covers')
        expect(programs).toHaveTextContent('SNBC')
        expect(programs).toHaveTextContent('PMAP')
        expect(
            within(section).getByTestId('ilosRatingPeriod')
        ).toHaveTextContent('ILOS rating period01/01/2024 - 12/31/2024')

        expect(
            within(section).getByRole('heading', {
                level: 3,
                name: 'Uploaded documents',
            })
        ).toBeInTheDocument()
        const table = within(section).getByRole('table', {
            name: /ILOS actuarial report/,
        })
        expect(
            within(table).getByRole('columnheader', { name: 'Date added' })
        ).toBeInTheDocument()
        expect(
            within(table).getByRole('columnheader', {
                name: 'Document category',
            })
        ).toBeInTheDocument()
        expect(
            await within(section).findByText('ilos-cost-report.pdf')
        ).toBeInTheDocument()

        expect(
            within(section).getByRole('link', { name: /Edit/ })
        ).toHaveAttribute('href', `/submissions/ilos/${CONTRACT_ID}/edit/type`)
    })

    it('leaves date added blank before submission, like the other review and submit pages', async () => {
        renderPage({
            contract: mockILOSContract(
                {},
                {
                    ilosDocuments: [
                        {
                            __typename: 'GenericDocument',
                            id: 'ilos-doc-1',
                            name: 'ilos-cost-report.pdf',
                            s3URL: 's3://bucketname/key/ilos-cost-report.pdf',
                            sha256: 'fakesha',
                            dateAdded: null,
                        },
                    ],
                }
            ),
        })
        await screen.findByTestId('ilos-review-submit')

        const table = screen.getByRole('table', {
            name: /ILOS actuarial report/,
        })
        expect(
            within(table).getByRole('columnheader', { name: 'Date added' })
        ).toBeInTheDocument()

        const row = (
            await within(table).findByText('ilos-cost-report.pdf')
        ).closest('tr') as HTMLElement
        // The date cell only has screen reader text, no visible date
        const dateCell = within(row).getAllByRole('cell')[0]
        expect(dateCell).toHaveTextContent(/^N\/A$/)
        expect(within(dateCell).getByText('N/A')).toHaveClass('srOnly')
    })

    it('shows each linked rate with the same details and documents as a health plan rate', async () => {
        renderPage()
        await screen.findByTestId('ilos-review-submit')

        const section = document.getElementById('rateDetails') as HTMLElement
        expect(
            within(section).getByRole('heading', {
                level: 2,
                name: 'Associated rate certifications',
            })
        ).toBeInTheDocument()

        // Linked rates are drawn by RateDetailsSummarySection, as on health plan pages
        const linkedRate = document.getElementById(
            'rate-details-linked-rate-revision-id'
        ) as HTMLElement
        expect(section).toContainElement(linkedRate)
        expect(
            within(linkedRate).getByRole('heading', {
                level: 3,
                name: 'Rate ID: MCR-MN-0003-SNBC-RATE-20240101-20241231-CERTIFICATION-20231201',
            })
        ).toHaveTextContent(
            'MCR-MN-0003-SNBC-RATE-20240101-20241231-CERTIFICATION-20231201'
        )
        // State users have no access to rate summaries, so the title is not a link
        expect(
            within(linkedRate).queryByRole('link', {
                name: /MCR-MN-0003-SNBC-RATE/,
            })
        ).not.toBeInTheDocument()

        const rateCertTable = within(linkedRate).getByRole('table', {
            name: /Rate certification/,
        })
        expect(
            await within(rateCertTable).findByText('rate certification')
        ).toBeInTheDocument()
        expect(
            within(rateCertTable).getByRole('columnheader', {
                name: 'Date added',
            })
        ).toBeInTheDocument()

        const supportingTable = within(linkedRate).getByRole('table', {
            name: /Rate supporting documents/,
        })
        expect(
            await within(supportingTable).findByText('rateSupporting1')
        ).toBeInTheDocument()
        expect(
            within(supportingTable).getAllByText('Rate-supporting').length
        ).toBeGreaterThan(0)

        // Same fields as a rate on a health plan submission
        expect(
            within(linkedRate).getByTestId('ratePrograms')
        ).toHaveTextContent('Rates this rate certification covers')
        expect(within(linkedRate).getByTestId('rateType')).toHaveTextContent(
            'Rate certification typeNew rate certification'
        )
        expect(
            within(linkedRate).getByTestId('ratingPeriod')
        ).toHaveTextContent('Rating period')
        expect(
            within(linkedRate).getByTestId('dateCertified')
        ).toHaveTextContent('Date certified')
        expect(
            within(linkedRate).getByTestId('rateCapitationType')
        ).toHaveTextContent(
            'Does the actuary certify capitation rates specific to each rate cell or a rate range?'
        )
        expect(
            within(linkedRate).getByTestId('certifyingActuary')
        ).toHaveTextContent('Certifying actuary')
        expect(
            within(linkedRate).getByTestId('communicationPreference')
        ).toHaveTextContent('Actuaries’ communication preference')
        expect(
            within(linkedRate).getByRole('heading', {
                level: 3,
                name: 'Rate documents',
            })
        ).toBeInTheDocument()

        // A linked rate was submitted elsewhere, so it never asks for missing data
        expect(linkedRate).not.toHaveTextContent(
            'You must provide this information'
        )
        // No download link while the ILOS submission is being edited
        expect(
            within(linkedRate).queryByRole('link', {
                name: /Download rate documents/,
            })
        ).not.toBeInTheDocument()

        expect(
            within(section).getByRole('link', { name: /Edit/ })
        ).toHaveAttribute(
            'href',
            `/submissions/ilos/${CONTRACT_ID}/edit/associated-rate-certifications`
        )
    })

    it('shows each external rate with a generated title, control name and rating period', async () => {
        renderPage({
            contract: mockILOSContract(
                { draftRates: [] },
                {
                    ilosExternalRates: [
                        {
                            __typename: 'ILOSExternalRate',
                            id: 'external-rate-1',
                            rateControlName: 'MN-RATE-CONTROL-2024-001',
                            rateDateStart: new Date('2024-01-01'),
                            rateDateEnd: new Date('2024-12-31'),
                            position: 0,
                        },
                    ],
                }
            ),
        })
        await screen.findByTestId('ilos-review-submit')

        const section = document.getElementById('rateDetails') as HTMLElement
        const externalRate = within(section).getByTestId('ilos-external-rate')

        expect(
            within(externalRate).getByRole('heading', {
                level: 3,
                name: 'MCR-MN-20240101-20241231-EXTERNAL',
            })
        ).toBeInTheDocument()
        // External rates have no rate summary, so nothing in the card links
        expect(within(externalRate).queryByRole('link')).not.toBeInTheDocument()

        expect(
            within(externalRate).getByTestId('rateControlName-0')
        ).toHaveTextContent('Control nameMN-RATE-CONTROL-2024-001')
        expect(
            within(externalRate).getByTestId('externalRatingPeriod-0')
        ).toHaveTextContent('Rating period01/01/2024 - 12/31/2024')
    })

    it('shows Not provided when an external rate has no control name', async () => {
        renderPage({
            contract: mockILOSContract(
                { draftRates: [] },
                {
                    ilosExternalRates: [
                        {
                            __typename: 'ILOSExternalRate',
                            id: 'external-rate-1',
                            rateControlName: null,
                            rateDateStart: new Date('2024-01-01'),
                            rateDateEnd: new Date('2024-12-31'),
                            position: 0,
                        },
                    ],
                }
            ),
        })
        await screen.findByTestId('ilos-review-submit')

        expect(screen.getByTestId('rateControlName-0')).toHaveTextContent(
            'Control nameNot provided'
        )
    })

    it('flags a missing external rating period on a draft', async () => {
        renderPage({
            contract: mockILOSContract(
                { draftRates: [] },
                {
                    ilosExternalRates: [
                        {
                            __typename: 'ILOSExternalRate',
                            id: 'external-rate-1',
                            rateControlName: 'MN-RATE-CONTROL-2024-001',
                            rateDateStart: new Date('2024-01-01'),
                            rateDateEnd: null,
                            position: 0,
                        },
                    ],
                }
            ),
        })
        await screen.findByTestId('ilos-review-submit')

        const externalRate = screen.getByTestId('ilos-external-rate')
        expect(
            within(externalRate).getByRole('heading', {
                level: 3,
                name: 'External rate certification',
            })
        ).toBeInTheDocument()
        expect(
            within(screen.getByTestId('externalRatingPeriod-0')).getByText(
                /You must provide this information/
            )
        ).toBeInTheDocument()
    })

    it('lists linked rates, then external rates, each in the order the state entered them', async () => {
        const linkedRate = { ...mockLinkedRate(), ratePosition: 1 }
        renderPage({
            contract: mockILOSContract(
                { draftRates: [linkedRate] },
                {
                    ilosExternalRates: [
                        {
                            __typename: 'ILOSExternalRate',
                            id: 'external-rate-2',
                            rateControlName: 'SECOND-EXTERNAL',
                            rateDateStart: new Date('2025-01-01'),
                            rateDateEnd: new Date('2025-12-31'),
                            position: 2,
                        },
                        {
                            __typename: 'ILOSExternalRate',
                            id: 'external-rate-1',
                            rateControlName: 'FIRST-EXTERNAL',
                            rateDateStart: new Date('2024-01-01'),
                            rateDateEnd: new Date('2024-12-31'),
                            position: 0,
                        },
                    ],
                }
            ),
        })
        await screen.findByTestId('ilos-review-submit')

        const section = document.getElementById('rateDetails') as HTMLElement
        // Each rate card's title is the first heading in the card
        const titles = Array.from(
            section.querySelectorAll(
                '[id^="rate-details-"], [data-testid="ilos-external-rate"]'
            )
        ).map((card) => card.querySelector('h3')?.textContent)
        // RateDetailsSummarySection draws all linked rates before the external
        // rates, so the two kinds can't be mixed together
        expect(titles).toEqual([
            'MCR-MN-0003-SNBC-RATE-20240101-20241231-CERTIFICATION-20231201',
            'MCR-MN-20240101-20241231-EXTERNAL',
            'MCR-MN-20250101-20251231-EXTERNAL',
        ])
    })

    it('asks for a rate certification when none were added', async () => {
        renderPage({
            contract: mockILOSContract(
                { draftRates: [] },
                { ilosExternalRates: [] }
            ),
        })
        await screen.findByTestId('ilos-review-submit')

        const section = document.getElementById('rateDetails') as HTMLElement
        expect(section).toHaveTextContent(
            // Health plan wording from RateDetailsSummarySection
            'You must add a rate certification before you can resubmit.'
        )
    })

    it('shows the state contacts section', async () => {
        renderPage()
        await screen.findByTestId('ilos-review-submit')

        const section = document.getElementById('stateContacts') as HTMLElement
        expect(
            within(section).getByRole('heading', { name: 'State contacts' })
        ).toBeInTheDocument()
        expect(section).toHaveTextContent('Contact 1')
        expect(section).toHaveTextContent('actuarycontact1@test.com')
        expect(
            within(section).getByRole('link', { name: /Edit/ })
        ).toHaveAttribute(
            'href',
            `/submissions/ilos/${CONTRACT_ID}/edit/contacts`
        )
    })

    it('goes back to Contacts on Back', async () => {
        let testLocation: Location | undefined
        renderPage({ onLocation: (location) => (testLocation = location) })

        await userEvent.click(
            await screen.findByRole('button', { name: 'Back' })
        )
        expect(testLocation?.pathname).toBe(
            `/submissions/ilos/${CONTRACT_ID}/edit/contacts`
        )
    })

    it('opens the submit modal and submits to the ILOS dashboard', async () => {
        let testLocation: Location | undefined
        renderPage({
            extraMocks: [submitContractMockSuccess({ id: CONTRACT_ID })],
            onLocation: (location) => (testLocation = location),
        })

        await screen.findByTestId('ilos-review-submit')
        await userEvent.click(
            document.getElementById(
                'ilos-review-submit-modal-open-button'
            ) as HTMLElement
        )

        const dialog = screen.getByRole('dialog')
        await waitFor(() => expect(dialog).toHaveClass('is-visible'))
        expect(within(dialog).getByText('Ready to submit?')).toBeInTheDocument()
        expect(
            within(dialog).getByText(
                'Submitting this ILOS actuarial report will send it to CMS to begin their review.'
            )
        ).toBeInTheDocument()

        await userEvent.click(
            within(dialog).getByTestId('submit_ilos_contract-modal-submit')
        )

        await waitFor(() =>
            expect(testLocation?.pathname).toBe('/dashboard/ilos')
        )
        expect(testLocation?.search).toBe(
            `?justSubmitted=MCR-ILOS-MN-0005&contractType=ILOS&id=${CONTRACT_ID}`
        )
    })

    it('asks for a summary of changes when resubmitting an unlocked submission', async () => {
        renderPage({
            contract: mockILOSContract({ status: 'UNLOCKED' }),
        })

        await screen.findByTestId('ilos-review-submit')
        await userEvent.click(
            document.getElementById(
                'ilos-review-submit-modal-open-button'
            ) as HTMLElement
        )

        const dialog = screen.getByRole('dialog')
        await waitFor(() => expect(dialog).toHaveClass('is-visible'))
        expect(
            within(dialog).getByText('Summarize changes')
        ).toBeInTheDocument()
        expect(
            within(dialog).getByTestId('unlockSubmitModalInput')
        ).toBeInTheDocument()
    })
})
