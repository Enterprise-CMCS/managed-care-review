import { Table } from '@trussworks/react-uswds'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
    createColumnHelper,
    flexRender,
    getCoreRowModel,
    useReactTable,
} from '@tanstack/react-table'
import { OnChangeValue } from 'react-select'
import {
    FetchMcReviewSettingsDocument,
    IndexUsersDocument,
    UpdateDivisionAssignmentDocument,
} from '../../../gen/gqlClient'
import type { CmsUser, Division } from '../../../gen/gqlSchema'

import styles from '../Settings.module.scss'
import { handleApolloError, updateDivisionAssignment } from '@mc-review/helpers'
import { useMutation, useQuery } from '@apollo/client/react'
import { useTealium } from '../../../hooks'
import { useAuth } from '../../../contexts/AuthContext'
import { hasAdminUserPermissions } from '@mc-review/helpers'
import { LinkWithLogging, Loading } from '../../../components'
import { useStringConstants } from '../../../hooks/useStringConstants'
import { wrapApolloResult } from '@mc-review/helpers'
import { SettingsErrorAlert } from '../SettingsErrorAlert'
import { AccessibleSelect } from '../../../components/Select'
import { usePage } from '../../../contexts/PageContext'

const NO_DIVISION_LABEL = 'No division'

type DivisionSelectOptions = {
    label: string
    value: Division | null
}

function DivisionSelect({
    currentAssignment,
    user,
    setDivision,
}: {
    currentAssignment: Division | null | undefined
    user: CmsUser
    setDivision: SetDivisionCallbackType
}): React.ReactElement {
    const [updateErrored, setUpdateErrored] = useState<boolean>(false)
    const { logDropdownSelectionEvent } = useTealium()

    async function handleChange(
        selectedOption: OnChangeValue<DivisionSelectOptions, false>,
        row: CmsUser
    ) {
        if (selectedOption) {
            const err = await setDivision(row.id, selectedOption.value)
            if (err) {
                setUpdateErrored(true)
            } else {
                logDropdownSelectionEvent({
                    text: selectedOption.label,
                    heading: 'Division',
                })
                setUpdateErrored(false)
            }
        }
    }

    const options: DivisionSelectOptions[] = [
        { label: 'DMCO', value: 'DMCO' },
        { label: 'DMCP', value: 'DMCP' },
        { label: 'OACT', value: 'OACT' },
        { label: NO_DIVISION_LABEL, value: null },
    ]

    const selectedOption =
        options.find(
            (option) => option.value === (currentAssignment ?? null)
        ) ?? null

    return (
        <AccessibleSelect
            aria-labelledby="division-header"
            styles={{
                container: (baseStyles) => ({
                    ...baseStyles,
                    minWidth: '152px',
                }),
                control: (baseStyles) => {
                    if (updateErrored) {
                        return {
                            ...baseStyles,
                            borderColor: 'red',
                            borderWidth: '3px',
                        }
                    }
                    return baseStyles
                },
            }}
            value={selectedOption}
            options={options}
            getOptionValue={(option) => option.value ?? ''}
            onChange={(selectedOption) => handleChange(selectedOption, user)}
        />
    )
}

// useReactTable wants to be called with data, preferably
function CMSUserTableWithData({
    cmsUsers,
    setDivision,
}: {
    cmsUsers: CmsUser[]
    setDivision: SetDivisionCallbackType
}): React.ReactElement {
    const { loggedInUser } = useAuth()

    const isAdminUser = hasAdminUserPermissions(loggedInUser)

    const columns = useMemo(() => {
        const columnHelper = createColumnHelper<CmsUser>()
        return [
            columnHelper.accessor('familyName', {
                id: 'familyName',
                cell: (info) => info.getValue(),
                header: 'Last name',
            }),
            columnHelper.accessor('givenName', {
                id: 'givenName',
                cell: (info) => info.getValue(),
                header: 'First name',
            }),
            columnHelper.accessor('email', {
                id: 'email',
                cell: (info) => info.getValue(),
                header: 'Email',
            }),
            columnHelper.accessor('divisionAssignment', {
                id: 'divisionAssignment',
                cell: (info) =>
                    isAdminUser ? (
                        <DivisionSelect
                            currentAssignment={info.getValue()}
                            user={info.row.original}
                            setDivision={setDivision}
                        />
                    ) : (
                        (info.getValue() ?? NO_DIVISION_LABEL)
                    ),
                header: 'Division',
                meta: {
                    dataTestID: 'division-assignment',
                },
            }),
        ]
    }, [setDivision, isAdminUser])

    const table = useReactTable({
        data: cmsUsers,
        filterFns: {
            dateRangeFilter: () => true,
            analystFilter: () => true,
        },
        columns,
        getCoreRowModel: getCoreRowModel(),
    })

    return (
        <Table bordered fullWidth className={styles.table}>
            <caption className="srOnly">Division assignments</caption>
            <thead>
                {table.getHeaderGroups().map((headerGroup) => (
                    <tr key={headerGroup.id}>
                        {headerGroup.headers.map((header) => (
                            <th
                                key={header.id}
                                scope="col"
                                className={
                                    header.column.id === 'divisionAssignment'
                                        ? styles.divisionColumn
                                        : undefined
                                }
                                id={
                                    header.column.id === 'divisionAssignment'
                                        ? 'division-header'
                                        : undefined
                                }
                            >
                                {header.isPlaceholder
                                    ? null
                                    : flexRender(
                                          header.column.columnDef.header,
                                          header.getContext()
                                      )}
                            </th>
                        ))}
                    </tr>
                ))}
            </thead>
            <tbody>
                {table.getRowModel().rows.map((row) => (
                    <tr key={row.id} data-testid={`row-${row.original.id}`}>
                        {row.getVisibleCells().map((cell) => {
                            const cellContent = flexRender(
                                cell.column.columnDef.cell,
                                cell.getContext()
                            )
                            return cell.column.id === 'familyName' ? (
                                <th key={cell.id} scope="row">
                                    {cellContent}
                                </th>
                            ) : (
                                <td
                                    key={cell.id}
                                    className={
                                        cell.column.id === 'divisionAssignment'
                                            ? styles.divisionColumn
                                            : undefined
                                    }
                                >
                                    {cellContent}
                                </td>
                            )
                        })}
                    </tr>
                ))}
            </tbody>
        </Table>
    )
}

type SetDivisionCallbackType = (
    userID: string,
    division: Division | null
) => Promise<undefined | Error>

export const DivisionAssignmentTable = (): React.ReactElement => {
    const stringConstants = useStringConstants()
    const { updateActiveMainContent } = usePage()
    const MAIL_TO_SUPPORT = stringConstants.MAIL_TO_SUPPORT

    const [updateDivisionAssignmentMutation] = useMutation(
        UpdateDivisionAssignmentDocument,
        {
            refetchQueries: [FetchMcReviewSettingsDocument],
        }
    )

    const setDivisionCallback: SetDivisionCallbackType = useCallback(
        async (userID, division) => {
            const res = await updateDivisionAssignment(
                updateDivisionAssignmentMutation,
                {
                    cmsUserID: userID,
                    divisionAssignment: division,
                }
            )

            if (res instanceof Error) {
                console.error('Errored attempting to update user: ', res)
                handleApolloError(res, true)
                return res
            }
            return undefined
        },
        [updateDivisionAssignmentMutation]
    )

    const { result: indexUsersResult } = wrapApolloResult(
        useQuery(IndexUsersDocument, {
            fetchPolicy: 'cache-and-network',
        })
    )

    const activeMainContentId = 'divisionAssignmentPageMainContent'
    // Set the active main content to focus when click the Skip to main content button.
    useEffect(() => {
        updateActiveMainContent(activeMainContentId)
    }, [activeMainContentId, updateActiveMainContent])

    if (indexUsersResult.status === 'LOADING') return <Loading centered />

    if (indexUsersResult.status === 'ERROR')
        return <SettingsErrorAlert error={indexUsersResult.error} />

    const cmsUsers = indexUsersResult.data.indexUsers.edges
        .filter(
            (edge) =>
                edge.node.__typename === 'CMSUser' ||
                edge.node.__typename === 'CMSApproverUser'
        )
        .map((edge) => edge.node as CmsUser)

    return (
        <div id={activeMainContentId}>
            <h1>Division assignments</h1>
            <p>
                A list of CMS analysts and their division assignments. If this
                list is out of date please contact
                <span>
                    <LinkWithLogging
                        href={`mailto: ${MAIL_TO_SUPPORT}`}
                        variant="unstyled"
                        target="_blank"
                        rel="noreferrer"
                    >
                        {` ${MAIL_TO_SUPPORT}.`}
                    </LinkWithLogging>
                </span>
            </p>
            {cmsUsers.length ? (
                <CMSUserTableWithData
                    cmsUsers={cmsUsers}
                    setDivision={setDivisionCallback}
                />
            ) : (
                <div>
                    <p>No CMS users to display</p>
                </div>
            )}
        </div>
    )
}

DivisionAssignmentTable.whyDidYouRender = true
