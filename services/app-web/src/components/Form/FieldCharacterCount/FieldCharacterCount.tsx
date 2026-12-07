import React from 'react'
import { useField } from 'formik'
import { Label, FormGroup, CharacterCount } from '@trussworks/react-uswds'
import { PoliteErrorMessage } from '../..'
import type { TextAreaProps } from '../FieldTextarea/FieldTextarea'
import styles from '../FieldTextarea/FieldTextarea.module.scss'

export const FieldCharacterCount = ({
    label,
    id,
    hint,
    error,
    showError,
    name,
    onBlur,
    value,
    'aria-describedby': ariaDescribedBy,
    ...inputProps
}: TextAreaProps): React.ReactElement => {
    const stringValue = value === undefined ? undefined : String(value)
    const [field, meta] = useField({ name })
    const isRequired = inputProps['aria-required']
    const isOverLimit = (field.value?.length ?? 0) > 1500
    // CharacterCount renders "You can enter up to 1500 characters" in an
    // element with this id, without linking it to the textarea.
    const limitInfoId = `${id}-info`
    const hintId = ariaDescribedBy ?? (hint ? `${id}-hint` : undefined)

    // Latch into onBlur to do any input cleaning
    // Initial use case is to trim away trailing whitespace in email addresses
    const customOnBlur = (
        e: React.FocusEvent<HTMLTextAreaElement, Element>
    ) => {
        if (!e) return
        e.currentTarget.value = field.value.trim()
        e.target.setCustomValidity('') //Keep this to remove the floating tool tip built into CharacterCount
        if (onBlur) onBlur(e)
    }

    return (
        <FormGroup error={showError || isOverLimit}>
            <Label htmlFor={id}>{label}</Label>
            <span className={styles.requiredOptionalText}>
                {isRequired ? 'Required' : 'Optional'}
            </span>
            {showError && meta.touched && (
                <PoliteErrorMessage formFieldLabel={label}>
                    {meta.error}
                </PoliteErrorMessage>
            )}
            {hint && (
                <p
                    role="note"
                    id={`${id}-hint`}
                    className="mcr-note margin-top-1"
                >
                    {hint}
                </p>
            )}
            <CharacterCount
                id={id}
                name={name}
                defaultValue={field.value}
                onChange={field.onChange}
                aria-describedby={
                    hintId ? `${hintId} ${limitInfoId}` : limitInfoId
                }
                onBlur={customOnBlur}
                maxLength={1500}
                isTextArea
                rows={2}
                error={showError}
                {...inputProps}
                value={stringValue}
            />
        </FormGroup>
    )
}
