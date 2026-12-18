import { renderWithProviders } from '../../testHelpers/jestHelpers'
import {
    ContractTable,
    ContractInDashboardType,
    getConsolidatedContractStatusText,
} from './ContractTable'
import { screen, waitFor, within } from '@testing-library/react'
import selectEvent from 'react-select-event'
import userEvent from '@testing-library/user-event'
import { fetchCurrentUserMock } from '@mc-review/mocks'
import type { User } from '../../gen/gqlSchema'

const submissions: ContractInDashboardType[] = [
    {
        id: '2f7f1274-3927-4367-bec6-870587a0f0c6',
        contractSubmissionType: 'HEALTH_PLAN',
        name: 'MCR-MN-0063-PMAP',
        programs: [
            {
                __typename: 'Program',
                id: 'd95394e5-44d1-45df-8151-1cc1ee66f100',
                name: 'PMAP',
                fullName: 'Prepaid Medical Assistance Program',
                isRateProgram: false,
                isDeprecated: false,
            },
        ],
        submittedAt: '2022-09-05',
        status: 'UNLOCKED',
        updatedAt: new Date('2022-09-05T17:42:14.835Z'),
        submissionType: 'Contract action only',
        stateName: 'Minnesota',
    },
    {
        id: '576e5a1e-6ae6-4936-9ee4-7034cb2072dd',
        contractSubmissionType: 'HEALTH_PLAN',
        name: 'MCR-MN-0071-PMAP',
        programs: [
            {
                __typename: 'Program',
                id: 'd95394e5-44d1-45df-8151-1cc1ee66f100',
                name: 'PMAP',
                fullName: 'Prepaid Medical Assistance Program',
                isRateProgram: false,
                isDeprecated: false,
            },
        ],
        submittedAt: '2022-12-05',
        status: 'SUBMITTED',
        updatedAt: new Date('2022-12-05T17:48:59.297Z'),
        submissionType: 'Contract action and rate certification',
        stateName: 'Florida',
    },
    {
        id: 'a6e5eb04-833f-4050-bab4-6ebe8d1a5e75',
        contractSubmissionType: 'EQRO',
        name: 'MCR-OH-0069-EQRO',
        programs: [
            {
                __typename: 'Program',
                id: 'abbdf9b0-c49e-4c4c-bb6f-040cb7b51cce',
                fullName: 'Special Needs Basic Care',
                name: 'SNBC',
                isRateProgram: false,
                isDeprecated: false,
            },
            {
                __typename: 'Program',
                id: 'd95394e5-44d1-45df-8151-1cc1ee66f100',
                name: 'PMAP',
                fullName: 'Prepaid Medical Assistance Program',
                isRateProgram: false,
                isDeprecated: false,
            },
            {
                __typename: 'Program',
                id: 'ea16a6c0-5fc6-4df8-adac-c627e76660ab',
                fullName: 'Minnesota Senior Care Plus ',
                name: 'MSC+',
                isRateProgram: false,
                isDeprecated: false,
            },
        ],
        submittedAt: '2022-11-05',
        status: 'SUBMITTED',
        updatedAt: new Date('2022-11-05T17:47:09.745Z'),
        submissionType: 'Contract action and rate certification',
        stateName: 'Ohio',
    },
    {
        id: '74c3c976-45d8-49fe-ac76-6ae3147acd12',
        contractSubmissionType: 'EQRO',
        name: 'MCR-PR-0065-EQRO',
        programs: [
            {
                __typename: 'Program',
                id: 'd95394e5-44d1-45df-8151-1cc1ee66f100',
                name: 'PMAP',
                fullName: 'Prepaid Medical Assistance Program',
                isRateProgram: false,
                isDeprecated: false,
            },
        ],
        submittedAt: '2022-10-05',
        status: 'SUBMITTED',
        updatedAt: new Date('2022-10-05T17:45:05.562Z'),
        submissionType: 'Contract action and rate certification',
        stateName: 'Puerto Rico',
    },
    {
        id: '99b1a676-45d8-49fe-ac76-6xv2537dax44',
        contractSubmissionType: 'HEALTH_PLAN',
        name: 'MCR-PR-0099-PMAP',
        programs: [
            {
                __typename: 'Program',
                id: 'd95394e5-44d1-45df-8151-1cc1ee66f100',
                name: 'PMAP',
                fullName: 'Prepaid Medical Assistance Program',
                isRateProgram: false,
                isDeprecated: false,
            },
        ],
        submittedAt: '2022-10-05',
        status: 'APPROVED',
        updatedAt: new Date('2022-10-05T17:45:05.562Z'),
        submissionType: 'Contract action and rate certification',
        stateName: 'Texas',
    },
]

const mockCMSUser = (): User => ({
    __typename: 'CMSUser' as const,
    id: 'foo-id',
    givenName: 'Bob',
    familyName: 'Dumas',
    role: 'CMS User',
    email: 'cms@exmaple.com',
    divisionAssignment: 'DMCO',
    stateAssignments: [],
})

const mockStateUser = (): User => ({
    __typename: 'StateUser' as const,
    id: 'foo-id',
    givenName: 'Bob',
    familyName: 'Statie',
    role: 'State User',
    email: 'state@example.com',
    state: {
        __typename: 'State',
        code: 'MN',
        name: 'Minnesota',
        programs: [
            {
                __typename: 'Program',
                id: 'abbdf9b0-c49e-4c4c-bb6f-040cb7b51cce',
                fullName: 'Special Needs Basic Care',
                name: 'SNBC',
                isRateProgram: false,
                isDeprecated: false,
            },
            {
                __typename: 'Program',
                id: 'd95394e5-44d1-45df-8151-1cc1ee66f100',
                name: 'PMAP',
                fullName: 'Prepaid Medical Assistance Program',
                isRateProgram: false,
                isDeprecated: false,
            },
            {
                __typename: 'Program',
                id: 'ea16a6c0-5fc6-4df8-adac-c627e76660ab',
                fullName: 'Minnesota Senior Care Plus ',
                name: 'MSC+',
                isRateProgram: false,
                isDeprecated: false,
            },
            {
                __typename: 'Program',
                id: '3fd36500-bf2c-47bc-80e8-e7aa417184c5',
                fullName: 'Minnesota Senior Health Options',
                name: 'MSHO',
                isRateProgram: false,
                isDeprecated: false,
            },
        ],
    },
})

const apolloProviderWithStateUser = () => ({
    mocks: [
        fetchCurrentUserMock({
            statusCode: 200,
            user: mockStateUser(),
        }),
    ],
})

const apolloProviderWithCMSUser = () => ({
    mocks: [
        fetchCurrentUserMock({
            statusCode: 200,
            user: mockCMSUser(),
        }),
    ],
})

describe('getConsolidatedContractStatusText', () => {
    it.each([
        ['SUBMITTED', 'Submitted'],
        ['RESUBMITTED', 'Submitted'],
        ['DRAFT', 'Draft'],
        ['UNLOCKED', 'Unlocked'],
        ['APPROVED', 'Approved'],
        ['WITHDRAWN', 'Withdrawn'],
        ['NOT_SUBJECT_TO_REVIEW', 'Not subject to review'],
    ] as const)('normalizes %s to "%s"', (status, expected) => {
        expect(getConsolidatedContractStatusText(status)).toBe(expected)
    })
})

describe('ContractTable for CMS User (with filters)', () => {
    beforeEach(() => {
        // post implementation of creating default status filter for CMS users
        // ?filters= is the default query param to use no filters
        window.history.replaceState({}, '', '?filters=')
        vi.clearAllMocks()
    })

    it('renders table and caption if passed in', async () => {
        renderWithProviders(
            <ContractTable
                tableData={submissions}
                user={mockCMSUser()}
                caption="Table 1"
                showFilters
            />,
            {
                apolloProvider: apolloProviderWithStateUser(),
            }
        )
        expect(screen.getByRole('table')).toBeInTheDocument()
        expect(screen.getByText('Table 1')).toBeInTheDocument()
    })

    it('renders table with expected number of submissions', async () => {
        renderWithProviders(
            <ContractTable
                tableData={submissions}
                user={mockCMSUser()}
                showFilters
            />,
            {
                apolloProvider: apolloProviderWithStateUser(),
            }
        )
        const rows = await screen.findAllByRole('row')
        expect(screen.getByRole('table')).toBeInTheDocument()
        //Expect 5 rows. 4 data rows and 1 header row
        expect(rows).toHaveLength(6)
        expect(
            screen.getByText('Displaying 5 of 5 submissions')
        ).toBeInTheDocument()
    })

    it('Filter out approved submission', async () => {
        window.history.replaceState(
            {},
            '',
            '?filters=status%3DSUBMITTED%2CUNLOCKED'
        )

        renderWithProviders(
            <ContractTable
                tableData={submissions}
                user={mockCMSUser()}
                showFilters
            />,
            {
                apolloProvider: apolloProviderWithStateUser(),
            }
        )
        const rows = await screen.findAllByRole('row')
        expect(screen.getByRole('table')).toBeInTheDocument()
        expect(rows).toHaveLength(5)
        expect(screen.queryByText('Approved')).not.toBeInTheDocument()
    })

    it('displays no submission text when no submitted packages exist', async () => {
        renderWithProviders(
            <ContractTable tableData={[]} user={mockCMSUser()} showFilters />,
            {
                apolloProvider: apolloProviderWithStateUser(),
            }
        )

        await waitFor(() => {
            expect(
                screen.getByText(/You have no submissions yet/)
            ).toBeInTheDocument()
            expect(screen.queryByRole('table')).toBeNull()
        })
    })

    it('displays submissions table with expected headers for cms users', async () => {
        renderWithProviders(
            <ContractTable
                tableData={submissions}
                user={mockCMSUser()}
                showFilters
            />,
            {
                apolloProvider: apolloProviderWithCMSUser(),
                featureFlags: { 'eqro-submissions': true },
            }
        )
        const submissionsInTable = screen.getAllByTestId(`submission-id`)
        const table = screen.getByRole('table')
        const [columnNames] = within(table).getAllByRole('rowgroup')
        expect(within(columnNames).getByText(/ID/)).toBeTruthy()
        expect(within(columnNames).getByText(/State/)).toBeTruthy()
        expect(within(columnNames).getByText(/Contract type/)).toBeTruthy()
        expect(within(columnNames).getByText(/Submission type/)).toBeTruthy()
        expect(within(columnNames).getByText(/Programs/)).toBeTruthy()
        expect(within(columnNames).getByText(/Submission date/)).toBeTruthy()
        expect(within(columnNames).getByText(/Status/)).toBeTruthy()
        expect(submissionsInTable).toHaveLength(5)
    })

    it('displays submissions table sorted by that revisions last updated column', async () => {
        renderWithProviders(
            <ContractTable
                tableData={submissions}
                user={mockCMSUser()}
                showFilters
            />,
            {
                apolloProvider: apolloProviderWithCMSUser(),
            }
        )

        const rows = await screen.findAllByRole('row')
        expect(
            within(rows[1]).getByTestId('submission-last-updated')
        ).toHaveTextContent('12/05/2022')
        expect(
            within(rows[2]).getByTestId('submission-last-updated')
        ).toHaveTextContent('11/05/2022')
        expect(
            within(rows[3]).getByTestId('submission-last-updated')
        ).toHaveTextContent('10/05/2022')
        expect(
            within(rows[4]).getByTestId('submission-last-updated')
        ).toHaveTextContent('10/05/2022')
        expect(
            within(rows[5]).getByTestId('submission-last-updated')
        ).toHaveTextContent('9/05/2022')
    })

    it('has correct submission links for cms users', async () => {
        const stateSubmissions: ContractInDashboardType[] = [
            {
                ...submissions[0],
                id: 'unlocked-submission',
                contractSubmissionType: 'HEALTH_PLAN',
                updatedAt: new Date('12/05/2022'),
                status: 'UNLOCKED',
            },
        ]
        renderWithProviders(
            <ContractTable
                tableData={stateSubmissions}
                user={mockCMSUser()}
                showFilters
            />,
            {
                apolloProvider: apolloProviderWithCMSUser(),
            }
        )

        const rows = await screen.findAllByRole('row')
        expect(within(rows[1]).getByRole('link')).toHaveAttribute(
            'href',
            `/submissions/health-plan/unlocked-submission`
        )
    })

    it('displays the expected program tags for current revision that is submitted/resubmitted', async () => {
        renderWithProviders(
            <ContractTable tableData={submissions} user={mockCMSUser()} />,
            {
                apolloProvider: apolloProviderWithCMSUser(),
            }
        )
        const row1 = await screen.findByTestId(`row-${submissions[0].id}`)
        const tags1 = within(row1).getAllByTestId('program-tag')
        expect(tags1[0]).toHaveTextContent(submissions[0].programs[0].name)
        expect(tags1).toHaveLength(1)

        const row2 = await screen.findByTestId(`row-${submissions[1].id}`)
        const tags2 = within(row2).getAllByTestId('program-tag')
        expect(tags2).toHaveLength(3)
        expect(tags2[0]).toHaveTextContent(submissions[1].programs[0].name)
        expect(tags2[1]).toHaveTextContent(submissions[1].programs[1].name)
        expect(tags2[2]).toHaveTextContent(submissions[1].programs[2].name)

        const row3 = await screen.findByTestId(`row-${submissions[2].id}`)
        const tags3 = within(row3).getAllByTestId('program-tag')
        expect(tags3).toHaveLength(1)
        expect(tags3[0]).toHaveTextContent(submissions[2].programs[0].name)

        const row4 = await screen.findByTestId(`row-${submissions[3].id}`)
        const tags4 = within(row4).getAllByTestId('program-tag')
        expect(tags4).toHaveLength(1)
        expect(tags4[0]).toHaveTextContent(submissions[3].programs[0].name)
    })

    it('should display filters on dashboard page when showFilters is true', async () => {
        renderWithProviders(
            <ContractTable
                tableData={submissions}
                user={mockCMSUser()}
                showFilters
            />,
            {
                apolloProvider: apolloProviderWithCMSUser(),
            }
        )

        //Expand filter accordion
        expect(screen.queryByTestId('accordion')).toBeInTheDocument()
        const accordionButton = screen.getByTestId(
            'accordionButton_filterAccordionItems'
        )
        await userEvent.click(accordionButton)

        await waitFor(() => {
            expect(screen.queryByTestId('state-filter')).toBeInTheDocument()
            expect(
                screen.queryByTestId('submissionType-filter')
            ).toBeInTheDocument()
        })
    })

    it('should not display filters on dashboard page when showFilters is false', async () => {
        renderWithProviders(
            <ContractTable tableData={submissions} user={mockCMSUser()} />,
            {
                apolloProvider: apolloProviderWithCMSUser(),
            }
        )

        await waitFor(() => {
            expect(screen.queryByTestId('accordion')).not.toBeInTheDocument()
            expect(screen.queryByTestId('state-filter')).not.toBeInTheDocument()
            expect(
                screen.queryByTestId('submissionType-filter')
            ).not.toBeInTheDocument()
        })
    })

    it('can filter table by submission state', async () => {
        renderWithProviders(
            <ContractTable
                tableData={submissions}
                user={mockCMSUser()}
                showFilters
            />,
            {
                apolloProvider: apolloProviderWithCMSUser(),
                featureFlags: { 'eqro-submissions': true },
            }
        )

        const stateFilter = screen.getByTestId('state-filter')
        const accordionButton = screen.getByTestId(
            'accordionButton_filterAccordionItems'
        )
        await waitFor(async () => {
            //Expect filter accordion and state filter to exist
            expect(screen.queryByTestId('accordion')).toBeInTheDocument()
            //Expand filter accordion
            await userEvent.click(accordionButton)
        })

        //Look for state filter
        const stateCombobox = within(stateFilter).getByRole('combobox')
        expect(stateCombobox).toBeInTheDocument()

        //Open combobox
        selectEvent.openMenu(stateCombobox)
        //Expect combobox options to exist
        const comboboxOptions = screen.getByTestId('state-filter-options')
        expect(comboboxOptions).toBeInTheDocument()

        await waitFor(async () => {
            //Expected options are present
            expect(
                within(comboboxOptions).getByText('Ohio')
            ).toBeInTheDocument()
            expect(
                within(comboboxOptions).getByText('Florida')
            ).toBeInTheDocument()
            expect(
                within(comboboxOptions).getByText('Minnesota')
            ).toBeInTheDocument()
            expect(
                within(comboboxOptions).getByText('Puerto Rico')
            ).toBeInTheDocument()
            //Select option Ohio
            await selectEvent.select(comboboxOptions, 'Ohio')
        })

        //Expect only Ohio to show on table
        const rows = await screen.findAllByRole('row')
        expect(rows).toHaveLength(2)
        expect(rows[1]).toHaveTextContent('OH') // row[0] is the header
        expect(
            screen.getByText('Displaying 1 of 5 submissions')
        ).toBeInTheDocument()
    })

    it('can filter table by contract type', async () => {
        renderWithProviders(
            <ContractTable
                tableData={submissions}
                user={mockCMSUser()}
                showFilters
            />,
            {
                apolloProvider: apolloProviderWithCMSUser(),
                featureFlags: { 'eqro-submissions': true },
            }
        )

        const accordionButton = screen.getByTestId(
            'accordionButton_filterAccordionItems'
        )

        await waitFor(async () => {
            //Expect filter accordion to exist
            expect(screen.queryByTestId('accordion')).toBeInTheDocument()
            //Expand filter accordion
            await userEvent.click(accordionButton)
        })

        const contractTypeFilter = screen.getByTestId('contractType-filter')

        const contractTypeCombobox =
            within(contractTypeFilter).getByRole('combobox')
        expect(contractTypeCombobox).toBeInTheDocument()

        selectEvent.openMenu(contractTypeCombobox)

        const comboboxOptions = screen.getByTestId(
            'contractType-filter-options'
        )
        expect(comboboxOptions).toBeInTheDocument()

        await waitFor(async () => {
            //Expected options are present
            expect(
                within(comboboxOptions).getByText('EQRO')
            ).toBeInTheDocument()
            expect(
                within(comboboxOptions).getByText('Health plan')
            ).toBeInTheDocument()
            //Select option EQRO
            await selectEvent.select(comboboxOptions, 'EQRO')
        })

        //Expect only EQRO submissions to show on table (2 EQRO + 1 header = 3 rows)
        const rows = await screen.findAllByRole('row')
        expect(rows).toHaveLength(3)
        expect(rows[1]).toHaveTextContent('EQRO') // row[0] is the header
        expect(rows[2]).toHaveTextContent('EQRO')
        expect(
            screen.getByText('Displaying 2 of 5 submissions')
        ).toBeInTheDocument()
    })

    it('can filter by contract type and state', async () => {
        renderWithProviders(
            <ContractTable
                tableData={submissions}
                user={mockCMSUser()}
                showFilters
            />,
            {
                apolloProvider: apolloProviderWithCMSUser(),
                featureFlags: { 'eqro-submissions': true },
            }
        )

        const accordionButton = screen.getByTestId(
            'accordionButton_filterAccordionItems'
        )
        await waitFor(async () => {
            //Expand filter accordion
            await userEvent.click(accordionButton)
        })

        const stateFilter = screen.getByTestId('state-filter')

        const contractTypeFilter = screen.getByTestId('contractType-filter')

        //Look for contract type filter
        const contractTypeCombobox =
            within(contractTypeFilter).getByRole('combobox')
        expect(contractTypeCombobox).toBeInTheDocument()

        //Look for state filter
        const stateCombobox = within(stateFilter).getByRole('combobox')
        expect(stateCombobox).toBeInTheDocument()

        //Open contract type combobox and select EQRO option
        selectEvent.openMenu(contractTypeCombobox)
        const contractTypeOptions = screen.getByTestId(
            'contractType-filter-options'
        )
        expect(contractTypeOptions).toBeInTheDocument()
        await waitFor(async () => {
            await selectEvent.select(contractTypeOptions, 'EQRO')
        })

        //Open state combobox and select Ohio option
        selectEvent.openMenu(stateCombobox)
        const stateOptions = screen.getByTestId('state-filter-options')
        expect(stateOptions).toBeInTheDocument()
        await waitFor(async () => {
            expect(within(stateOptions).getByText('Ohio')).toBeInTheDocument()
            await selectEvent.select(stateOptions, 'Ohio')
        })

        //Expect only 1 EQRO submission from Ohio (1 data + 1 header = 2 rows)
        const rows = await screen.findAllByRole('row')
        expect(rows).toHaveLength(2)
        expect(rows[1]).toHaveTextContent('OH')
        expect(rows[1]).toHaveTextContent('EQRO')
        expect(
            screen.getByText('Displaying 1 of 5 submissions')
        ).toBeInTheDocument()
        expect(global.window.location.href).toContain(
            'contractSubmissionType%3DEQRO'
        )
        expect(global.window.location.href).toContain('stateName%3DOhio')
    })

    it('can filter by multiple contract types', async () => {
        renderWithProviders(
            <ContractTable
                tableData={submissions}
                user={mockCMSUser()}
                showFilters
            />,
            {
                apolloProvider: apolloProviderWithCMSUser(),
                featureFlags: { 'eqro-submissions': true },
            }
        )

        const accordionButton = screen.getByTestId(
            'accordionButton_filterAccordionItems'
        )
        await waitFor(async () => {
            //Expand filter accordion
            await userEvent.click(accordionButton)
        })

        const contractTypeFilter = screen.getByTestId('contractType-filter')

        const contractTypeCombobox =
            within(contractTypeFilter).getByRole('combobox')

        //Open contract type combobox and select EQRO
        selectEvent.openMenu(contractTypeCombobox)
        let contractTypeOptions = screen.getByTestId(
            'contractType-filter-options'
        )
        await waitFor(async () => {
            await selectEvent.select(contractTypeOptions, 'EQRO')
        })

        //Open again and select Health plan
        selectEvent.openMenu(contractTypeCombobox)
        contractTypeOptions = screen.getByTestId('contractType-filter-options')
        await waitFor(async () => {
            await selectEvent.select(contractTypeOptions, 'Health plan')
        })

        //Expect all 5 submissions to show (5 data + 1 header = 6 rows)
        const rows = await screen.findAllByRole('row')
        expect(rows).toHaveLength(6)
        expect(
            screen.getByText('Displaying 5 of 5 submissions')
        ).toBeInTheDocument()
        expect(screen.getByText('2 filters applied')).toBeInTheDocument()
    })

    it('can filter by state and submission type', async () => {
        const stateSubmissions: ContractInDashboardType[] = [
            {
                ...submissions[0],
                id: 'one',
                submissionType: 'Contract action only',
                stateName: 'Minnesota',
            },
            {
                ...submissions[0],
                id: 'two',
                submissionType: 'Contract action and rate certification',
                stateName: 'Minnesota',
            },
            {
                ...submissions[0],
                id: 'three',
                submissionType: 'Contract action and rate certification',
                stateName: 'Ohio',
            },
        ]

        renderWithProviders(
            <ContractTable
                tableData={stateSubmissions}
                user={mockCMSUser()}
                showFilters
            />,
            {
                apolloProvider: apolloProviderWithCMSUser(),
                featureFlags: { 'eqro-submissions': true },
            }
        )

        const accordionButton = screen.getByTestId(
            'accordionButton_filterAccordionItems'
        )
        await waitFor(async () => {
            //Expect filter accordion and state filter to exist
            expect(screen.queryByTestId('accordion')).toBeInTheDocument()
            //Expand filter accordion
            await userEvent.click(accordionButton)
        })

        const stateFilter = screen.getByTestId('state-filter')
        const submissionTypeFilter = screen.getByTestId('submissionType-filter')

        //Look for state filter
        const stateCombobox = within(stateFilter).getByRole('combobox')
        expect(stateCombobox).toBeInTheDocument()

        //Look for submission type filter
        const submissionTypeCombobox =
            within(submissionTypeFilter).getByRole('combobox')
        expect(submissionTypeCombobox).toBeInTheDocument()

        //Open state combobox and select Minnesota option
        selectEvent.openMenu(stateCombobox)
        const stateOptions = screen.getByTestId('state-filter-options')
        expect(stateOptions).toBeInTheDocument()
        await waitFor(async () => {
            expect(within(stateOptions).getByText('Ohio')).toBeInTheDocument()
            expect(
                within(stateOptions).getByText('Minnesota')
            ).toBeInTheDocument()
            await selectEvent.select(stateOptions, 'Minnesota')
        })

        //Open submission type combobox and select 'Contract action and rate certification' option
        selectEvent.openMenu(submissionTypeCombobox)
        const submissionTypeOptions = screen.getByTestId(
            'submissionType-filter-options'
        )
        expect(submissionTypeOptions).toBeInTheDocument()
        await waitFor(async () => {
            expect(
                within(submissionTypeOptions).getByText('Contract action only')
            ).toBeInTheDocument()
            expect(
                within(submissionTypeOptions).getByText(
                    'Contract action and rate certification'
                )
            ).toBeInTheDocument()
            await selectEvent.select(
                submissionTypeOptions,
                'Contract action and rate certification'
            )
        })

        //Expect only 1 submission filtered from 3 to show on table
        const rows = await screen.findAllByRole('row')
        expect(rows).toHaveLength(2)
        expect(rows[1]).toHaveTextContent('MN') // row[0] is the header
        expect(rows[1]).toHaveTextContent(
            'Contract action and rate certification'
        )
        expect(
            screen.getByText('Displaying 1 of 3 submissions')
        ).toBeInTheDocument()
        expect(global.window.location.href).toContain(
            '?filters=stateName%3DMinnesota%26submissionType%3DContract+action+and+rate+certification'
        )
    })

    it('preserves filters when the hash changes for skip links', async () => {
        renderWithProviders(
            <ContractTable
                tableData={submissions}
                user={mockCMSUser()}
                showFilters
            />,
            {
                apolloProvider: apolloProviderWithCMSUser(),
                featureFlags: { 'eqro-submissions': true },
            }
        )

        const accordionButton = screen.getByTestId(
            'accordionButton_filterAccordionItems'
        )
        await userEvent.click(accordionButton)

        const statusFilter = screen.getByTestId('status-filter')
        const statusCombobox = within(statusFilter).getByRole('combobox')

        selectEvent.openMenu(statusCombobox)
        const statusOptions = screen.getByTestId('status-filter-options')

        await waitFor(async () => {
            await selectEvent.select(statusOptions, 'Approved')
        })

        expect(screen.getByText('1 filter applied')).toBeInTheDocument()
        expect(
            screen.getByText('Displaying 1 of 5 submissions')
        ).toBeInTheDocument()

        window.location.hash = '#cmsDashboardMainContent'

        await waitFor(() => {
            expect(screen.getByText('1 filter applied')).toBeInTheDocument()
            expect(
                screen.getByText('Displaying 1 of 5 submissions')
            ).toBeInTheDocument()
        })
    })

    it('can filter table by submission status', async () => {
        renderWithProviders(
            <ContractTable
                tableData={submissions}
                user={mockCMSUser()}
                showFilters
            />,
            {
                apolloProvider: apolloProviderWithCMSUser(),
                featureFlags: { 'eqro-submissions': true },
            }
        )

        const statusFilter = screen.getByTestId('status-filter')
        const accordionButton = screen.getByTestId(
            'accordionButton_filterAccordionItems'
        )
        await waitFor(async () => {
            //Expect filter accordion and state filter to exist
            expect(screen.queryByTestId('accordion')).toBeInTheDocument()
            //Expand filter accordion
            await userEvent.click(accordionButton)
        })

        //Look for state filter
        const statusCombobox = within(statusFilter).getByRole('combobox')
        expect(statusCombobox).toBeInTheDocument()

        //Open combobox
        selectEvent.openMenu(statusCombobox)
        //Expect combobox options to exist
        const comboboxOptions = () =>
            screen.getByTestId('status-filter-options')
        expect(comboboxOptions()).toBeInTheDocument()

        await waitFor(async () => {
            //Expected options are present
            expect(
                within(comboboxOptions()).getByText('Submitted')
            ).toBeInTheDocument()
            expect(
                within(comboboxOptions()).getByText('Unlocked')
            ).toBeInTheDocument()
            expect(
                within(comboboxOptions()).getByText('Approved')
            ).toBeInTheDocument()
            await selectEvent.select(comboboxOptions(), 'Approved')
        })

        //Expect Texas,o to show on table
        const rows = await screen.findAllByRole('row')
        expect(rows).toHaveLength(2)
        expect(rows[1]).toHaveTextContent('TX') // row[0] is the header
        expect(
            screen.getByText('Displaying 1 of 5 submissions')
        ).toBeInTheDocument()

        // Add UNLOCK to filter
        selectEvent.openMenu(statusCombobox)
        await waitFor(async () => {
            //Expected options are present
            expect(
                within(comboboxOptions()).getByText('Unlocked')
            ).toBeInTheDocument()
            await selectEvent.select(comboboxOptions(), 'Unlocked')
        })

        //Expect Minnesota and Texas to show on table
        const rowsAgain = await screen.findAllByRole('row')
        expect(rowsAgain).toHaveLength(3)
        expect(rowsAgain[1]).toHaveTextContent('TX')
        expect(rowsAgain[2]).toHaveTextContent('MN')
        expect(
            screen.getByText('Displaying 2 of 5 submissions')
        ).toBeInTheDocument()

        // Add SUBMIITED to filters
        selectEvent.openMenu(statusCombobox)
        await waitFor(async () => {
            //Expected options are present
            expect(
                within(comboboxOptions()).getByText('Submitted')
            ).toBeInTheDocument()
            await selectEvent.select(comboboxOptions(), 'Submitted')
        })

        //Expect Minnesota and Texas to show on table
        const rowsAgainAgain = await screen.findAllByRole('row')
        expect(rowsAgainAgain).toHaveLength(6)
        expect(rowsAgainAgain[1]).toHaveTextContent('FL')
        expect(rowsAgainAgain[2]).toHaveTextContent('OH')
        expect(rowsAgainAgain[3]).toHaveTextContent('PR')
        expect(rowsAgainAgain[4]).toHaveTextContent('TX')
        expect(rowsAgainAgain[5]).toHaveTextContent('MN')
        expect(
            screen.getByText('Displaying 5 of 5 submissions')
        ).toBeInTheDocument()
    })

    it('should clear all filters when clear filter button is clicked', async () => {
        const stateSubmissions: ContractInDashboardType[] = [
            {
                ...submissions[0],
                id: 'one',
                submissionType: 'Contract action only',
                stateName: 'Minnesota',
            },
            {
                ...submissions[0],
                id: 'two',
                submissionType: 'Contract action and rate certification',
                stateName: 'Minnesota',
            },
            {
                ...submissions[0],
                id: 'three',
                submissionType: 'Contract action and rate certification',
                stateName: 'Ohio',
            },
        ]

        renderWithProviders(
            <ContractTable
                tableData={stateSubmissions}
                user={mockCMSUser()}
                showFilters
            />,
            {
                apolloProvider: apolloProviderWithCMSUser(),
                featureFlags: { 'eqro-submissions': true },
            }
        )

        const accordionButton = screen.getByTestId(
            'accordionButton_filterAccordionItems'
        )
        await waitFor(async () => {
            //Expand filter accordion
            await userEvent.click(accordionButton)
        })

        const stateFilter = screen.getByTestId('state-filter')
        const submissionTypeFilter = screen.getByTestId('submissionType-filter')

        // Get filter comboboxes
        const stateCombobox = within(stateFilter).getByRole('combobox')
        const submissionTypeCombobox =
            within(submissionTypeFilter).getByRole('combobox')

        //Open state combobox and select Minnesota option
        selectEvent.openMenu(stateCombobox)
        const stateOptions = screen.getByTestId('state-filter-options')
        await waitFor(async () => {
            await selectEvent.select(stateOptions, 'Minnesota')
        })

        //Open submission type combobox and select Contract action and rate certification option
        selectEvent.openMenu(submissionTypeCombobox)
        const submissionTypeOptions = screen.getByTestId(
            'submissionType-filter-options'
        )
        await waitFor(async () => {
            await selectEvent.select(
                submissionTypeOptions,
                'Contract action and rate certification'
            )
        })

        //Expect 1 data row and 1 header row, total 2 rows
        const rows = await screen.findAllByRole('row')
        expect(rows).toHaveLength(2)

        //Click on Clear filters button
        const clearFiltersButton = screen.getByRole('button', {
            name: 'Clear filters',
        })
        expect(clearFiltersButton).toBeInTheDocument()

        //Expect 3 data rows and 1 header row, total 4 rows
        await userEvent.click(clearFiltersButton)
        expect(await screen.findAllByRole('row')).toHaveLength(4)
        expect(
            screen.getByText('Displaying 3 of 3 submissions')
        ).toBeInTheDocument()
        expect(clearFiltersButton).toHaveFocus()
        expect(global.window.location.href).not.toContain('stateName')
        expect(global.window.location.href).not.toContain('submissionType')
    })

    it('displays no results found when filters return no results', async () => {
        renderWithProviders(
            <ContractTable
                tableData={submissions}
                user={mockCMSUser()}
                showFilters
            />,
            {
                apolloProvider: apolloProviderWithCMSUser(),
                featureFlags: { 'eqro-submissions': true },
            }
        )

        const stateFilter = screen.getByTestId('state-filter')
        const accordionButton = screen.getByTestId(
            'accordionButton_filterAccordionItems'
        )
        await waitFor(async () => {
            //Expect filter accordion and state filter to exist
            expect(screen.queryByTestId('accordion')).toBeInTheDocument()
            //Expand filter accordion
            await userEvent.click(accordionButton)
        })

        //Look for state filter
        const stateCombobox = within(stateFilter).getByRole('combobox')
        expect(stateCombobox).toBeInTheDocument()

        //Open combobox
        selectEvent.openMenu(stateCombobox)
        //Expect combobox options to exist
        const comboboxOptions = screen.getByTestId('state-filter-options')
        expect(comboboxOptions).toBeInTheDocument()

        await waitFor(async () => {
            //Expected options are present
            expect(
                within(comboboxOptions).getByText('Florida')
            ).toBeInTheDocument()
            //Select option Ohio
            await selectEvent.select(comboboxOptions, 'Florida')
        })

        const submissionTypeFilter = screen.getByTestId('submissionType-filter')
        const submissionTypeCombobox =
            within(submissionTypeFilter).getByRole('combobox')

        //Open submission type combobox and select Contract action only option
        selectEvent.openMenu(submissionTypeCombobox)
        const submissionTypeOptions = screen.getByTestId(
            'submissionType-filter-options'
        )
        await waitFor(async () => {
            await selectEvent.select(
                submissionTypeOptions,
                'Contract action only'
            )
        })

        const rows = await screen.findAllByRole('row')
        expect(rows).toHaveLength(1)
        expect(screen.getByText('No results found')).toBeInTheDocument()
        expect(
            screen.getByText('Displaying 0 of 5 submissions')
        ).toBeInTheDocument()
    })

    it('displays the total filters applied', async () => {
        const stateSubmissions: ContractInDashboardType[] = [
            {
                ...submissions[0],
                id: 'one',
                submissionType: 'Contract action only',
                stateName: 'Minnesota',
            },
            {
                ...submissions[0],
                id: 'two',
                submissionType: 'Contract action and rate certification',
                stateName: 'Minnesota',
            },
            {
                ...submissions[0],
                id: 'three',
                submissionType: 'Contract action and rate certification',
                stateName: 'Ohio',
            },
            {
                ...submissions[0],
                id: 'four',
                submissionType: 'Contract action and rate certification',
                stateName: 'Ohio',
            },
        ]

        renderWithProviders(
            <ContractTable
                tableData={stateSubmissions}
                user={mockCMSUser()}
                showFilters
            />,
            {
                apolloProvider: apolloProviderWithCMSUser(),
                featureFlags: { 'eqro-submissions': true },
            }
        )

        // const stateFilter = screen.getByTestId('state-filter')
        // const submissionTypeFilter = screen.getByTestId('submissionType-filter')
        const accordionButton = screen.getByTestId(
            'accordionButton_filterAccordionItems'
        )
        await waitFor(async () => {
            //Expect filter accordion and state filter to exist
            expect(screen.queryByTestId('accordion')).toBeInTheDocument()
            //Expand filter accordion
            await userEvent.click(accordionButton)
        })

        //Expect no filters applied yet
        expect(screen.getByText('Filters')).toBeInTheDocument()

        const stateFilter = screen.getByTestId('state-filter')
        const submissionTypeFilter = screen.getByTestId('submissionType-filter')

        //Look for state filter
        const stateCombobox = within(stateFilter).getByRole('combobox')
        expect(stateCombobox).toBeInTheDocument()

        //Look for submission type filter
        const submissionTypeCombobox =
            within(submissionTypeFilter).getByRole('combobox')
        expect(submissionTypeCombobox).toBeInTheDocument()

        //Open state combobox and select Minnesota option
        selectEvent.openMenu(stateCombobox)
        const stateOptionOne = screen.getByTestId('state-filter-options')
        expect(stateOptionOne).toBeInTheDocument()
        await waitFor(async () => {
            expect(within(stateOptionOne).getByText('Ohio')).toBeInTheDocument()
            expect(
                within(stateOptionOne).getByText('Minnesota')
            ).toBeInTheDocument()
            await selectEvent.select(stateOptionOne, 'Minnesota')
        })

        //Expect 1 filter applied
        expect(screen.getByText('1 filter applied')).toBeInTheDocument()

        //Open state combobox and select Ohio option
        selectEvent.openMenu(stateCombobox)
        const stateOptionTwo = screen.getByTestId('state-filter-options')
        expect(stateOptionTwo).toBeInTheDocument()
        await waitFor(async () => {
            expect(within(stateOptionTwo).getByText('Ohio')).toBeInTheDocument()
            await selectEvent.select(stateOptionTwo, 'Ohio')
        })

        //Expect 2 filter applied
        expect(screen.getByText('2 filters applied')).toBeInTheDocument()

        //Open submission type combobox and select contact and rate option
        selectEvent.openMenu(submissionTypeCombobox)
        const submissionTypeOptions = screen.getByTestId(
            'submissionType-filter-options'
        )
        expect(submissionTypeOptions).toBeInTheDocument()
        await waitFor(async () => {
            expect(
                within(submissionTypeOptions).getByText('Contract action only')
            ).toBeInTheDocument()
            expect(
                within(submissionTypeOptions).getByText(
                    'Contract action and rate certification'
                )
            ).toBeInTheDocument()
            await selectEvent.select(
                submissionTypeOptions,
                'Contract action and rate certification'
            )
        })

        //Expect 3 submission filtered from 4 to show on table
        const rows = await screen.findAllByRole('row')
        expect(rows).toHaveLength(4)
        //Expect 3 applied filters text
        expect(screen.getByText('3 filters applied')).toBeInTheDocument()
        expect(
            screen.getByText('Displaying 3 of 4 submissions')
        ).toBeInTheDocument()
    })

    it('does not show Draft in the status filter for cms users', async () => {
        renderWithProviders(
            <ContractTable
                tableData={submissions}
                user={mockCMSUser()}
                showFilters
            />,
            {
                apolloProvider: apolloProviderWithCMSUser(),
                featureFlags: { 'eqro-submissions': true },
            }
        )

        await userEvent.click(
            screen.getByTestId('accordionButton_filterAccordionItems')
        )

        const statusFilter = await screen.findByTestId('status-filter')
        const statusCombobox = within(statusFilter).getByRole('combobox')

        selectEvent.openMenu(statusCombobox)
        const statusOptions = screen.getByTestId('status-filter-options')

        await waitFor(() => {
            expect(
                within(statusOptions).queryByText('Draft')
            ).not.toBeInTheDocument()
            expect(
                within(statusOptions).getByText('Submitted')
            ).toBeInTheDocument()
        })
    })
})

describe('ContractTable state user tests', () => {
    beforeEach(() => {
        window.history.replaceState({}, '', '/')
    })

    it('can filter table by programs for state users', async () => {
        renderWithProviders(
            <ContractTable
                tableData={submissions}
                user={mockStateUser()}
                showFilters
            />,
            {
                apolloProvider: apolloProviderWithStateUser(),
                featureFlags: { 'eqro-submissions': true },
            }
        )

        await userEvent.click(
            screen.getByTestId('accordionButton_filterAccordionItems')
        )

        const programsFilter = await screen.findByTestId('programs-filter')
        const programsCombobox = within(programsFilter).getByRole('combobox')

        selectEvent.openMenu(programsCombobox)
        const programOptions = screen.getByTestId('programs-filter-options')

        await waitFor(async () => {
            expect(within(programOptions).getByText('MSHO')).toBeInTheDocument()
            expect(within(programOptions).getByText('PMAP')).toBeInTheDocument()
            expect(within(programOptions).getByText('SNBC')).toBeInTheDocument()
            await selectEvent.select(programOptions, 'SNBC')
        })

        const rows = await screen.findAllByRole('row')
        expect(rows).toHaveLength(2)
        expect(screen.getByText('1 filter applied')).toBeInTheDocument()
        expect(
            screen.getByText('Displaying 1 of 5 submissions')
        ).toBeInTheDocument()
    })

    it('shows Draft in the status filter for state users only', async () => {
        renderWithProviders(
            <ContractTable
                tableData={submissions}
                user={mockStateUser()}
                showFilters
            />,
            {
                apolloProvider: apolloProviderWithStateUser(),
                featureFlags: { 'eqro-submissions': true },
            }
        )

        await userEvent.click(
            screen.getByTestId('accordionButton_filterAccordionItems')
        )

        const statusFilter = await screen.findByTestId('status-filter')
        const statusCombobox = within(statusFilter).getByRole('combobox')

        selectEvent.openMenu(statusCombobox)
        const statusOptions = screen.getByTestId('status-filter-options')

        await waitFor(() => {
            expect(within(statusOptions).getByText('Draft')).toBeInTheDocument()
            expect(
                within(statusOptions).getByText('Submitted')
            ).toBeInTheDocument()
        })
    })

    it('does not display State and Submission type columns for state users', async () => {
        renderWithProviders(
            <ContractTable tableData={submissions} user={mockStateUser()} />,
            {
                apolloProvider: apolloProviderWithStateUser(),
                featureFlags: { 'eqro-submissions': true },
            }
        )
        const submissionsInTable = screen.getAllByTestId(`submission-id`)
        const table = screen.getByRole('table')
        const [columnNames] = within(table).getAllByRole('rowgroup')
        expect(within(columnNames).getByText(/ID/)).toBeTruthy()
        expect(within(columnNames).getByText(/Contract type/)).toBeTruthy()
        expect(within(columnNames).queryByText(/State/)).not.toBeInTheDocument()
        expect(
            within(columnNames).queryByText(/Submission type/)
        ).not.toBeInTheDocument()
        expect(within(columnNames).getByText(/Programs/)).toBeTruthy()
        expect(within(columnNames).getByText(/Submission date/)).toBeTruthy()
        expect(within(columnNames).getByText(/Status/)).toBeTruthy()
        expect(submissionsInTable).toHaveLength(5)
    })

    it('has correct submission links for state users', async () => {
        const stateSubmissions: ContractInDashboardType[] = [
            {
                ...submissions[0],
                id: 'unlocked-submission',
                contractSubmissionType: 'HEALTH_PLAN',
                updatedAt: new Date('12/05/2022'),
                status: 'UNLOCKED',
            },
            {
                ...submissions[1],
                id: 'submitted-submission',
                contractSubmissionType: 'HEALTH_PLAN',
                updatedAt: new Date('12/04/2022'),
                status: 'SUBMITTED',
            },
            {
                ...submissions[2],
                id: 'draft-submission',
                contractSubmissionType: 'EQRO',
                updatedAt: new Date('12/03/2022'),
                status: 'DRAFT',
            },
        ]

        renderWithProviders(
            <ContractTable
                tableData={stateSubmissions}
                user={mockStateUser()}
            />,
            {
                apolloProvider: apolloProviderWithStateUser(),
            }
        )

        const rows = await screen.findAllByRole('row')
        const submissionLink = (row: number) =>
            within(rows[row]).getByRole('link')
        expect(submissionLink(1)).toHaveAttribute(
            'href',
            `/submissions/health-plan/unlocked-submission/edit/review-and-submit`
        )
        expect(submissionLink(2)).toHaveAttribute(
            'href',
            `/submissions/health-plan/submitted-submission`
        )
        expect(submissionLink(3)).toHaveAttribute(
            'href',
            `/submissions/eqro/draft-submission/edit/type`
        )
    })
})
