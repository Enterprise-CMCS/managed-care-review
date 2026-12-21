import { useCallback } from 'react'
import { Document, GenericDocument } from '../gen/gqlClient'
import { useS3 } from '../contexts/S3Context'
import { BucketShortName } from '../s3'

type ParsedDocumentWithLinkType =
    ({ url: string | null } & Document) | GenericDocument

const useDocument = () => {
    const { getKey, getURL } = useS3()
    const getDocumentsWithS3KeyAndUrl = useCallback(
        async <T = Record<string, unknown>,>(
            documents: Array<(T & Document) | GenericDocument>,
            bucket: BucketShortName
        ): Promise<Array<T & ParsedDocumentWithLinkType>> => {
            return Promise.all(
                documents.map(async (doc) => {
                    // Match the backend's precedence; legacy references can point
                    // somewhere different from the canonical stored object.
                    const key = doc.s3Key || getKey(doc.s3URL)
                    if (!key)
                        return {
                            ...doc,
                            s3Key: null,
                            url: null,
                        }

                    // A failed fallback should only leave this row unlinked.
                    const documentLink =
                        doc.downloadURL ||
                        (await getURL(key, bucket).catch(() => null))
                    return {
                        ...doc,
                        s3Key: key,
                        url: documentLink,
                    }
                })
            )
        },
        [getURL, getKey]
    )

    return { getDocumentsWithS3KeyAndUrl }
}

export { useDocument }
