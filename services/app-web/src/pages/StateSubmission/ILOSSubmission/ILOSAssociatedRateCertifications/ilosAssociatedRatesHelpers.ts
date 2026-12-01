import { v4 as uuidv4 } from 'uuid'
import type {
    IlosExternalRate,
    Rate,
    UpdateContractRateInput,
} from '../../../../gen/gqlClient'
import {
    formatForForm,
    formatFormDateForGQL,
} from '../../../../formHelpers/formatters'
import type { S3ClientT } from '../../../../s3'
import {
    convertGQLRateToRateForm,
    type FormikRateForm,
} from '../../HealthPlanSubmission/RateDetails'

// One associated rate certification on the form.
type ILOSAssociatedRateForm = {
    // Identifies this rate certification on the page while the page is open, never saved.
    // Keeps its fields with it when a rate certification above it is removed
    key: string
    // Asked on every rate certification, undefined until answered
    rateSubmittedViaMCReview: 'YES' | 'NO' | undefined
    // ID of the linked rate certification, '' until one is picked
    linkRateSelect: string
    // Rating period of a rate certification outside MC-Review, as YYYY-MM-DD
    rateDateStart: string
    rateDateEnd: string
    rateControlName: string
    // Set when the external rate is already saved on the draft
    externalRateID?: string
    // The linked rate certification as a health plan rate form, shown in its summary
    linkedRate?: FormikRateForm
}

type ILOSAssociatedRatesFormValues = {
    rateForms: ILOSAssociatedRateForm[]
}

const newILOSAssociatedRateForm = (): ILOSAssociatedRateForm => ({
    key: uuidv4(),
    rateSubmittedViaMCReview: undefined,
    linkRateSelect: '',
    rateDateStart: '',
    rateDateEnd: '',
    rateControlName: '',
})

/**
 * Builds the form's rate certifications from a saved draft. The API returns linked rates and
 * external rates as two separate lists, and this merges them back into page order.
 * @param linkedRates The rates linked to the draft, placed by their ratePosition. A linked rate without a position goes last
 * @param externalRates The draft's rate certifications outside MC-Review, placed by their position
 * @param getKey The S3 handler that gives each linked rate document its key
 * @returns One form entry per saved rate in page order, or one blank entry when the draft has no rates
 */
const convertILOSRatesToRateForms = (
    linkedRates: Rate[],
    externalRates: IlosExternalRate[],
    getKey: S3ClientT['getKey']
): ILOSAssociatedRateForm[] => {
    const positionedRateForms: {
        position: number
        rateForm: ILOSAssociatedRateForm
    }[] = []

    linkedRates.forEach((rate) => {
        positionedRateForms.push({
            // A linked rate without a position goes after the positioned rates
            // and multiple can share the same max int.
            position: rate.ratePosition ?? Number.MAX_SAFE_INTEGER,
            rateForm: {
                key: uuidv4(),
                // derived field for unsaved radio selection, based on rate type
                rateSubmittedViaMCReview: 'YES',
                linkRateSelect: rate.id,
                rateDateStart: '',
                rateDateEnd: '',
                rateControlName: '',
                // No parent contract ID is passed, every rate on an ILOS submission is a linked rate
                linkedRate: convertGQLRateToRateForm(getKey, rate),
            },
        })
    })
    externalRates.forEach((externalRate) => {
        positionedRateForms.push({
            position: externalRate.position,
            rateForm: {
                key: uuidv4(),
                // derived field for unsaved radio selection, based on rate type
                rateSubmittedViaMCReview: 'NO',
                linkRateSelect: '',
                rateDateStart: formatForForm(externalRate.rateDateStart),
                rateDateEnd: formatForForm(externalRate.rateDateEnd),
                rateControlName: externalRate.rateControlName ?? '',
                externalRateID: externalRate.id,
            },
        })
    })

    // If no rates, then we return new form
    if (positionedRateForms.length === 0) {
        return [newILOSAssociatedRateForm()]
    }

    return positionedRateForms
        .sort((a, b) => a.position - b.position)
        .map(({ rateForm }) => rateForm)
}

/**
 * Builds the updatedRates list for updateDraftContractRates mutation from the ILOS associated rate form.
 * @param rateForms The form's rate certifications in page order
 * @returns A LINK entry for each Yes answer with a picked rate certification, and an EXTERNAL entry for each No or unanswered one. A Yes answer without a picked rate certification is left out
 */
const generateILOSUpdatedRates = (
    rateForms: ILOSAssociatedRateForm[]
): UpdateContractRateInput[] => {
    const updatedRates: UpdateContractRateInput[] = []

    rateForms.forEach((rateForm) => {
        if (
            rateForm.rateSubmittedViaMCReview === 'YES' &&
            rateForm.linkRateSelect
        ) {
            updatedRates.push({
                type: 'LINK',
                rateID: rateForm.linkRateSelect,
            })
        }

        if (rateForm.rateSubmittedViaMCReview !== 'YES') {
            updatedRates.push({
                type: 'EXTERNAL',
                externalRate: {
                    id: rateForm.externalRateID,
                    rateControlName:
                        rateForm.rateControlName.trim() || undefined,
                    rateDateStart: formatFormDateForGQL(rateForm.rateDateStart),
                    rateDateEnd: formatFormDateForGQL(rateForm.rateDateEnd),
                },
            })
        }
    })

    return updatedRates
}

export {
    convertILOSRatesToRateForms,
    generateILOSUpdatedRates,
    newILOSAssociatedRateForm,
}
export type { ILOSAssociatedRateForm, ILOSAssociatedRatesFormValues }
