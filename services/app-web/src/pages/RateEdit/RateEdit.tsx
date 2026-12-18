import React from 'react'
import type { RateFormDataInput } from '../../gen/gqlSchema'

import { RateDetails } from '../StateSubmission/HealthPlanSubmission/RateDetails'
import { RouteT } from '@mc-review/constants'

export type SubmitRateHandler = (
    rateID: string,
    formInput: RateFormDataInput,
    setIsSubmitting: (isSubmitting: boolean) => void,
    redirect: RouteT
) => void

export const RateEdit = (): React.ReactElement => {
    return (
        <div data-testid="single-rate-edit">
            <RateDetails type="SINGLE" />
        </div>
    )
}
