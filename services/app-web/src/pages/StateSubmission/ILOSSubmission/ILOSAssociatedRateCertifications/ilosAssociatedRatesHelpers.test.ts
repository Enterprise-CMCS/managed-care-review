import { rateDataMock } from '@mc-review/mocks'
import type { IlosExternalRate } from '../../../../gen/gqlClient'
import {
    convertILOSRatesToRateForms,
    generateILOSUpdatedRates,
    type ILOSAssociatedRateForm,
} from './ilosAssociatedRatesHelpers'

const externalRate = (
    id: string,
    position: number,
    rateControlName: string | null
): IlosExternalRate => ({
    __typename: 'ILOSExternalRate',
    id,
    position,
    rateControlName,
    rateDateStart: '2025-01-01',
    rateDateEnd: '2025-12-31',
})

const rateForm = (
    values: Partial<ILOSAssociatedRateForm>
): ILOSAssociatedRateForm => ({
    key: values.key ?? 'rate-form-key',
    rateSubmittedViaMCReview: values.rateSubmittedViaMCReview,
    linkRateSelect: values.linkRateSelect ?? '',
    rateDateStart: values.rateDateStart ?? '',
    rateDateEnd: values.rateDateEnd ?? '',
    rateControlName: values.rateControlName ?? '',
    externalRateID: values.externalRateID,
})

describe('convertILOSRatesToRateForms', () => {
    it('orders linked and external rates by their shared position', () => {
        const rateForms = convertILOSRatesToRateForms(
            [
                rateDataMock(undefined, { id: 'rate-3', ratePosition: 3 }),
                rateDataMock(undefined, { id: 'rate-1', ratePosition: 1 }),
            ],
            [
                externalRate('external-2', 2, 'RCN-2'),
                externalRate('external-4', 4, null),
            ],
            vi.fn()
        )

        expect(rateForms).toEqual([
            {
                key: expect.any(String),
                rateSubmittedViaMCReview: 'YES',
                linkRateSelect: 'rate-1',
                rateDateStart: '',
                rateDateEnd: '',
                rateControlName: '',
                // The linked rate itself, for its summary
                linkedRate: expect.objectContaining({ id: 'rate-1' }),
            },
            {
                key: expect.any(String),
                rateSubmittedViaMCReview: 'NO',
                linkRateSelect: '',
                rateDateStart: '2025-01-01',
                rateDateEnd: '2025-12-31',
                rateControlName: 'RCN-2',
                externalRateID: 'external-2',
            },
            {
                key: expect.any(String),
                rateSubmittedViaMCReview: 'YES',
                linkRateSelect: 'rate-3',
                rateDateStart: '',
                rateDateEnd: '',
                rateControlName: '',
                // The linked rate itself, for its summary
                linkedRate: expect.objectContaining({ id: 'rate-3' }),
            },
            {
                key: expect.any(String),
                rateSubmittedViaMCReview: 'NO',
                linkRateSelect: '',
                rateDateStart: '2025-01-01',
                rateDateEnd: '2025-12-31',
                rateControlName: '',
                externalRateID: 'external-4',
            },
        ])
    })

    it('puts a linked rate without a position after the positioned rates', () => {
        const rateForms = convertILOSRatesToRateForms(
            [
                rateDataMock(undefined, {
                    id: 'rate-none',
                    ratePosition: null,
                }),
                rateDataMock(undefined, { id: 'rate-2', ratePosition: 2 }),
            ],
            [externalRate('external-1', 1, null)],
            vi.fn()
        )

        expect(
            rateForms.map((form) => form.externalRateID ?? form.linkRateSelect)
        ).toEqual(['external-1', 'rate-2', 'rate-none'])
    })
})

describe('generateILOSUpdatedRates', () => {
    it('leaves out rate certifications with nothing filled in, except a saved external rate', () => {
        expect(
            generateILOSUpdatedRates([
                rateForm({ rateSubmittedViaMCReview: 'YES' }),
                rateForm({ rateSubmittedViaMCReview: undefined }),
                rateForm({ rateSubmittedViaMCReview: 'NO' }),
                // A saved external rate with every field cleared is sent empty
                rateForm({
                    rateSubmittedViaMCReview: 'NO',
                    externalRateID: 'external-1',
                    rateControlName: '  ',
                }),
            ])
        ).toEqual([
            {
                type: 'EXTERNAL',
                externalRate: {
                    id: 'external-1',
                    rateControlName: undefined,
                    rateDateStart: undefined,
                    rateDateEnd: undefined,
                },
            },
        ])
    })

    it('keeps the page order across linked and external rates', () => {
        const updatedRates = generateILOSUpdatedRates([
            rateForm({
                rateSubmittedViaMCReview: 'NO',
                rateDateStart: '2025-01-01',
                rateDateEnd: '2025-12-31',
                rateControlName: ' RCN-1 ',
            }),
            rateForm({
                rateSubmittedViaMCReview: 'YES',
                linkRateSelect: 'rate-1',
            }),
        ])

        expect(updatedRates).toEqual([
            {
                type: 'EXTERNAL',
                externalRate: {
                    id: undefined,
                    rateControlName: 'RCN-1',
                    rateDateStart: '2025-01-01',
                    rateDateEnd: '2025-12-31',
                },
            },
            { type: 'LINK', rateID: 'rate-1' },
        ])
    })
})
