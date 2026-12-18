import { render, screen } from '@testing-library/react'
import { mockValidCMSUser } from '@mc-review/mocks'
import { QuestionDisplayTable } from './QuestionDisplayTable'

it('renders the supplied Q&A download URL as a secure link', () => {
    const user = mockValidCMSUser()
    const downloadURL = 'https://example.com/question.pdf?X-Amz-Signature=test'
    render(
        <QuestionDisplayTable
            documents={[
                {
                    name: 'Question document',
                    s3URL: 's3://bucket/question-key/file.pdf',
                    createdAt: new Date(),
                    addedBy: user,
                    downloadURL,
                },
            ]}
            user={user}
            onlyDisplayInitial={false}
        />
    )

    const link = screen.getByRole('link', {
        name: 'Question document (opens in new window)',
    })
    expect(link).toHaveAttribute('href', downloadURL)
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
})
