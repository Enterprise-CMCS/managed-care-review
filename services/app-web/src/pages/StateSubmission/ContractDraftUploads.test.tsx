import { screen, waitFor } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { RoutesRecord } from '@mc-review/constants'
import {
    fetchContractMockSuccess,
    fetchCurrentUserMock,
    mockContractPackageUnlockedWithUnlockedType,
    updateContractDraftRevisionMockSuccess,
} from '@mc-review/mocks'
import {
    renderWithProviders,
    testS3Client,
    TEST_DOC_FILE,
} from '../../testHelpers'
import { ContractDetails } from './HealthPlanSubmission/ContractDetails/ContractDetails'
import { EQROContractDetails } from './EQROSubmission/EQROContractDetails/EQROContractDetails'

it.each([
    {
        contractSubmissionType: 'HEALTH_PLAN',
        path: 'health-plan',
        Form: ContractDetails,
        uploadLabel: 'Upload contract-supporting documents',
        documentField: 'supportingDocuments',
    },
    {
        contractSubmissionType: 'EQRO',
        path: 'eqro',
        Form: EQROContractDetails,
        uploadLabel: 'Upload contract',
        documentField: 'contractDocuments',
    },
] as const)(
    '$contractSubmissionType waits for uploads and scans before saving or going back',
    async ({
        contractSubmissionType,
        path,
        Form,
        uploadLabel,
        documentField,
    }) => {
        const contract = {
            ...mockContractPackageUnlockedWithUnlockedType(),
            id: '15',
            contractSubmissionType,
        }
        contract.draftRevision.formData.contractDocuments = []
        contract.draftRevision.formData.supportingDocuments = []

        const updateMock = updateContractDraftRevisionMockSuccess({
            contract: { ...contract, __typename: 'Contract' },
        })
        const matchUpdate = vi.fn(() => true)
        const upload = Promise.withResolvers<string>()
        const scan = Promise.withResolvers<void>()
        const { user } = renderWithProviders(
            <Routes>
                <Route
                    path={RoutesRecord.SUBMISSIONS_CONTRACT_DETAILS}
                    element={<Form />}
                />
                <Route
                    path={RoutesRecord.SUBMISSIONS_TYPE}
                    element={<h1>Previous step</h1>}
                />
            </Routes>,
            {
                apolloProvider: {
                    mocks: [
                        fetchCurrentUserMock({ statusCode: 200 }),
                        fetchContractMockSuccess({ contract }),
                        {
                            ...updateMock,
                            request: {
                                query: updateMock.request.query,
                                variables: matchUpdate,
                            },
                            maxUsageCount: 2,
                        },
                    ],
                },
                routerProvider: {
                    route: `/submissions/${path}/15/edit/contract-details`,
                },
                featureFlags: { 'hide-supporting-docs-page': true },
                s3Provider: {
                    ...testS3Client(),
                    uploadFile: () => upload.promise,
                    scanFile: () => scan.promise,
                },
            }
        )

        const input = await screen.findByLabelText(uploadLabel)
        const save = screen.getByRole('button', { name: 'Save as draft' })
        const back = screen.getByRole('button', { name: 'Back' })
        const fileStatus = () =>
            screen.getByRole('progressbar', {
                name: `Status of file ${TEST_DOC_FILE.name}`,
            })

        await user.upload(input, TEST_DOC_FILE)
        expect(fileStatus()).toHaveAttribute('aria-valuetext', 'uploading')
        await user.click(save)
        expect(screen.getByText('Draft not saved')).toBeInTheDocument()
        expect(matchUpdate).not.toHaveBeenCalled()

        upload.resolve('test-document-key')
        await waitFor(() =>
            expect(fileStatus()).toHaveAttribute(
                'aria-valuetext',
                'scanning for viruses'
            )
        )
        await user.click(back)
        await user.click(save)
        expect(input).toBeInTheDocument()
        expect(matchUpdate).not.toHaveBeenCalled()
        expect(
            screen.queryByTestId('saveAsDraftSuccessBanner')
        ).not.toBeInTheDocument()

        scan.resolve()
        await waitFor(() =>
            expect(fileStatus()).toHaveAttribute(
                'aria-valuetext',
                'upload complete'
            )
        )
        await user.click(save)
        expect(
            await screen.findByTestId('saveAsDraftSuccessBanner')
        ).toBeInTheDocument()
        expect(screen.queryByText('Draft not saved')).not.toBeInTheDocument()
        const expectedUpdate = expect.objectContaining({
            input: expect.objectContaining({
                formData: expect.objectContaining({
                    [documentField]: [
                        expect.objectContaining({ name: TEST_DOC_FILE.name }),
                    ],
                }),
            }),
        })
        expect(matchUpdate).toHaveBeenCalledTimes(1)
        expect(matchUpdate).toHaveBeenCalledWith(expectedUpdate)

        await user.click(back)
        expect(
            await screen.findByRole('heading', { name: 'Previous step' })
        ).toBeInTheDocument()
        expect(matchUpdate).toHaveBeenCalledTimes(2)
        expect(matchUpdate).toHaveBeenLastCalledWith(expectedUpdate)
    }
)

it.each([true, false])(
    'Health Plan Back skips saving unchanged supporting documents (shown: %s)',
    async (showSupportingDocuments) => {
        const contract = {
            ...mockContractPackageUnlockedWithUnlockedType(),
            id: '15',
            contractSubmissionType: 'HEALTH_PLAN' as const,
        }
        contract.draftRevision.formData.contractDocuments = []
        contract.draftRevision.formData.supportingDocuments = [
            {
                name: 'saved.pdf',
                s3URL: 's3://fake-bucket/saved-key/saved.pdf',
                sha256: 'saved-hash',
            },
        ]
        const updateMock = updateContractDraftRevisionMockSuccess({
            contract: { ...contract, __typename: 'Contract' },
        })
        const matchUpdate = vi.fn(() => true)
        const { user } = renderWithProviders(
            <Routes>
                <Route
                    path={RoutesRecord.SUBMISSIONS_CONTRACT_DETAILS}
                    element={<ContractDetails />}
                />
                <Route
                    path={RoutesRecord.SUBMISSIONS_TYPE}
                    element={<h1>Previous step</h1>}
                />
            </Routes>,
            {
                apolloProvider: {
                    mocks: [
                        fetchCurrentUserMock({ statusCode: 200 }),
                        fetchContractMockSuccess({ contract }),
                        {
                            ...updateMock,
                            request: {
                                query: updateMock.request.query,
                                variables: matchUpdate,
                            },
                        },
                    ],
                },
                routerProvider: {
                    route: '/submissions/health-plan/15/edit/contract-details',
                },
                featureFlags: {
                    'hide-supporting-docs-page': showSupportingDocuments,
                },
            }
        )

        await user.click(await screen.findByRole('button', { name: 'Back' }))
        expect(
            await screen.findByRole('heading', { name: 'Previous step' })
        ).toBeInTheDocument()
        expect(matchUpdate).not.toHaveBeenCalled()
    }
)
