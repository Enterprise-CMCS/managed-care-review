import { screen, waitFor, within } from '@testing-library/react'
import { Location, Route, Routes } from 'react-router-dom'
import { RoutesRecord } from '@mc-review/constants'
import { featureFlags } from '@mc-review/common-code'
import {
    fetchContractWithQuestionsMockSuccess,
    fetchCurrentUserMock,
    type ContractWithQuestions,
    type ContractFormData,
    mockDocument,
    mockContractFormData,
    mockContractPackageDraft,
    mockContractPackageSubmitted,
    mockValidCMSUser,
} from '@mc-review/mocks'
import type { User } from '../../../gen/gqlClient'
import { renderWithProviders } from '../../../testHelpers'
import { SubmissionSideNav } from '../../SubmissionSideNav'
import { SubmissionSummaryRoutes } from '../SubmissionSummaryRoutes'

const CONTRACT_ID = 'test-ilos-123'
const SUMMARY_URL = `/submissions/ilos/${CONTRACT_ID}`
const SUBMISSION_NAME = 'MCR-MN-0005-PMAP'
const PMAP_PROGRAM_ID = 'd95394e5-44d1-45df-8151-1cc1ee66f100'

const mockILOSFormData = (
    overrides?: Partial<ContractFormData>
): ContractFormData =>
    mockContractFormData({
        submissionType: 'CONTRACT_AND_RATES',
        contractType: 'BASE',
        submissionDescription: '',
        programIDs: [PMAP_PROGRAM_ID],
        ilosRateDateStart: '2024-01-01',
        ilosRateDateEnd: '2024-12-31',
        ilosDocuments: [
            mockDocument({
                id: 'ilos-doc-1',
                name: 'ilos-cost-report.pdf',
                s3URL: 's3://bucketname/key/ilos-cost-report.pdf',
                sha256: 'fakesha',
                dateAdded: '2024-11-27',
            }),
        ],
        ilosExternalRates: [],
        dsnpContract: null,
        ...overrides,
    })

// A submitted ILOS report. With no linked rates, the state gave an external rate control name.
const mockSubmittedILOS = (
    contractOverrides: Partial<ContractWithQuestions> = {},
    formDataOverrides?: Partial<ContractFormData>,
    withLinkedRates = true
): ContractWithQuestions => {
    const contract = mockContractPackageSubmitted({
        id: CONTRACT_ID,
        contractSubmissionType: 'ILOS',
        ...contractOverrides,
    })
    const submission = contract.packageSubmissions[0]
    submission.contractRevision.contractName = SUBMISSION_NAME
    submission.contractRevision.formData = mockILOSFormData(formDataOverrides)
    if (!withLinkedRates) {
        submission.rateRevisions = []
    }
    return contract
}

const renderSummary = ({
    contract = mockSubmittedILOS(),
    user,
    route = SUMMARY_URL,
    ilosFlag = true,
    onLocation,
}: {
    contract?: ContractWithQuestions
    user?: User
    route?: string
    ilosFlag?: boolean
    onLocation?: (location: Location) => Location
} = {}) =>
    renderWithProviders(
        <Routes>
            <Route element={<SubmissionSideNav />}>
                <Route
                    path={RoutesRecord.SUBMISSIONS_SUMMARY}
                    element={
                        <SubmissionSummaryRoutes
                            showEqroSubmissions={false}
                            showIlosSubmissions={ilosFlag}
                        />
                    }
                />
            </Route>
            <Route
                path={RoutesRecord.SUBMISSIONS_TYPE}
                element={<div data-testid="ilos-form-page" />}
            />
        </Routes>,
        {
            apolloProvider: {
                mocks: [
                    fetchCurrentUserMock({ statusCode: 200, user }),
                    fetchContractWithQuestionsMockSuccess({ contract }),
                    fetchContractWithQuestionsMockSuccess({ contract }),
                ],
            },
            routerProvider: { route },
            featureFlags: {
                [featureFlags.ILOS_SUBMISSIONS.flag]: ilosFlag,
            },
            location: onLocation,
        }
    )

describe('ILOSSubmissionSummary', () => {
    it('shows the status tag, heading and the ILOS sections for a state user', async () => {
        renderSummary()

        const summary = await screen.findByTestId('ilos-submission-summary')
        expect(
            within(summary).getByRole('heading', {
                level: 1,
                name: 'Submission summary',
            })
        ).toBeInTheDocument()
        expect(within(summary).getByText('Submitted')).toBeInTheDocument()

        // ILOS Actuarial Report
        const actuarialReport = within(
            document.getElementById('ilosActuarialReport') as HTMLElement
        )
        expect(
            actuarialReport.getByRole('heading', {
                level: 2,
                name: 'ILOS Actuarial Report',
            })
        ).toBeInTheDocument()
        expect(actuarialReport.getByText('PMAP')).toBeInTheDocument()
        expect(
            actuarialReport.getByText('01/01/2024 - 12/31/2024')
        ).toBeInTheDocument()
        expect(
            actuarialReport.getByText('ilos-cost-report.pdf')
        ).toBeInTheDocument()

        expect(
            screen.getByRole('heading', {
                name: 'Associated rate certifications',
            })
        ).toBeInTheDocument()
        expect(
            screen.getByRole('heading', { name: 'State contacts' })
        ).toBeInTheDocument()
        expect(
            screen.getByRole('heading', { name: 'Change history' })
        ).toBeInTheDocument()
        expect(
            screen.getAllByTestId('change-history-record').length
        ).toBeGreaterThan(0)

        // Read-only: no edit links from review and submit
        expect(
            screen.queryByRole('link', { name: /^Edit/ })
        ).not.toBeInTheDocument()
    })

    it('names an external rate by its rate control name when no rates were linked', async () => {
        renderSummary({
            contract: mockSubmittedILOS(
                {},
                {
                    ilosExternalRates: [
                        {
                            __typename: 'ILOSExternalRate',
                            id: 'external-rate-1',
                            rateControlName: 'MN-RATE-CONTROL-2024-001',
                            rateDateStart: '2024-01-01',
                            rateDateEnd: '2024-12-31',
                            position: 0,
                        },
                    ],
                },
                false
            ),
        })

        await screen.findByTestId('ilos-submission-summary')
        expect(
            within(screen.getByTestId('ilos-external-rate')).getByRole(
                'heading',
                { level: 3, name: 'MN-RATE-CONTROL-2024-001' }
            )
        ).toBeInTheDocument()
    })

    it('shows the success banner once after the first submission', async () => {
        let testLocation: Location | undefined
        renderSummary({
            route: `${SUMMARY_URL}?showTempSubmissionSuccessBanner=true`,
            onLocation: (location) => (testLocation = location),
        })

        expect(
            await screen.findByRole('heading', {
                name: new RegExp(`${SUBMISSION_NAME} was sent to CMS$`),
            })
        ).toBeInTheDocument()
        expect(
            screen.getByText(
                'CMS received your ILOS Actuarial Report. There are no additional actions needed at this time.'
            )
        ).toBeInTheDocument()

        // The parameter is cleared so the banner is gone on refresh
        await waitFor(() => expect(testLocation?.search).toBe(''))
    })

    it('does not show the success banner when opened from the dashboard', async () => {
        renderSummary()

        await screen.findByTestId('ilos-submission-summary')
        expect(screen.queryByText(/was sent to CMS/)).not.toBeInTheDocument()
    })

    it('leaves out contract and rate questions and links back to the ILOS dashboard', async () => {
        renderSummary()

        await screen.findByTestId('ilos-submission-summary')
        const sideNav = within(screen.getByTestId('submission-side-nav'))
        expect(
            sideNav.getByRole('link', { name: 'Submission summary' })
        ).toBeInTheDocument()
        expect(
            sideNav.queryByRole('link', { name: 'Contract questions' })
        ).not.toBeInTheDocument()
        expect(
            sideNav.queryByRole('link', { name: /Rate questions/ })
        ).not.toBeInTheDocument()
        expect(
            sideNav.getByRole('link', { name: /Go to state dashboard/ })
        ).toHaveAttribute('href', RoutesRecord.DASHBOARD_ILOS)
    })

    it('shows the summary to a CMS user', async () => {
        renderSummary({ user: mockValidCMSUser() })

        const summary = await screen.findByTestId('ilos-submission-summary')
        expect(within(summary).getByText('Submitted')).toBeInTheDocument()
        expect(
            screen.getByRole('heading', {
                level: 2,
                name: 'ILOS Actuarial Report',
            })
        ).toBeInTheDocument()
        expect(
            screen.queryByRole('link', { name: 'Contract questions' })
        ).not.toBeInTheDocument()
    })

    it('sends a state user with a draft to the ILOS form', async () => {
        const draft = mockContractPackageDraft({
            id: CONTRACT_ID,
            contractSubmissionType: 'ILOS',
        })
        renderSummary({ contract: draft })

        expect(await screen.findByTestId('ilos-form-page')).toBeInTheDocument()
    })

    it('shows page not found when ILOS submissions are turned off', async () => {
        renderSummary({ ilosFlag: false })

        expect(
            await screen.findByRole('heading', {
                name: '404 / Page not found',
            })
        ).toBeInTheDocument()
        expect(
            screen.queryByTestId('ilos-submission-summary')
        ).not.toBeInTheDocument()
    })
})
