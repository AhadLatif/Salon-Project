import { ValidationError } from '@salon/shared';
import type { RequestHandler } from 'express';
import multer from 'multer';

function isMalformedMultipartError(err: Error): boolean {
  return (
    err.message.includes('Multipart:') ||
    err.message.includes('Unexpected end of form') ||
    err.message.includes('Malformed part header')
  );
}

/**
 * Named multipart/form-data image upload middleware.
 * Buffers a single uploaded file under the `file` field up to `maxFileSizeBytes`
 * and translates Multer / multipart parsing failures into domain `ValidationError` (400).
 */
export function createUploadImageMiddleware(maxFileSizeBytes: number): RequestHandler {
  if (!Number.isInteger(maxFileSizeBytes) || maxFileSizeBytes <= 0) {
    throw new Error(
      'Security misconfiguration: maxFileSizeBytes must be a positive integer for upload middleware.',
    );
  }

  const singleUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: maxFileSizeBytes,
      files: 1,
      fields: 10,
    },
  }).single('file');

  return function uploadImageMiddleware(req, res, next): void {
    singleUpload(req, res, (err: unknown) => {
      if (!err) {
        next();
        return;
      }

      if (err instanceof multer.MulterError) {
        switch (err.code) {
          case 'LIMIT_FILE_SIZE':
            next(
              new ValidationError(
                `Uploaded file exceeds maximum allowed size of ${maxFileSizeBytes} bytes.`,
                {
                  file: `File exceeds maximum allowed size of ${maxFileSizeBytes} bytes.`,
                  code: err.code,
                },
              ),
            );
            return;

          case 'LIMIT_UNEXPECTED_FILE':
            next(
              new ValidationError(
                'Unexpected upload field. Upload a single image under the "file" field.',
                {
                  file: 'Expected multipart field "file".',
                  code: err.code,
                },
              ),
            );
            return;

          case 'LIMIT_FILE_COUNT':
            next(
              new ValidationError('Only one file can be uploaded per request.', {
                file: 'Maximum 1 file allowed per request.',
                code: err.code,
              }),
            );
            return;

          default:
            next(
              new ValidationError(err.message || 'Invalid multipart upload.', {
                file: err.message,
                code: err.code,
              }),
            );
            return;
        }
      }

      if (err instanceof Error && isMalformedMultipartError(err)) {
        next(
          new ValidationError('Invalid multipart/form-data request.', {
            file: err.message,
          }),
        );
        return;
      }

      next(err);
    });
  };
}
