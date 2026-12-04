import { ValidationError } from 'yup'
import type { FileItemT } from '../../../../components'
import type { FileStatus } from '../../../../components/FileUpload/FileProcessor/FileProcessor'
import { ILOSActuarialReportFormSchema } from './ILOSActuarialReportSchema'

const fileItem = (status: FileStatus, name = 'ilos-report.pdf'): FileItemT => ({
    id: `${name}-${status}`,
    name,
    key: `fakeS3Key-${name}`,
    s3URL: `s3://bucketname/key/${name}`,
    sha256: 'fakesha',
    status,
})

const validValues = {
    ilosDocuments: [fileItem('UPLOAD_COMPLETE')],
    programIDs: ['abbdf9b0-c49e-4c4c-bb6f-040cb7b51cce'],
    ilosRateDateStart: '2023-07-01',
    ilosRateDateEnd: '2024-06-30',
}

// Runs the schema and returns every error message, grouped by field
const validationErrors = async (
    values: Record<string, unknown>
): Promise<Record<string, string[]>> => {
    try {
        await ILOSActuarialReportFormSchema().validate(values, {
            abortEarly: false,
        })
        return {}
    } catch (err) {
        if (!(err instanceof ValidationError)) throw err
        return err.inner.reduce<Record<string, string[]>>((acc, inner) => {
            const path = inner.path ?? 'unknown'
            acc[path] = [...(acc[path] ?? []), inner.message]
            return acc
        }, {})
    }
}

describe('ILOSActuarialReportFormSchema', () => {
    it('passes with every field filled in correctly', async () => {
        expect(await validationErrors(validValues)).toEqual({})
    })

    it('requires every field', async () => {
        expect(
            await validationErrors({
                ilosDocuments: [],
                programIDs: [],
                ilosRateDateStart: undefined,
                ilosRateDateEnd: undefined,
            })
        ).toEqual({
            ilosDocuments: ['You must upload at least one document'],
            programIDs: ['You must select at least one program'],
            ilosRateDateStart: ['You must enter a start date'],
            ilosRateDateEnd: ['You must enter an end date'],
        })
    })

    describe('Upload documents', () => {
        it.each<FileStatus>(['PENDING', 'SCANNING'])(
            'blocks continuing while a file is %s',
            async (status) => {
                const errors = await validationErrors({
                    ...validValues,
                    ilosDocuments: [
                        fileItem('UPLOAD_COMPLETE'),
                        fileItem(status, 'other.pdf'),
                    ],
                })
                expect(errors).toEqual({
                    ilosDocuments: [
                        'You must wait for all documents to finish uploading before continuing',
                    ],
                })
            }
        )

        it.each<FileStatus>([
            'UPLOAD_ERROR',
            'SCANNING_ERROR',
            'DUPLICATE_NAME_ERROR',
        ])('blocks continuing when a file has %s', async (status) => {
            const errors = await validationErrors({
                ...validValues,
                ilosDocuments: [
                    fileItem('UPLOAD_COMPLETE'),
                    fileItem(status, 'other.pdf'),
                ],
            })
            expect(errors).toEqual({
                ilosDocuments: [
                    'You must remove all documents with error messages before continuing',
                ],
            })
        })

        it('accepts more than one completed file', async () => {
            expect(
                await validationErrors({
                    ...validValues,
                    ilosDocuments: [
                        fileItem('UPLOAD_COMPLETE', 'report.pdf'),
                        fileItem('UPLOAD_COMPLETE', 'supporting.xlsx'),
                    ],
                })
            ).toEqual({})
        })
    })

    describe('ILOS rating period', () => {
        it.each([
            ['an incomplete date', '7/1/'],
            ['a date with an impossible day', '02/30/2023'],
            ['an impossible ISO date', '2023-02-30'],
            ['text', 'last year'],
        ])('rejects %s as the start date', async (_label, value) => {
            const errors = await validationErrors({
                ...validValues,
                ilosRateDateStart: value,
            })
            expect(errors.ilosRateDateStart).toEqual([
                'The start date must be in MM/DD/YYYY format, like 01/01/2030',
            ])
        })

        it('rejects a badly formatted end date', async () => {
            const errors = await validationErrors({
                ...validValues,
                ilosRateDateEnd: '13/45/2024',
            })
            expect(errors).toEqual({
                ilosRateDateEnd: [
                    'The end date must be in MM/DD/YYYY format, like 01/01/2030',
                ],
            })
        })

        it('rejects an end date before the start date', async () => {
            const errors = await validationErrors({
                ...validValues,
                ilosRateDateStart: '2024-06-30',
                ilosRateDateEnd: '2023-07-01',
            })
            expect(errors).toEqual({
                ilosRateDateEnd: [
                    'The end date must come after the start date',
                ],
            })
        })

        it('rejects an end date on the same day as the start date', async () => {
            const errors = await validationErrors({
                ...validValues,
                ilosRateDateStart: '2023-07-01',
                ilosRateDateEnd: '2023-07-01',
            })
            expect(errors).toEqual({
                ilosRateDateEnd: [
                    'The end date must come after the start date',
                ],
            })
        })

        it('accepts an end date the day after the start date', async () => {
            expect(
                await validationErrors({
                    ...validValues,
                    ilosRateDateStart: '2023-07-01',
                    ilosRateDateEnd: '2023-07-02',
                })
            ).toEqual({})
        })

        it('only reports the format error when the start date is invalid', async () => {
            // With no valid start date there is nothing to compare the end date to
            const errors = await validationErrors({
                ...validValues,
                ilosRateDateStart: 'not a date',
                ilosRateDateEnd: '2023-07-01',
            })
            expect(errors).toEqual({
                ilosRateDateStart: [
                    'The start date must be in MM/DD/YYYY format, like 01/01/2030',
                ],
            })
        })
    })
})
