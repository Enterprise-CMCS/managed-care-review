import { screen } from '@testing-library/react'
import { mockContractPackageSubmitted, mockMNState } from '@mc-review/mocks'
import { renderWithProviders } from '../../../testHelpers'
import { ILOSLinkedRateDetails } from './ILOSLinkedRateDetails'

const submittedRateRevision = () => {
    const rateRevision =
        mockContractPackageSubmitted().packageSubmissions[0].rateRevisions[0]
    return { ...rateRevision, isLinked: true }
}

describe('ILOSLinkedRateDetails', () => {
    it('uses the amendment labels and shows effective dates for an amended rate', () => {
        const rateRevision = submittedRateRevision()
        rateRevision.formData = {
            ...rateRevision.formData,
            rateType: 'AMENDMENT',
            rateDateStart: new Date('2024-01-01'),
            rateDateEnd: new Date('2024-12-31'),
            amendmentEffectiveDateStart: new Date('2024-07-01'),
            amendmentEffectiveDateEnd: new Date('2024-12-31'),
        }

        renderWithProviders(
            <ILOSLinkedRateDetails
                rateRevision={rateRevision}
                statePrograms={mockMNState().programs}
                linkTitle={false}
                renderZipLink={false}
            />
        )

        expect(screen.getByTestId('rateType')).toHaveTextContent(
            'Amendment to prior rate certification'
        )
        expect(screen.getByTestId('ratingPeriod')).toHaveTextContent(
            'Rating period of original rate certification01/01/2024 to 12/31/2024'
        )
        expect(screen.getByTestId('dateCertified')).toHaveTextContent(
            'Date certified for rate amendment'
        )
        expect(screen.getByTestId('effectiveRatingPeriod')).toHaveTextContent(
            'Rate amendment effective dates07/01/2024 to 12/31/2024'
        )
    })

    it('shows legacy programs for rates submitted before rate programs changed', () => {
        const rateRevision = submittedRateRevision()
        const [program] = mockMNState().programs
        rateRevision.formData = {
            ...rateRevision.formData,
            rateProgramIDs: [],
            deprecatedRateProgramIDs: [program.id],
        }

        renderWithProviders(
            <ILOSLinkedRateDetails
                rateRevision={rateRevision}
                statePrograms={mockMNState().programs}
                linkTitle={false}
                renderZipLink={false}
            />
        )

        expect(screen.getByTestId('historicRatePrograms')).toHaveTextContent(
            `Programs this rate certification covers${program.name}`
        )
        expect(screen.queryByTestId('ratePrograms')).not.toBeInTheDocument()
    })
})
