import { ContractFormData } from '../gen/gqlClient'

/**
 * Returns a review determination for an ENROLLMENT_BROKER submission based on form data.
 *
 * @param formData - formData of the ENROLLMENT_BROKER submission
 * @returns {true} - BASE contracts are subject to review
 * @returns {false} - AMENDMENT contracts are not subject to review
 */
const ebReviewDetermination = (
    formData: Pick<ContractFormData, 'contractType'>
): boolean =>
    formData.contractType === 'BASE'

export { ebReviewDetermination }
