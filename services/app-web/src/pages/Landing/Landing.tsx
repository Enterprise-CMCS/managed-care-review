import React from 'react'
import { GridContainer, Grid } from '@trussworks/react-uswds'
import styles from './Landing.module.scss'
import { featureFlags } from '@mc-review/common-code'
import { useLDClient } from 'launchdarkly-react-client-sdk'
import { useLocation } from 'react-router-dom'
import {
    ErrorAlertSiteUnavailable,
    ErrorAlertSessionExpired,
    ErrorAlertScheduledMaintenance,
    LinkWithLogging,
    ErrorAlertSignIn,
} from '../../components'

function maintenanceBannerForVariation(flag: string): React.ReactNode {
    if (flag === 'UNSCHEDULED') {
        return <ErrorAlertSiteUnavailable />
    } else if (flag === 'SCHEDULED') {
        return <ErrorAlertScheduledMaintenance />
    }
    return undefined
}

export const Landing = (): React.ReactElement => {
    const location = useLocation()
    const ldClient = useLDClient()
    const siteUnderMaintenanceBannerFlag: string = ldClient?.variation(
        featureFlags.SITE_UNDER_MAINTENANCE_BANNER.flag,
        featureFlags.SITE_UNDER_MAINTENANCE_BANNER.defaultValue
    )

    const eqroFlag: boolean = ldClient?.variation(
        featureFlags.EQRO_SUBMISSIONS.flag,
        featureFlags.EQRO_SUBMISSIONS.defaultValue
    )

    const enrollmentBrokerFlag: boolean = ldClient?.variation(
        featureFlags.ENROLLMENT_BROKER_SUBMISSIONS.flag,
        featureFlags.ENROLLMENT_BROKER_SUBMISSIONS.defaultValue
    )

    const ilosFlag: boolean = ldClient?.variation(
        featureFlags.ILOS_SUBMISSIONS.flag,
        featureFlags.ILOS_SUBMISSIONS.defaultValue
    )

    const maybeMaintenaceBanner = maintenanceBannerForVariation(
        siteUnderMaintenanceBannerFlag
    )

    const redirectFromSessionTimeout = new URLSearchParams(location.search).get(
        'session-timeout'
    )

    const redirectFromSigninError = new URLSearchParams(location.search).get(
        'signin-error'
    )
    return (
        <>
            {eqroFlag ? (
                <section className={styles.detailsSection}>
                    <GridContainer className={styles.detailsSectionContent}>
                        {maybeMaintenaceBanner}
                        {redirectFromSessionTimeout &&
                            !maybeMaintenaceBanner && (
                                <ErrorAlertSessionExpired />
                            )}
                        {redirectFromSigninError && !maybeMaintenaceBanner && (
                            <ErrorAlertSignIn />
                        )}
                        <Grid row gap className="margin-top-2">
                            <Grid tablet={{ col: 6 }}>
                                <div className={styles.detailsSteps}>
                                    <h2 className="mcr-homepage-h2-bold">
                                        How it works
                                    </h2>
                                    <ul>
                                        <li className={styles.login}>
                                            <span>Sign in with IDM</span>
                                            <span>
                                                Sign in using your IDM
                                                credentials.
                                            </span>
                                        </li>
                                        <li className={styles.upload}>
                                            <span>
                                                Fill out form and upload
                                                documents
                                            </span>
                                            <span>
                                                Fill out the submission form and
                                                attach all relevant
                                                documentation.
                                            </span>
                                        </li>
                                        <li className={styles.email}>
                                            <span>
                                                Receive an email confirmation
                                            </span>
                                            <span>
                                                After you submit, CMS will
                                                confirm receipt and start their
                                                review process.
                                            </span>
                                        </li>
                                    </ul>
                                </div>
                            </Grid>
                            <Grid tablet={{ col: 6 }}>
                                <h2 className="mcr-homepage-h2-bold margin-top-0">
                                    {ilosFlag
                                        ? 'Submit your managed care contracts and documents to CMS for review'
                                        : 'Submit your managed care contracts to CMS for review'}
                                </h2>
                                <h5 className="margin-bottom-0">
                                    MC-Review accepts
                                </h5>
                                <ol className={styles.detailsList}>
                                    <li>
                                        Medicaid and CHIP managed care health
                                        plan submissions, including
                                        <ul>
                                            <li>
                                                Base contracts and amendments
                                            </li>
                                            <li>
                                                Rate certifications and rate
                                                amendments
                                            </li>
                                            <li>
                                                Contracts related to Dual
                                                Eligible Special Needs Plans
                                                (D-SNPs) with Medicaid-covered
                                                benefits
                                            </li>
                                            <li>
                                                <LinkWithLogging
                                                    aria-label="Required supporting documents"
                                                    href={
                                                        '/resources/help#key-documents'
                                                    }
                                                >
                                                    Required supporting
                                                    documents
                                                </LinkWithLogging>
                                            </li>
                                        </ul>
                                    </li>
                                    <li>
                                        External Quality Review Organization
                                        (EQRO) submissions, including
                                        <ul>
                                            <li>
                                                Base contracts and amendments
                                            </li>
                                            <li>
                                                <LinkWithLogging
                                                    aria-label="Required supporting documents"
                                                    href={
                                                        '/resources/help#key-documents'
                                                    }
                                                >
                                                    Supporting documents
                                                </LinkWithLogging>
                                            </li>
                                        </ul>
                                    </li>
                                    {enrollmentBrokerFlag && (
                                        <li>
                                            Enrollment Broker (EB) submissions,
                                            including
                                            <ul>
                                                <li>
                                                    Base contracts and
                                                    amendments
                                                </li>
                                                <li>
                                                    <LinkWithLogging
                                                        aria-label="Required supporting documents"
                                                        href={
                                                            '/resources/help#key-documents'
                                                        }
                                                    >
                                                        Supporting documents
                                                    </LinkWithLogging>
                                                </li>
                                            </ul>
                                        </li>
                                    )}
                                </ol>

                                {ilosFlag && (
                                    <>
                                        <h5 className="margin-bottom-0">
                                            MC-Review also accepts
                                        </h5>
                                        <ol className={styles.detailsList}>
                                            <li>
                                                In Lieu of Services (ILOS)
                                                actuarial reports
                                                <ul>
                                                    <li>
                                                        States submit their
                                                        final ILOS cost
                                                        percentage report (ILOS
                                                        actuarial report)
                                                        submission.
                                                    </li>
                                                </ul>
                                            </li>
                                        </ol>
                                    </>
                                )}

                                <h5 className="margin-bottom-0">
                                    Not accepted by MC-Review at this time
                                </h5>
                                <ol className={styles.detailsList}>
                                    <li>
                                        Some Medicaid and CHIP managed care
                                        health plan submissions, including
                                        <ul>
                                            <li>
                                                Contracts without
                                                Medicaid-covered benefits
                                            </li>
                                            <li>
                                                Programs of All-Inclusive Care
                                                for the Elderly (PACE), and dual
                                                demonstration contracts
                                            </li>
                                        </ul>
                                    </li>
                                    {!enrollmentBrokerFlag && (
                                        <li>
                                            Enrollment Broker (EB) submissions
                                        </li>
                                    )}
                                    <li>State Directed Preprints (SDP)</li>
                                </ol>
                            </Grid>
                        </Grid>
                    </GridContainer>
                </section>
            ) : (
                <section className={styles.detailsSection}>
                    <GridContainer className={styles.detailsSectionContent}>
                        {maybeMaintenaceBanner}
                        {redirectFromSessionTimeout &&
                            !maybeMaintenaceBanner && (
                                <ErrorAlertSessionExpired />
                            )}
                        {redirectFromSigninError && !maybeMaintenaceBanner && (
                            <ErrorAlertSignIn />
                        )}
                        <Grid row gap className="margin-top-2">
                            <Grid tablet={{ col: 6 }}>
                                <div className={styles.detailsSteps}>
                                    <h2 className="mcr-homepage-h2-bold">
                                        How it works
                                    </h2>
                                    <ul>
                                        <li className={styles.login}>
                                            <span>Sign in with IDM</span>
                                            <span>
                                                Sign in using your IDM
                                                credentials.
                                            </span>
                                        </li>
                                        <li className={styles.upload}>
                                            <span>
                                                Fill out form and upload
                                                documents
                                            </span>
                                            <span>
                                                Fill out the submission form and
                                                attach all relevant
                                                documentation.
                                            </span>
                                        </li>
                                        <li className={styles.email}>
                                            <span>
                                                Receive an email confirmation
                                            </span>
                                            <span>
                                                After you submit, CMS will
                                                confirm receipt and start their
                                                review process.
                                            </span>
                                        </li>
                                    </ul>
                                </div>
                            </Grid>
                            <Grid tablet={{ col: 6 }}>
                                <h2 className="margin-top-0 mcr-homepage-h2-bold">
                                    Submit your managed care health plans to CMS
                                    for review
                                </h2>
                                <p className="line-height-sans-4 measure-6">
                                    You can use MC-Review to submit Medicaid and
                                    CHIP managed care health plan contracts and
                                    rates to CMS. This portal accepts:
                                </p>
                                <ul className={styles.detailsList}>
                                    <li>Base contracts and amendments</li>
                                    <li>
                                        Rate certifications and rate amendments
                                    </li>
                                    <li>
                                        Contracts related to Dual Eligible
                                        Special Needs Plans (D-SNPs) with
                                        Medicaid-covered benefits
                                    </li>
                                    <li>
                                        <LinkWithLogging
                                            aria-label="Required supporting documents"
                                            href={
                                                '/resources/help#key-documents'
                                            }
                                        >
                                            Required supporting documents
                                        </LinkWithLogging>{' '}
                                        related to the above
                                    </li>
                                </ul>

                                <h5 className="margin-bottom-0">
                                    Not accepted by MC-Review at this time:
                                </h5>
                                <ul className={styles.detailsList}>
                                    <li>State directed preprints</li>
                                    <li>
                                        Contracts without Medicaid-covered
                                        benefits
                                    </li>
                                    <li>
                                        Some submissions related to programs for
                                        dual-eligible beneficiaries, such as
                                        Programs of All-Inclusive Care for the
                                        Elderly (PACE), and dual demonstration
                                        contracts
                                    </li>
                                    <li>
                                        Non-health plan submissions such as
                                        External Quality Review Organization
                                        (EQRO) or enrollment broker
                                    </li>
                                </ul>
                            </Grid>
                        </Grid>
                    </GridContainer>
                </section>
            )}
        </>
    )
}
