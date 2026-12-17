import { useRouteParams } from '../../hooks'
import { EQROSubmissionSummary } from './EQROSubmissionSummary/EQROSubmissionSummary'
import { ILOSSubmissionSummary } from './ILOSSubmissionSummary/ILOSSubmissionSummary'
import { SubmissionSummary } from './SubmissionSummary'
import { Error404 } from '../Errors/Error404Page'
import React from 'react'

const SubmissionSummaryRoutes = ({
    showEqroSubmissions,
    showIlosSubmissions = false,
}: {
    showEqroSubmissions: boolean
    showIlosSubmissions?: boolean
}) => {
    const { contractSubmissionType } = useRouteParams()

    if (showEqroSubmissions && contractSubmissionType === 'eqro') {
        return <EQROSubmissionSummary />
    }
    if (showIlosSubmissions && contractSubmissionType === 'ilos') {
        return <ILOSSubmissionSummary />
    }
    if (contractSubmissionType === 'health-plan') {
        return <SubmissionSummary />
    }
    return <Error404 />
}

export { SubmissionSummaryRoutes }
