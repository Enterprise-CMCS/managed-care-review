import { act, waitFor, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { FileUpload, FileUploadProps, S3FileData } from './FileUpload'
import { FileItemT } from './FileProcessor/FileProcessor'
import { SPACER_GIF } from './constants'
import {
    TEST_DOC_FILE,
    TEST_PDF_FILE,
    TEST_PNG_FILE,
    TEST_TEXT_FILE,
    TEST_VIDEO_FILE,
    dragAndDrop,
    fakeRequest,
    userClickByRole,
    renderWithProviders,
} from '../../testHelpers'

describe('FileUpload component', () => {
    const testProps: FileUploadProps = {
        id: 'Default',
        name: 'Default Input',
        label: 'File input label',
        uploadFile: (_file: File) =>
            fakeRequest<S3FileData>(
                true,
                {
                    key: 'testtest',
                    s3URL: 's3://bucketname/key/fakeS3url',
                },
                50
            ), // timeout to give vitest time to look for loading text
        scanFile: async (_key: string) => {
            await fakeRequest<S3FileData>(
                true,
                {
                    key: 'testtest',
                    s3URL: 's3://bucketname/key/fakeS3url',
                },
                50
            ) // timeout to give vitest time to look for loading state
            return
        },
        onFileItemsUpdate: () => {
            return
        },
    }
    beforeEach(() => vi.clearAllMocks())

    it('renders without errors', async () => {
        renderWithProviders(<FileUpload {...testProps} />)
        expect(screen.getByTestId('file-input')).toBeInTheDocument()
        expect(screen.getByTestId('file-input')).toHaveClass('usa-file-input')
        expect(screen.getByText('File input label')).toBeInTheDocument()
    })

    it('renders with initial items in file list', async () => {
        const initialItems: FileItemT[] = [
            {
                id: '3cef7a28-bd28-47d7-b838-ddd3bfb7d405',
                key: '1620164967212-Trussel Guide to Truss - trussels-guide.pdf',
                name: 'Trussel Guide to Truss - trussels-guide.pdf',
                s3URL: "s3://local-uploads/1620164967212-Trussels' Guide to Truss - trussels-guide.pdf/Trussels' Guide to Truss - trussels-guide.pdf",
                status: 'UPLOAD_COMPLETE',
            },
        ]

        renderWithProviders(
            <FileUpload {...testProps} initialItems={initialItems} />
        )

        // check for initial items
        const items = screen.getAllByRole('listitem')
        expect(items).toHaveLength(1)
        expect(
            screen.getByText('Trussel Guide to Truss - trussels-guide.pdf')
        ).toBeInTheDocument()

        // add another file
        const inputEl = screen.getByTestId('file-input-input')
        await userEvent.upload(inputEl, TEST_PDF_FILE)
        expect(screen.getAllByRole('listitem')).toHaveLength(2)
        expect(
            screen.getByText('Trussel Guide to Truss - trussels-guide.pdf')
        ).toBeInTheDocument()
        expect(screen.getByText('testFile.pdf')).toBeInTheDocument()
    })

    it('renders a loading state while file is loading', async () => {
        renderWithProviders(<FileUpload {...testProps} />)
        const inputEl = screen.getByTestId('file-input-input')
        await userEvent.upload(inputEl, TEST_PDF_FILE)
        await screen.findByText(/Uploading/)

        const imageEl = screen.getByTestId('file-input-preview-image')
        expect(imageEl).toHaveClass('is-loading')
        expect(imageEl).toHaveAttribute('src', SPACER_GIF)
    })

    it('moves to scanning state when file is finished loading', async () => {
        renderWithProviders(<FileUpload {...testProps} />)
        const inputEl = screen.getByTestId('file-input-input')
        await userEvent.upload(inputEl, TEST_PDF_FILE)
        await screen.findByText(/Uploading/)
        await screen.findByText(/Scanning/)

        expect(screen.queryByText(/Uploading/)).toBeNull()
        expect(screen.getByTestId('file-input-preview-image')).toHaveClass(
            'is-loading'
        )
    })

    it('removes loading and scanning styles when file is complete', async () => {
        renderWithProviders(<FileUpload {...testProps} />)
        const inputEl = screen.getByTestId('file-input-input')
        await userEvent.upload(inputEl, TEST_PDF_FILE)

        await screen.findByText(/Uploading/)
        await screen.findByText(/Scanning/)

        await waitFor(() => {
            expect(screen.queryByText(/Uploading/)).toBeNull()
            expect(screen.queryByText(/Scanning/)).toBeNull()
            expect(
                screen.getByTestId('file-input-preview-image')
            ).not.toHaveClass('is-loading')
            expect(screen.getByTestId('file-input-preview-image')).toHaveClass(
                'usa-file-input__preview-image--pdf'
            )
        })
    })

    it('accepts multiple files', async () => {
        renderWithProviders(<FileUpload {...testProps} />)

        const inputEl = screen.getByTestId('file-input-input')

        await userEvent.upload(inputEl, [TEST_TEXT_FILE, TEST_PDF_FILE], {
            applyAccept: true,
        })

        await waitFor(() => {
            expect(screen.getAllByRole('listitem')).toHaveLength(2)
            expect(
                screen.queryByTestId('file-input-error')
            ).not.toBeInTheDocument()
        })
    })

    it('accepts an upload file of a valid type', async () => {
        renderWithProviders(<FileUpload {...testProps} accept=".pdf,.txt" />)

        const inputEl = screen.getByTestId('file-input-input')
        expect(inputEl).toHaveAttribute('accept', '.pdf,.txt')

        await userEvent.upload(inputEl, TEST_PDF_FILE, {
            applyAccept: true,
        })

        expect(screen.queryByTestId('file-input-error')).not.toBeInTheDocument()
        expect(screen.getByTestId('file-input-droptarget')).not.toHaveClass(
            'has-invalid-file'
        )
        expect(screen.getByRole('listitem')).toBeInTheDocument()
    })

    it('does not accept upload file of invalid type', async () => {
        renderWithProviders(<FileUpload {...testProps} accept=".pdf,.txt" />)

        const inputEl = screen.getByTestId('file-input-input')
        expect(inputEl).toHaveAttribute('accept', '.pdf,.txt')

        await userEvent.upload(inputEl, TEST_VIDEO_FILE, {
            applyAccept: true,
        })

        expect(screen.queryByRole('listitem')).toBeNull()
    })

    it('displays a duplicate file error when expected', async () => {
        renderWithProviders(
            <FileUpload {...testProps} accept=".pdf,.txt,.doc" />
        )

        const input = screen.getByTestId('file-input-input')
        await userEvent.upload(input, [TEST_DOC_FILE])
        await userEvent.upload(input, [TEST_PDF_FILE])
        await userEvent.upload(input, [TEST_DOC_FILE])

        await waitFor(() => {
            expect(screen.queryAllByText(TEST_PDF_FILE.name)).toHaveLength(1)
            expect(screen.queryAllByText(TEST_DOC_FILE.name)).toHaveLength(2)
            expect(
                screen.queryAllByText(
                    'You already added a file with this name and extension. Remove one.'
                )
            ).toHaveLength(1)
        })
    })

    it('does not display a duplicate file error for single-upload fields', async () => {
        renderWithProviders(
            <FileUpload
                {...testProps}
                accept=".pdf,.txt,.doc"
                allowMultipleUploads={false}
            />
        )

        const input = screen.getByTestId('file-input-input')
        await userEvent.upload(input, [TEST_DOC_FILE])
        await userEvent.upload(input, [TEST_DOC_FILE])

        await waitFor(() => {
            // The repeat upload replaces the file rather than being flagged as a
            // duplicate, so only one file is shown and no error is displayed.
            expect(screen.queryAllByText(TEST_DOC_FILE.name)).toHaveLength(1)
            expect(
                screen.queryByText(
                    'You already added a file with this name and extension. Remove one.'
                )
            ).not.toBeInTheDocument()
        })
    })

    it('treats a resolved scan Error as a failure, not a completed upload', async () => {
        const onFileItemsUpdate = vi.fn()
        renderWithProviders(
            <FileUpload
                {...testProps}
                uploadFile={vi.fn().mockResolvedValue({
                    key: 'scan-error.pdf',
                    s3URL: 's3://bucket/scan-error.pdf/report.pdf',
                })}
                scanFile={vi
                    .fn()
                    .mockResolvedValue(new Error('Scan request failed'))}
                onFileItemsUpdate={onFileItemsUpdate}
                accept=".pdf"
            />
        )
        await userEvent.upload(screen.getByTestId('file-input-input'), [
            TEST_PDF_FILE,
        ])
        await screen.findByText('Failed security scan, please remove')
        await waitFor(() =>
            expect(
                onFileItemsUpdate.mock.lastCall?.[0].fileItems[0].status
            ).toBe('SCANNING_ERROR')
        )
        expect(
            onFileItemsUpdate.mock.lastCall?.[0].fileItems[0].s3URL
        ).toBeUndefined()
    })

    it('completes an upload when no scan callback is configured', async () => {
        const onFileItemsUpdate = vi.fn()
        renderWithProviders(
            <FileUpload
                {...testProps}
                scanFile={undefined}
                onFileItemsUpdate={onFileItemsUpdate}
                accept=".pdf"
            />
        )
        await userEvent.upload(screen.getByTestId('file-input-input'), [
            TEST_PDF_FILE,
        ])
        await waitFor(() =>
            expect(
                onFileItemsUpdate.mock.lastCall?.[0].fileItems[0].status
            ).toBe('UPLOAD_COMPLETE')
        )
    })

    it('aborts a removed upload and ignores a late response', async () => {
        let finish!: (value: S3FileData) => void
        const pending = new Promise<S3FileData>((resolve) => {
            finish = resolve
        })
        const uploadFile = vi.fn().mockReturnValue(pending)
        const scanFile = vi.fn()
        renderWithProviders(
            <FileUpload
                {...testProps}
                uploadFile={uploadFile}
                scanFile={scanFile}
                accept=".pdf"
            />
        )
        await userEvent.upload(screen.getByTestId('file-input-input'), [
            TEST_PDF_FILE,
        ])
        await waitFor(() => expect(uploadFile).toHaveBeenCalledTimes(1))
        const signal = uploadFile.mock.calls[0][1] as AbortSignal
        await userClickByRole(screen, 'button', {
            name: `Remove ${TEST_PDF_FILE.name} document`,
        })
        expect(signal.aborted).toBe(true)
        await act(async () => {
            finish({
                key: 'late.pdf',
                s3URL: 's3://bucket/late.pdf/report.pdf',
            })
        })
        expect(screen.queryByText(TEST_PDF_FILE.name)).not.toBeInTheDocument()
        expect(scanFile).not.toHaveBeenCalled()
    })

    it('aborts polling when a scanning file is removed', async () => {
        let finish!: () => void
        const scanFile = vi.fn().mockReturnValue(
            new Promise<void>((resolve) => {
                finish = resolve
            })
        )
        renderWithProviders(
            <FileUpload {...testProps} scanFile={scanFile} accept=".pdf" />
        )
        await userEvent.upload(screen.getByTestId('file-input-input'), [
            TEST_PDF_FILE,
        ])
        await waitFor(() => expect(scanFile).toHaveBeenCalledTimes(1))
        const signal = scanFile.mock.calls[0][1] as AbortSignal
        await userClickByRole(screen, 'button', {
            name: `Remove ${TEST_PDF_FILE.name} document`,
        })
        expect(signal.aborted).toBe(true)
        await act(async () => {
            finish()
        })
        expect(screen.queryByText(TEST_PDF_FILE.name)).not.toBeInTheDocument()
    })

    it('aborts active polling on unmount', async () => {
        const scanFile = vi.fn().mockReturnValue(new Promise<void>(() => {}))
        const { unmount } = renderWithProviders(
            <FileUpload {...testProps} scanFile={scanFile} accept=".pdf" />
        )
        await userEvent.upload(screen.getByTestId('file-input-input'), [
            TEST_PDF_FILE,
        ])
        await waitFor(() => expect(scanFile).toHaveBeenCalledTimes(1))
        const signal = scanFile.mock.calls[0][1] as AbortSignal
        unmount()
        expect(signal.aborted).toBe(true)
    })

    it('keeps the saved file when a single-file replacement is rejected', async () => {
        const saved: FileItemT = {
            id: 'saved',
            name: 'saved.pdf',
            key: 'saved-key',
            s3URL: 's3://bucket/saved-key/saved.pdf',
            status: 'UPLOAD_COMPLETE',
            sha256: 'saved-hash',
        }
        const onFileItemsUpdate = vi.fn()
        renderWithProviders(
            <FileUpload
                {...testProps}
                allowMultipleUploads={false}
                initialItems={[saved]}
                onFileItemsUpdate={onFileItemsUpdate}
                accept=".pdf"
            />
        )

        const target = screen.getByTestId('file-input-droptarget')
        dragAndDrop(target, [TEST_PNG_FILE])

        expect(screen.getByTestId('file-input-error')).toBeInTheDocument()
        expect(screen.getByText(saved.name)).toBeInTheDocument()
        expect(onFileItemsUpdate).toHaveBeenLastCalledWith({
            fileItems: [saved],
        })
    })

    it('aborts a replaced single-file upload without affecting its replacement', async () => {
        let finish!: (value: S3FileData) => void
        const first = new Promise<S3FileData>((resolve) => {
            finish = resolve
        })
        const uploadFile = vi
            .fn()
            .mockReturnValueOnce(first)
            .mockResolvedValue({
                key: 'replacement.pdf',
                s3URL: 's3://bucket/replacement.pdf/report.pdf',
            })
        const onFileItemsUpdate = vi.fn()
        renderWithProviders(
            <FileUpload
                {...testProps}
                uploadFile={uploadFile}
                scanFile={undefined}
                allowMultipleUploads={false}
                onFileItemsUpdate={onFileItemsUpdate}
                accept=".pdf,.doc"
            />
        )
        const input = screen.getByTestId('file-input-input')
        await userEvent.upload(input, [TEST_PDF_FILE])
        await waitFor(() => expect(uploadFile).toHaveBeenCalledTimes(1))
        const signal = uploadFile.mock.calls[0][1] as AbortSignal
        const target = screen.getByTestId('file-input-droptarget')
        dragAndDrop(target, [TEST_PNG_FILE])
        expect(signal.aborted).toBe(false)
        await userEvent.upload(input, [TEST_DOC_FILE])
        await waitFor(() => expect(uploadFile).toHaveBeenCalledTimes(2))
        expect(signal.aborted).toBe(true)
        await act(async () => {
            finish({ key: 'old.pdf', s3URL: 's3://bucket/old.pdf/report.pdf' })
        })
        await waitFor(() =>
            expect(
                onFileItemsUpdate.mock.lastCall?.[0].fileItems[0].status
            ).toBe('UPLOAD_COMPLETE')
        )
        expect(onFileItemsUpdate.mock.lastCall?.[0].fileItems[0].key).toBe(
            'replacement.pdf'
        )
        expect(screen.queryByText(TEST_PDF_FILE.name)).not.toBeInTheDocument()
    })

    it('calls uploadFile, scanFile and onFileItemsUpdate when file is successfully added', async () => {
        const props: FileUploadProps = {
            id: 'Default',
            name: 'Default Input',
            label: 'File input label',
            uploadFile: vi
                .fn()
                .mockResolvedValue({ key: '12313', s3Url: 's3:/12313' }),
            scanFile: vi.fn().mockResolvedValue(undefined),
            onFileItemsUpdate: vi.fn().mockResolvedValue(undefined),
            accept: '.pdf,.txt',
        }

        renderWithProviders(<FileUpload {...props} />)

        const input = screen.getByTestId('file-input-input')
        await userEvent.upload(input, [TEST_PDF_FILE])
        await waitFor(() => {
            expect(props.uploadFile).toHaveBeenCalled()
            expect(props.scanFile).toHaveBeenCalled()
            expect(props.onFileItemsUpdate).toHaveBeenCalled()
        })
    })

    it('calls uploadFile, scanFile', async () => {
        const props: FileUploadProps = {
            id: 'Default',
            name: 'Default Input',
            label: 'File input label',
            uploadFile: vi
                .fn()
                .mockResolvedValue({ key: '12313', s3Url: 's3:/12313' }),
            scanFile: vi.fn().mockRejectedValue(new Error('failed')),
            onFileItemsUpdate: vi.fn().mockResolvedValue(undefined),
            accept: '.pdf,.txt',
        }

        renderWithProviders(<FileUpload {...props} />)

        const input = screen.getByTestId('file-input-input')
        await userEvent.upload(input, [TEST_PDF_FILE])
        await waitFor(() => {
            expect(props.uploadFile).toHaveBeenCalled()
            expect(props.scanFile).toHaveBeenCalled()
            expect(props.onFileItemsUpdate).toHaveBeenCalled()
        })
    })

    it('retries only the selected item when two items share the same File', async () => {
        const uploadFile = vi
            .fn()
            .mockRejectedValueOnce(new Error('First failed'))
            .mockRejectedValueOnce(new Error('Second failed'))
            .mockReturnValue(new Promise<S3FileData>(() => {}))
        const onFileItemsUpdate = vi.fn()
        renderWithProviders(
            <FileUpload
                {...testProps}
                uploadFile={uploadFile}
                onFileItemsUpdate={onFileItemsUpdate}
                accept=".pdf"
            />
        )
        const input = screen.getByTestId('file-input-input')
        await userEvent.upload(input, [TEST_PDF_FILE])
        await waitFor(() => expect(uploadFile).toHaveBeenCalledTimes(1))
        await userEvent.upload(input, [TEST_PDF_FILE])
        await waitFor(() =>
            expect(
                onFileItemsUpdate.mock.lastCall?.[0].fileItems.map(
                    (item: FileItemT) => item.status
                )
            ).toEqual(['UPLOAD_ERROR', 'UPLOAD_ERROR'])
        )
        await userEvent.click(
            screen.getAllByRole('button', { name: /Retry upload/ })[0]
        )
        await waitFor(() => expect(uploadFile).toHaveBeenCalledTimes(3))
        expect(
            onFileItemsUpdate.mock.lastCall?.[0].fileItems.map(
                (item: FileItemT) => item.status
            )
        ).toEqual(['PENDING', 'UPLOAD_ERROR'])
    })

    it('calls uploadFile again when failed scan is retried', async () => {
        const props: FileUploadProps = {
            id: 'Default',
            name: 'Default Input',
            label: 'File input label',
            uploadFile: vi
                .fn()
                .mockResolvedValue({ key: '12313', s3Url: 's3:/12313' }),
            scanFile: vi.fn().mockRejectedValue(new Error('failed')),
            onFileItemsUpdate: vi.fn().mockResolvedValue(undefined),
            accept: '.pdf,.txt',
        }

        renderWithProviders(<FileUpload {...props} />)

        const input = screen.getByTestId('file-input-input')
        await userEvent.upload(input, [TEST_PDF_FILE])
        await waitFor(() => {
            expect(props.uploadFile).toHaveBeenCalled()
            expect(props.onFileItemsUpdate).toHaveBeenCalled()
        })

        await userClickByRole(screen, 'button', { name: /Retry/ })
        await waitFor(() => expect(props.uploadFile).toHaveBeenCalled())
    })

    describe('list summary heading', () => {
        it('display list count - X files added', async () => {
            renderWithProviders(
                <FileUpload {...testProps} accept=".pdf,.txt,.doc" />
            )

            const input = screen.getByTestId('file-input-input')
            await userEvent.upload(input, [TEST_DOC_FILE])
            await userEvent.upload(input, [TEST_PDF_FILE])
            await waitFor(() =>
                expect(screen.getByText(/2 files added/)).toBeInTheDocument()
            )
        })

        it('displays error count when scan error occurs', async () => {
            renderWithProviders(
                <FileUpload
                    {...testProps}
                    scanFile={vi.fn().mockRejectedValue(new Error('failed'))}
                    accept=".pdf,.txt,.doc"
                />
            )

            const input = screen.getByTestId('file-input-input')
            await userEvent.upload(input, [TEST_DOC_FILE])
            await waitFor(() => {
                expect(screen.getByText(/1 file added/)).toBeInTheDocument()
                expect(screen.getByText(/1 error/)).toBeInTheDocument()
            })
        })

        it('displays error count when duplicate name occurs', async () => {
            renderWithProviders(
                <FileUpload {...testProps} accept=".pdf,.txt,.doc" />
            )

            const input = screen.getByTestId('file-input-input')
            await userEvent.upload(input, [TEST_DOC_FILE])
            await userEvent.upload(input, [TEST_DOC_FILE])

            expect(screen.getByText(/2 files added/)).toBeInTheDocument()
            expect(screen.getByText(/1 error/)).toBeInTheDocument()
        })

        it('displays complete count when file upload completes without issue', async () => {
            renderWithProviders(
                <FileUpload {...testProps} accept=".pdf,.txt,.doc" />
            )

            const input = screen.getByTestId('file-input-input')
            await userEvent.upload(input, [TEST_DOC_FILE])
            await waitFor(() => {
                expect(screen.getByText(/1 file added/)).toBeInTheDocument()
                expect(screen.queryByText(/Uploading/)).toBeNull()
            })

            await waitFor(() =>
                expect(screen.queryByText(/Scanning/)).toBeNull()
            )
            await waitFor(() => {
                expect(
                    screen.getByTestId('file-input-preview-image')
                ).not.toHaveClass('is-loading')
                expect(screen.getByText(/1 complete/)).toBeInTheDocument()
            })
        })

        it('displays pending count when file upload is still in progress', async () => {
            renderWithProviders(
                <FileUpload {...testProps} accept=".pdf,.txt,.doc" />
            )

            const input = screen.getByTestId('file-input-input')
            await userEvent.upload(input, [TEST_DOC_FILE])
            await waitFor(() => {
                expect(screen.getByText(/1 file added/)).toBeInTheDocument()
                expect(screen.getByText(/1 pending/)).toBeInTheDocument()
            })
        })
    })
    describe('drag and drop behavior', () => {
        it('does not accept a drop file that has an invalid type', async () => {
            const { getByTestId, queryByTestId } = renderWithProviders(
                <FileUpload {...testProps} accept=".pdf" />
            )

            const inputEl = getByTestId('file-input-input')
            expect(inputEl).toHaveAttribute('accept', '.pdf')

            const targetEl = getByTestId('file-input-droptarget')
            dragAndDrop(targetEl, [TEST_PNG_FILE])

            expect(getByTestId('file-input-error')).toHaveTextContent(
                'This is not a valid file type'
            )
            expect(getByTestId('file-input-error')).toHaveClass(
                'usa-file-input__accepted-files-message'
            )
            expect(getByTestId('file-input-droptarget')).toHaveClass(
                'has-invalid-file'
            )

            expect(queryByTestId('file-input-preview')).not.toBeInTheDocument()
        })

        it('does not accept a drop that has valid and invalid files together', () => {
            const { getByTestId, queryByTestId } = renderWithProviders(
                <FileUpload {...testProps} accept=".pdf" />
            )

            const inputEl = getByTestId('file-input-input')
            expect(inputEl).toHaveAttribute('accept', '.pdf')

            const targetEl = getByTestId('file-input-droptarget')
            dragAndDrop(targetEl, [TEST_PDF_FILE, TEST_PNG_FILE])

            expect(
                screen.queryByText(TEST_PDF_FILE.name)
            ).not.toBeInTheDocument()
            expect(getByTestId('file-input-error')).toHaveTextContent(
                'This is not a valid file type'
            )
            expect(getByTestId('file-input-error')).toHaveClass(
                'usa-file-input__accepted-files-message'
            )
            expect(getByTestId('file-input-droptarget')).toHaveClass(
                'has-invalid-file'
            )

            expect(queryByTestId('file-input-preview')).not.toBeInTheDocument()
        })
    })
})
