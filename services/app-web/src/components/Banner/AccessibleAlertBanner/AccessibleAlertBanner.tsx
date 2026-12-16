import React from 'react'
import {
    Alert,
    AlertHeading,
    AlertHeadingProps,
    AlertText,
} from '@trussworks/react-uswds'
import styles from './AccessibleAlertBanner.module.scss'

// react-uswds 12 moved the heading and text out of Alert's props and into
// AlertHeading / AlertText children. This wrapper keeps the prop-based API.
type AccessibleAlertProps = React.ComponentProps<typeof Alert> & {
    heading?: React.ReactNode
    headingLevel: AlertHeadingProps['level']
}

/**
 * Accessible wrapper for the React-USWDS Alert component that adds in a screen reader
 * only text of the element's role, prepended to the header text.
 *
 * Use this instead of the base Alert component when the heading needs more context on the
 * type of alert being shown.
 */
export const AccessibleAlertBanner = ({
    heading,
    headingLevel,
    role,
    validation,
    children,
    ...rest
}: AccessibleAlertProps): React.ReactElement => {
    const headingClassName = headingLevel === 'h4' ? 'mcr-h4-bold' : undefined

    const headingContent = (
        <>
            <span className="srOnly">{`${role}, `}</span>
            <span className={headingClassName}>{heading}</span>
        </>
    )

    return (
        <div className={styles.accessibleAlertBanner}>
            <Alert role={role} validation={validation} {...rest}>
                {heading && (
                    <AlertHeading level={headingLevel}>
                        {headingContent}
                    </AlertHeading>
                )}
                {children &&
                    (validation ? children : <AlertText>{children}</AlertText>)}
            </Alert>
        </div>
    )
}
