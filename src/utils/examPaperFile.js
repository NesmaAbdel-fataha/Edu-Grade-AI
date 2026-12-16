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
  if (!type || file?.mimetype !== type.mimeType) {
    throw new BadRequestError('Exam paper must be a PDF, JPEG, PNG, or WEBP file with a matching file type.');
  }
  if (!Number.isInteger(file?.size) || file.size < 1) {
    throw new BadRequestError('Exam paper file cannot be empty.');
  }
  if (file.size > type.maxSize) {
    const limit = extension === '.pdf' ? '20MB' : '5MB';
    throw new BadRequestError(`Exam paper file size cannot exceed ${limit}.`);
  }
  return type;
}

/**
 * Detects the file MIME type from header magic bytes.
 *
 * NOTE: Magic-byte inspection validates file headers against declared types,
 * but does not perform full document parsing or guarantee the absence of
 * polyglot payloads or malicious active content (such as embedded scripts in PDFs).
 */
export function detectFileSignature(header) {
  if (!Buffer.isBuffer(header)) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (header.length >= 8 && header.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    return 'image/png';
  }
  // JPEG: FF D8 FF
  if (header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
    return 'image/jpeg';
  }
  // WEBP: RIFF....WEBP
  if (
    header.length >= 12 &&
    header.subarray(0, 4).toString('ascii') === 'RIFF' &&
    header.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  // PDF: %PDF-
  if (header.length >= 5 && header.subarray(0, 5).toString('ascii') === '%PDF-') {
    return 'application/pdf';
  }

  return null;
}

async function readHeader(filePathOrBuffer) {
  if (Buffer.isBuffer(filePathOrBuffer)) {
    return filePathOrBuffer.subarray(0, Math.min(12, filePathOrBuffer.length));
  }
  if (typeof filePathOrBuffer !== 'string' || !filePathOrBuffer) {
    throw new BadRequestError('File path or buffer is required.');
  }
  try {
    const file = await open(filePathOrBuffer, 'r');
    try {
      const bytes = Buffer.alloc(12);
      const { bytesRead } = await file.read(bytes, 0, bytes.length, 0);
      return bytes.subarray(0, bytesRead);
    } finally {
      await file.close();
    }
  } catch (error) {
    if (error instanceof BadRequestError) throw error;
    throw new BadRequestError('File could not be read for signature validation.');
  }
}

export async function validateExamPaperFileSignature(filePathOrBuffer, mimeType) {
  const header = await readHeader(filePathOrBuffer);
  const detected = detectFileSignature(header);
  const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
  if (!detected || detected !== mimeType || !allowed.includes(mimeType)) {
    throw new BadRequestError('Exam paper content does not match its declared file type.');
  }
}

const SUPPORTED_IMAGE_TYPES = new Map([
  ['.jpg', { mimeType: 'image/jpeg', maxSize: 5 * 1024 * 1024 }],
  ['.jpeg', { mimeType: 'image/jpeg', maxSize: 5 * 1024 * 1024 }],
  ['.png', { mimeType: 'image/png', maxSize: 5 * 1024 * 1024 }],
  ['.webp', { mimeType: 'image/webp', maxSize: 5 * 1024 * 1024 }],
]);

export function validateImageFileMetadata(file) {
  const extension = path.extname(file?.originalname || '').toLowerCase();
  const type = SUPPORTED_IMAGE_TYPES.get(extension);
  if (!type || file?.mimetype !== type.mimeType) {
    throw new BadRequestError('Only image files (jpeg, jpg, png, webp) are allowed.');
  }
  if (!Number.isInteger(file?.size) || file.size < 1) {
    throw new BadRequestError('Uploaded image files cannot be empty.');
  }
  if (file.size > type.maxSize) {
    throw new BadRequestError('Image file size cannot exceed 5MB.');
  }
  return type;
}

export async function validateImageFileSignature(filePathOrBuffer, mimeType) {
  const header = await readHeader(filePathOrBuffer);
  const detected = detectFileSignature(header);
  const allowed = ['image/png', 'image/jpeg', 'image/webp'];
  if (!detected || detected !== mimeType || !allowed.includes(mimeType)) {
    throw new BadRequestError('Image content does not match its declared file type.');
  }
}

