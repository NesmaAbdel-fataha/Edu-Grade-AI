import { createClient } from '@supabase/supabase-js';
import path from 'node:path';
import { BadRequestError, NotFoundError, AppError } from '../../core/errors/AppError.js';

export const APPROVED_STORAGE_FOLDERS = Object.freeze([
  'student-papers',
  'assessment-exams',
  'assessment-answer-keys',
]);
const APPROVED_FOLDERS_SET = new Set(APPROVED_STORAGE_FOLDERS);

export function assertApprovedFolder(folder) {
  if (!folder || !APPROVED_FOLDERS_SET.has(folder)) {
    throw new BadRequestError(`Invalid or unapproved storage folder "${folder}".`);
  }
  return folder;
}

export function assertSafeStorageFileName(fileName) {
  if (!fileName || typeof fileName !== 'string') {
    throw new BadRequestError('Storage filename is required.');
  }
  if (
    fileName.includes('..') ||
    fileName.includes('/') ||
    fileName.includes('\\') ||
    /[\u0000-\u001f\u007f]/.test(fileName)
  ) {
    throw new BadRequestError('Invalid file name or path traversal detected.');
  }
  const clean = path.basename(fileName);
  if (!clean || clean === '.' || clean === '..') {
    throw new BadRequestError('Invalid file name for storage.');
  }
  return clean;
}

export class SupabaseStorageProvider {
  constructor(options = {}) {
    this.name = 'supabase';
    this.bucket = options.bucket || process.env.SUPABASE_BUCKET || 'edugrade-private';
    const supabaseUrl = options.supabaseUrl !== undefined ? options.supabaseUrl : process.env.SUPABASE_URL;
    const supabaseKey = options.supabaseKey !== undefined ? options.supabaseKey : process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!options.client && (!supabaseUrl || !supabaseKey)) {
      throw new AppError(
        'Storage configuration error: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for Supabase storage.',
        500,
        'STORAGE_CONFIGURATION_ERROR'
      );
    }

    this.client = options.client || createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }

  parseKey(keyOrUrl) {
    if (!keyOrUrl || typeof keyOrUrl !== 'string') {
      throw new BadRequestError('Storage key or URL is required.');
    }

    let raw = keyOrUrl.trim();

    // If it is a full signed or public URL, extract the path after bucket or object/sign/
    if (/^https?:\/\//i.test(raw)) {
      try {
        const parsed = new URL(raw);
        raw = parsed.pathname;
        const signMatch = raw.match(new RegExp(`/storage/v1/object/(?:sign|public)/${this.bucket}/(.+)$`, 'i'));
        if (signMatch) {
          raw = signMatch[1];
        } else if (raw.includes('/uploads/papers/')) {
          const match = raw.match(/\/uploads\/papers\/(paper_\d+_\d+\.(?:jpe?g|png|webp))$/i);
          if (match) return { folder: 'student-papers', fileName: match[1], key: `student-papers/${match[1]}` };
        }
      } catch {
        throw new BadRequestError('Invalid storage URL.');
      }
    }

    raw = raw.replace(/^\/+/, '');

    if (raw.startsWith('uploads/papers/')) {
      raw = raw.replace(/^uploads\/papers\//, 'student-papers/');
    } else if (raw.startsWith('storage/assessment-exams/')) {
      raw = raw.replace(/^storage\/assessment-exams\//, 'assessment-exams/');
    } else if (raw.startsWith('storage/assessment-answer-keys/')) {
      raw = raw.replace(/^storage\/assessment-answer-keys\//, 'assessment-answer-keys/');
    }

    if (/^paper_\d+_\d+\.(?:jpe?g|png|webp)$/i.test(raw)) {
      raw = `student-papers/${raw}`;
    }

    const firstSlash = raw.indexOf('/');
    if (firstSlash === -1) {
      throw new BadRequestError(`Invalid storage key format: "${keyOrUrl}".`);
    }

    const folder = raw.slice(0, firstSlash);
    const fileName = raw.slice(firstSlash + 1);

    assertApprovedFolder(folder);
    const cleanFileName = assertSafeStorageFileName(fileName);
    const key = `${folder}/${cleanFileName}`;

    return { folder, fileName: cleanFileName, key };
  }

  toKey(folderOrKey, maybeFileName) {
    if (maybeFileName) {
      assertApprovedFolder(folderOrKey);
      const cleanFileName = assertSafeStorageFileName(maybeFileName);
      return `${folderOrKey}/${cleanFileName}`;
    }
    return this.parseKey(folderOrKey).key;
  }

  async upload({ folder, fileName, buffer, mimeType }) {
    if (!Buffer.isBuffer(buffer)) {
      throw new BadRequestError('File buffer is required for upload.');
    }
    assertApprovedFolder(folder);
    const cleanFileName = assertSafeStorageFileName(fileName);
    const key = `${folder}/${cleanFileName}`;

    const { error } = await this.client.storage
      .from(this.bucket)
      .upload(key, buffer, {
        contentType: mimeType,
        upsert: false,
      });

    if (error) {
      throw new AppError(`Supabase Storage upload failed: ${error.message}`, 502, 'STORAGE_UPLOAD_ERROR');
    }

    return {
      key,
      fileName: cleanFileName,
      folder,
      size: buffer.length,
      mimeType,
    };
  }

  async read(folderOrKey, maybeFileName) {
    const key = this.toKey(folderOrKey, maybeFileName);
    const { data, error } = await this.client.storage
      .from(this.bucket)
      .download(key);

    if (error) {
      if (error.status === 404 || /not found/i.test(error.message)) {
        throw new NotFoundError(`Storage file not found: ${key}`);
      }
      throw new AppError(`Supabase Storage read failed: ${error.message}`, 502, 'STORAGE_READ_ERROR');
    }

    const arrayBuffer = await data.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  async delete(folderOrKey, maybeFileName) {
    const key = this.toKey(folderOrKey, maybeFileName);
    const { error } = await this.client.storage
      .from(this.bucket)
      .remove([key]);

    if (error) {
      return false;
    }
    return true;
  }

  async exists(folderOrKey, maybeFileName) {
    try {
      const key = this.toKey(folderOrKey, maybeFileName);
      const folder = path.dirname(key);
      const fileName = path.basename(key);

      const { data, error } = await this.client.storage
        .from(this.bucket)
        .list(folder, { search: fileName });

      if (error || !data) return false;
      return data.some((item) => item.name === fileName);
    } catch {
      return false;
    }
  }

  async getSignedUrl(folderOrKey, maybeFileName, expiresIn = 3600) {
    const key = this.toKey(folderOrKey, maybeFileName);
    let data, error;
    try {
      const response = await this.client.storage
        .from(this.bucket)
        .createSignedUrl(key, expiresIn);
      data = response?.data;
      error = response?.error;
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(`Supabase Storage signed URL creation failed: ${err.message}`, 502, 'STORAGE_SIGN_ERROR');
    }

    if (error || !data?.signedUrl) {
      const msg = error?.message || 'Missing signed URL in response';
      throw new AppError(`Supabase Storage signed URL creation failed: ${msg}`, 502, 'STORAGE_SIGN_ERROR');
    }
    return data.signedUrl;
  }

  async createSignedUploadUrl({ folder, fileName, mimeType, expiresIn = 900 }) {
    assertApprovedFolder(folder);
    const cleanFileName = assertSafeStorageFileName(fileName);
    const key = `${folder}/${cleanFileName}`;

    let data, error;
    try {
      const response = await this.client.storage
        .from(this.bucket)
        .createSignedUploadUrl(key, { upsert: false });
      data = response?.data;
      error = response?.error;
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(`Supabase Storage signed upload URL creation failed: ${err.message}`, 502, 'STORAGE_UPLOAD_URL_ERROR');
    }

    if (error || !data?.signedUrl) {
      const msg = error?.message || 'Missing signed upload URL in response';
      throw new AppError(`Supabase Storage signed upload URL creation failed: ${msg}`, 502, 'STORAGE_UPLOAD_URL_ERROR');
    }

    return {
      directUpload: true,
      uploadUrl: data.signedUrl,
      token: data.token,
      key,
      fileName: cleanFileName,
    };
  }
}

export default SupabaseStorageProvider;
