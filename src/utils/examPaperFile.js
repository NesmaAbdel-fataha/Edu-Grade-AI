import path from 'node:path';
import { open } from 'node:fs/promises';
import { BadRequestError } from '../core/errors/AppError.js';

const SUPPORTED_TYPES = new Map([
  ['.pdf', { mimeType: 'application/pdf', maxSize: 20 * 1024 * 1024 }],
  ['.jpg', { mimeType: 'image/jpeg', maxSize: 5 * 1024 * 1024 }],
  ['.jpeg', { mimeType: 'image/jpeg', maxSize: 5 * 1024 * 1024 }],
  ['.png', { mimeType: 'image/png', maxSize: 5 * 1024 * 1024 }],
  ['.webp', { mimeType: 'image/webp', maxSize: 5 * 1024 * 1024 }],
]);

export function validateExamPaperFileMetadata(file) {
  const extension = path.extname(file?.originalname || '').toLowerCase();
  const type = SUPPORTED_TYPES.get(extension);
  if (!type || file.mimetype !== type.mimeType) {
    throw new BadRequestError('Exam paper must be a PDF, JPEG, PNG, or WEBP file with a matching file type.');
  }
  if (!Number.isInteger(file.size) || file.size < 1) {
    throw new BadRequestError('Exam paper file cannot be empty.');
  }
  if (file.size > type.maxSize) {
    const limit = extension === '.pdf' ? '20MB' : '5MB';
    throw new BadRequestError(`Exam paper file size cannot exceed ${limit}.`);
  }
  return type;
}

export async function validateExamPaperFileSignature(filePath, mimeType) {
  const file = await open(filePath, 'r');
  try {
    const bytes = Buffer.alloc(12);
    const { bytesRead } = await file.read(bytes, 0, bytes.length, 0);
    const header = bytes.subarray(0, bytesRead);
    const valid = mimeType === 'application/pdf'
      ? header.subarray(0, 5).toString() === '%PDF-'
      : mimeType === 'image/png'
        ? header.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        : mimeType === 'image/jpeg'
          ? header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff
          : mimeType === 'image/webp'
            ? header.subarray(0, 4).toString() === 'RIFF' && header.subarray(8, 12).toString() === 'WEBP'
            : false;
    if (!valid) throw new BadRequestError('Exam paper content does not match its declared file type.');
  } finally {
    await file.close();
  }
}
