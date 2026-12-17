import { screen, within } from '@testing-library/react'
import {
    fetchCurrentUserMock,
    mockContractPackageSubmitted,
    mockValidAdminUser,
    mockValidBusinessOwnerUser,
    mockValidCMSApproverUser,
    mockValidCMSUser,
    mockValidHelpDeskUser,
    mockValidUser,
} from '@mc-review/mocks'
import { Contract, User } from '../../../gen/gqlClient'
import { renderWithProviders } from '../../../testHelpers'
import { ILOSAssociatedRatesSummarySection } from './ILOSAssociatedRatesSummarySection'

const submittedILOS = (): Contract =>
    mockContractPackageSubmitted({ contractSubmissionType: 'ILOS' })

const renderSection = ({
    contract,
    user,
    explainMissingData,
}: {
    contract: Contract
    user: User
    explainMissingData?: boolean
}) =>
    renderWithProviders(
        <ILOSAssociatedRatesSummarySection
            contract={contract}
            isStateUser={user.role === 'STATE_USER'}
            explainMissingData={explainMissingData}
        />,
        {
            apolloProvider: {
                mocks: [fetchCurrentUserMock({ user, statusCode: 200 })],
            },
        }
    )

describe('ILOSAssociatedRatesSummarySection', () => {
    it('shows only the linked rate name, linked to its rate summary, and its rating period for CMS users', async () => {
        const contract = submittedILOS()
        const rateRevision = contract.packageSubmissions[0].rateRevisions[0]
        const rateName = rateRevision.formData.rateCertificationName ?? ''

        renderSection({ contract, user: mockValidCMSUser() })

        const linkedRate = await screen.findByTestId('ilos-linked-rate')
        expect(
            within(linkedRate).getByRole('link', { name: rateName })
        ).toHaveAttribute('href', `/rates/${rateRevision.rateID}`)
        expect(
            within(linkedRate).getByTestId(
                `linkedRatingPeriod-${rateRevision.rateID}`
            )
        ).toHaveTextContent(
            /^Rating period\d{2}\/\d{2}\/\d{4} - \d{2}\/\d{2}\/\d{4}$/
        )

        // None of the rate's own details are repeated here
        expect(
            screen.queryByText('Rate certification type')
        ).not.toBeInTheDocument()
        expect(screen.queryByText('Certifying actuary')).not.toBeInTheDocument()
        // Submitted submissions have no Edit link
        expect(
            screen.queryByRole('link', { name: /Edit/ })
        ).not.toBeInTheDocument()
    })

    it('shows a state user the linked rate name without a link', async () => {
        const contract = submittedILOS()
        const rateName =
            contract.packageSubmissions[0].rateRevisions[0].formData
                .rateCertificationName ?? ''

        renderSection({ contract, user: mockValidUser() })

        const linkedRate = await screen.findByTestId('ilos-linked-rate')
        expect(within(linkedRate).getByText(rateName)).toBeInTheDocument()
        expect(within(linkedRate).queryByRole('link')).not.toBeInTheDocument()
    })

    const readOnlyUser: User = {
        __typename: 'ReadOnlyUser',
        id: 'user10',
        email: 'gyatso@example.com',
        givenName: 'Gyatso',
        familyName: 'Monk',
        role: 'READONLY_USER',
    }

    it.each([
        ['a CMS user', mockValidCMSUser()],
        ['a CMS approver user', mockValidCMSApproverUser()],
        ['an admin user', mockValidAdminUser()],
        ['a business owner user', mockValidBusinessOwnerUser()],
        ['a helpdesk user', mockValidHelpDeskUser()],
        ['a read-only user', readOnlyUser],
    ])(
        'links the linked rate name to its rate summary for %s',
        async (_, user) => {
            const contract = submittedILOS()
            const rateRevision = contract.packageSubmissions[0].rateRevisions[0]

            renderSection({ contract, user })

            const linkedRate = await screen.findByTestId('ilos-linked-rate')
            expect(
                within(linkedRate).getByRole('link', {
                    name: rateRevision.formData.rateCertificationName ?? '',
                })
            ).toHaveAttribute('href', `/rates/${rateRevision.rateID}`)
        }
    )

    it('names a rate kept outside MC-Review by its rate control name, with its rating period', async () => {
        const contract = submittedILOS()
        const submission = contract.packageSubmissions[0]
        submission.rateRevisions = []
        submission.contractRevision.formData = {
            ...submission.contractRevision.formData,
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
        }

        renderSection({ contract, user: mockValidCMSUser() })

        const externalRate = await screen.findByTestId('ilos-external-rate')
        expect(
            within(externalRate).getByRole('heading', {
                level: 3,
                name: 'MN-RATE-CONTROL-2024-001',
            })
        ).toBeInTheDocument()
        expect(
            within(externalRate).getByTestId(
                'externalRatingPeriod-external-rate-1'
            )
        ).toHaveTextContent('Rating period01/01/2024 - 12/31/2024')
        // The control name is the heading, not a separate field
        expect(
            within(externalRate).queryByText('Control name')
        ).not.toBeInTheDocument()
        expect(screen.queryByTestId('ilos-linked-rate')).not.toBeInTheDocument()
    })

    it('uses the fallback text for an external rate with a blank control name', async () => {
        const contract = submittedILOS()
        const submission = contract.packageSubmissions[0]
        submission.rateRevisions = []
        submission.contractRevision.formData = {
            ...submission.contractRevision.formData,
            ilosExternalRates: [
                {
                    __typename: 'ILOSExternalRate',
                    id: 'external-rate-1',
                    rateControlName: '  ',
                    rateDateStart: '2024-01-01',
                    rateDateEnd: '2024-12-31',
                    position: 0,
                },
            ],
        }

        renderSection({ contract, user: mockValidCMSUser() })

        const externalRate = await screen.findByTestId('ilos-external-rate')
        expect(
            within(externalRate).getByRole('heading', {
                level: 3,
                name: 'Email rate control name not provided',
            })
        ).toBeInTheDocument()
    })

    it('asks the state to contact CMS when a submitted report has no rates', async () => {
        const contract = submittedILOS()
        const submission = contract.packageSubmissions[0]
        submission.rateRevisions = []
        submission.contractRevision.formData = {
            ...submission.contractRevision.formData,
            ilosExternalRates: [],
        }

        renderSection({ contract, user: mockValidUser() })

        // Same wording as the health plan rate details section
        expect(
            await screen.findByText(
                'You must contact your CMS point of contact and request an unlock.'
            )
        ).toBeInTheDocument()
    })
})
