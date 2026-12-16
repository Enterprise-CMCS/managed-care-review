import React, { useEffect, useState } from 'react'
import { dayjs } from '@mc-review/dates'
import styles from './UploadedDocumentsTable.module.scss'
import { DocumentTag } from './DocumentTag'
import { useDocument } from '../../../hooks'
import { useAuth } from '../../../contexts/AuthContext'
import { DataDetailMissingField } from '../../DataDetail'
import { GenericDocument } from '../../../gen/gqlClient'
import { LinkWithLogging, NavLinkWithLogging } from '../../TealiumLogging'
import { hasCMSUserPermissions } from '@mc-review/helpers'
import { useLDClient } from 'launchdarkly-react-client-sdk'
import { featureFlags } from '@mc-review/common-code'
import { formatCalendarDate } from '@mc-review/dates'
import { usePreviousSubmission } from '../../../hooks'
import type { SharedRateCertDisplay } from '../RateDetailsSummarySection/RateDetailsSummary/RateDetailsSummarySection'

export type UploadedDocumentsTableProps = {
    documents: GenericDocument[]
    caption: string | null
    previousSubmissionDate?: Date | string | null // used to calculate NEW tag based on doc dateAdded
    hideDynamicFeedback: boolean // used to determine if we display static data the dynamic feedback UI (validations, edit buttons). If true, assume submission summary experience, if false, assume review submit experience
    packagesWithSharedRateCerts?: SharedRateCertDisplay[] // deprecated - could be deleted after we resolve all historical data linked rates
    isInitialSubmission?: boolean // used to determine if we display the date added field
    isSupportingDocuments?: boolean // used to calculate empty state and styles around the secondary supporting docs tables - would be nice to remove this in favor of more domain agnostic prop such as 'emptyStateText'
    multipleDocumentsAllowed?: boolean // used to determined if we display validations based on doc list length
    documentCategory?: string // used to determine if we display document category column
    alignDateAddedRight?: boolean // right-justifies the Date added column, as on the ILOS actuarial report
    isLinkedRate?: boolean
    documentDiff?: DocumentDiff
}

export type DocumentDiff = {
    added: string[] // document names added since the prior submission (a name in both lists means the file was replaced)
    removed: string[]
}

export const UploadedDocumentsTable = ({
    documents,
    caption,
    documentCategory,
    packagesWithSharedRateCerts,
    previousSubmissionDate,
    isInitialSubmission = false,
    isSupportingDocuments = false,
    multipleDocumentsAllowed = true,
    hideDynamicFeedback = false,
    isLinkedRate = false,
    documentDiff,
    alignDateAddedRight = false,
}: UploadedDocumentsTableProps): React.ReactElement => {
    const dateAddedClassName = alignDateAddedRight
        ? styles.alignRight
        : undefined
    const initialDocState = documents.map((doc) => ({
        ...doc,
        url: null,
        s3Key: null,
    }))
    const { loggedInUser } = useAuth()
    const isStateUser = loggedInUser?.__typename === 'StateUser'
    const isCMSUser = hasCMSUserPermissions(loggedInUser)
    const ldClient = useLDClient()
    const { getDocumentsWithS3KeyAndUrl } = useDocument()
    const [refreshedDocs, setRefreshedDocs] =
        useState<DocumentWithS3Data[]>(initialDocState)
    const hideSupportingDocs = ldClient?.variation(
        featureFlags.HIDE_SUPPORTING_DOCS_PAGE.flag,
        featureFlags.HIDE_SUPPORTING_DOCS_PAGE.defaultValue
    )
    const isPrevSubmission = usePreviousSubmission()
    const shouldShowEditButton =
        !hideDynamicFeedback && isSupportingDocuments && !hideSupportingDocs // at this point only contract supporting documents need the inline EDIT button - this can be deleted when we move supporting docs to ContractDetails page
    // canDisplayDateForDocument -  guards against passing in null or undefined to dayjs
    // don't display prior to the initial submission
    const canDisplayDateAddedForDocument = (doc: DocumentWithS3Data) => {
        return (
            doc.dateAdded &&
            (previousSubmissionDate ||
                isInitialSubmission ||
                isLinkedRate ||
                isPrevSubmission)
        )
    }

    // Diff-based tags: a name only in added is a new doc, in both lists a replaced doc
    const documentDiffTag = (
        doc: DocumentWithS3Data
    ): 'NEW' | 'UPDATED' | undefined => {
        if (!documentDiff || !documentDiff.added.includes(doc.name)) {
            return undefined
        }
        return documentDiff.removed.includes(doc.name) ? 'UPDATED' : 'NEW'
    }

    const shouldHaveNewTag = (doc: DocumentWithS3Data) => {
        if (documentDiff) {
            return documentDiffTag(doc) === 'NEW' // diff data replaces the date-based calculation
        }

        if (!isCMSUser) {
            return false // design requirement, don't show new tag to state users on review submit
        }

        if (!doc?.s3Key || !doc.dateAdded) {
            return false // this is a document with bad s3 data
        }

        if (!previousSubmissionDate) {
            return false // design require, don't show new tags on initial submission
        }
        // compare the last submission with this documents first seen on package date (date added)
        return dayjs(doc.dateAdded)
            .utc()
            .isSameOrAfter(dayjs(previousSubmissionDate).utc())
    }

    // show legacy shared rates across submissions (this is feature replaced by linked rates)
    // to cms users always when data available, to state users only when linked rates flag is off
    const showLegacySharedRatesAcross = Boolean(
        (hideDynamicFeedback ? !isStateUser : true) &&
        packagesWithSharedRateCerts &&
        packagesWithSharedRateCerts.length > 0
    )

    const borderTopGradientStyles = `borderTopLinearGradient ${styles.uploadedDocumentsTable}`
    const supportingDocsTopMarginStyles = isSupportingDocuments
        ? styles.withMarginTop
        : ''

    const hasMultipleDocs = !multipleDocumentsAllowed && documents.length > 1
    const tableCaptionJSX = (
        <>
            <h5>{caption}</h5>
            {shouldShowEditButton && (
                <NavLinkWithLogging
                    variant="unstyled"
                    className="usa-button usa-button--outline edit-btn"
                    to="../documents"
                >
                    Edit <span className="srOnly">{caption}</span>
                </NavLinkWithLogging>
            )}
        </>
    )

    useEffect(() => {
        const refreshDocuments = async () => {
            const newDocuments = (await getDocumentsWithS3KeyAndUrl(
                documents,
                'HEALTH_PLAN_DOCS'
            )) as DocumentWithS3Data[]
            if (newDocuments.length) {
                setRefreshedDocs(newDocuments)
            }
        }

        void refreshDocuments()
    }, [documents, getDocumentsWithS3KeyAndUrl])

    // Empty State
    if (refreshedDocs.length === 0) {
        return (
            <div className={supportingDocsTopMarginStyles}>
                <div className={styles.captionContainer}>{tableCaptionJSX}</div>
                <div
                    className={`${borderTopGradientStyles} ${styles.supportingDocsEmpty}`}
                >
                    {isSupportingDocuments
                        ? 'No supporting documents'
                        : 'No documents'}
                </div>
            </div>
        )
    }

    return (
        <>
            <table
                className={`${borderTopGradientStyles} ${supportingDocsTopMarginStyles}`}
            >
                <caption>
                    <div className={styles.captionContainer}>
                        {tableCaptionJSX}
                    </div>
                    {hasMultipleDocs && !hideDynamicFeedback && (
                        <DataDetailMissingField
                            classname={styles.missingInfo}
                            requiredText="Only one document is allowed for a rate
                        certification. You must remove documents before
                        continuing."
                        />
                    )}
                </caption>
                <thead>
                    <tr>
                        <th scope="col">Document name</th>
                        <th scope="col" className={dateAddedClassName}>
                            Date added
                        </th>
                        {documentDiff ? (
                            <th scope="col">Last updated</th>
                        ) : (
                            documentCategory && (
                                <th scope="col">Document category</th>
                            )
                        )}
                        {showLegacySharedRatesAcross && (
                            <th scope="col">Linked submissions</th>
                        )}
                    </tr>
                </thead>
                <tbody>
                    {refreshedDocs.map((doc) => (
                        <tr key={doc.name}>
                            {doc.url && doc.s3Key ? (
                                <th scope="row">
                                    <DocumentTag
                                        isNew={shouldHaveNewTag(doc)}
                                        isUpdated={
                                            documentDiffTag(doc) === 'UPDATED'
                                        }
                                        isShared={showLegacySharedRatesAcross}
                                    />
                                    <LinkWithLogging
                                        className={styles.inlineLink}
                                        aria-label={`${doc.name} (opens in new window)`}
                                        href={doc.url}
                                        target="_blank"
                                    >
                                        {doc.name}
                                    </LinkWithLogging>
                                </th>
                            ) : (
                                <th scope="row">
                                    <DocumentTag
                                        isNew={shouldHaveNewTag(doc)}
                                        isUpdated={
                                            documentDiffTag(doc) === 'UPDATED'
                                        }
                                        isShared={showLegacySharedRatesAcross}
                                    />
                                    {doc.name}
                                </th>
                            )}
                            <td className={dateAddedClassName}>
                                {canDisplayDateAddedForDocument(doc) ? (
                                    formatCalendarDate(
                                        doc.dateAdded,
                                        'America/Los_Angeles'
                                    )
                                ) : (
                                    <span className="srOnly">N/A</span>
                                )}
                            </td>
                            {documentDiff ? (
                                <td>
                                    {canDisplayDateAddedForDocument(doc) ? (
                                        formatCalendarDate(
                                            doc.dateAdded,
                                            'America/Los_Angeles'
                                        )
                                    ) : (
                                        <span className="srOnly">N/A</span>
                                    )}
                                </td>
                            ) : (
                                documentCategory && <td>{documentCategory}</td>
                            )}
                            {showLegacySharedRatesAcross && (
                                <td>
                                    {linkedPackagesList({
                                        packages:
                                            packagesWithSharedRateCerts ?? [],
                                    })}
                                </td>
                            )}
                        </tr>
                    ))}
                </tbody>
            </table>
        </>
    )
}

// TODO - get the api to return documents in this state rather than frontend generating on demand
type DocumentWithS3Data = {
    url: string | null
    s3Key: string | null
} & GenericDocument

type LinkedPackagesListProps = {
    packages: SharedRateCertDisplay[]
}

const linkedPackagesList = ({
    packages,
}: LinkedPackagesListProps): React.ReactElement[] => {
    return packages.map((item, index) => {
        const maybeComma = index > 0 ? ', ' : ''

        return (
            <span key={item.packageId}>
                {maybeComma}
                <NavLinkWithLogging to={`/submissions/${item.packageId}`}>
                    {item.packageName}
                </NavLinkWithLogging>
            </span>
        )
    })
}
