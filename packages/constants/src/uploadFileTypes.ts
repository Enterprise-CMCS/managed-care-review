import type { UploadFileType } from './gen/gqlClient'

export const UPLOAD_FILE_TYPE_TO_MIME = {
    PDF: 'application/pdf',
    DOC: 'application/msword',
    DOCX: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    XLS: 'application/vnd.ms-excel',
    XLSX: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    XLSM: 'application/vnd.ms-excel.sheet.macroEnabled.12',
    XLTM: 'application/vnd.ms-excel.template.macroEnabled.12',
    XLAM: 'application/vnd.ms-excel.addin.macroEnabled.12',
    CSV: 'text/csv',
} as const satisfies Record<UploadFileType, string>
