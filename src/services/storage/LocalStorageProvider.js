import fs from 'node:fs';
import { readFile, writeFile, unlink, stat } from 'node:fs/promises';
import path from 'node:path';
import { BadRequestError, NotFoundError } from '../../core/errors/AppError.js';

const FOLDER_DIRECTORIES = {
  'student-papers': path.join(process.cwd(), 'uploads', 'papers'),
  'assessment-exams': path.join(process.cwd(), 'storage', 'assessment-exams'),
  'assessment-answer-keys': path.join(process.cwd(), 'storage', 'assessment-answer-keys'),
};

export class LocalStorageProvider {
  constructor(options = {}) {
    this.name = 'local';
    this.folderDirectories = {
      ...FOLDER_DIRECTORIES,
      ...(options.folderDirectories || {}),
    };

    // Ensure all directories exist
    for (const dir of Object.values(this.folderDirectories)) {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    }
  }

  resolveDirectory(folder) {
    const dir = this.folderDirectories[folder];
    if (!dir) {
      throw new BadRequestError(`Invalid storage folder "${folder}".`);
    }
    return dir;
  }

  resolvePath(folder, fileName) {
    const baseDir = this.resolveDirectory(folder);
    if (!fileName || typeof fileName !== 'string' || fileName.includes('..') || fileName.includes('/') || fileName.includes('\\')) {
      throw new BadRequestError('Invalid file name or path traversal detected.');
    }
    const sanitizedFileName = path.basename(fileName);
    if (!sanitizedFileName || sanitizedFileName === '.' || sanitizedFileName === '..') {
      throw new BadRequestError('Invalid file name for storage.');
    }
    const targetPath = path.resolve(baseDir, sanitizedFileName);
    const relative = path.relative(path.resolve(baseDir), targetPath);
    if (relative.startsWith('..') || path.isAbsolute(relative)) {
      throw new BadRequestError('Storage path traversal detected.');
    }
    return targetPath;
  }

  parseKey(keyOrUrl) {
    if (!keyOrUrl || typeof keyOrUrl !== 'string') {
      throw new BadRequestError('Storage key or URL is required.');
    }

    let raw = keyOrUrl.trim();

    // Handle full HTTP URL (e.g., http://localhost:5000/uploads/papers/paper_123.png)
    if (/^https?:\/\//i.test(raw)) {
      try {
        const parsed = new URL(raw);
        raw = parsed.pathname;
      } catch {
        throw new BadRequestError('Invalid storage URL.');
      }
    }

    // Strip leading slashes
    raw = raw.replace(/^\/+/, '');

    if (raw.startsWith('uploads/papers/')) {
      return { folder: 'student-papers', fileName: path.basename(raw) };
    }
    if (raw.startsWith('storage/assessment-exams/')) {
      return { folder: 'assessment-exams', fileName: path.basename(raw) };
    }
    if (raw.startsWith('storage/assessment-answer-keys/')) {
      return { folder: 'assessment-answer-keys', fileName: path.basename(raw) };
    }
    if (raw.startsWith('student-papers/')) {
      return { folder: 'student-papers', fileName: path.basename(raw) };
    }
    if (raw.startsWith('assessment-exams/')) {
      return { folder: 'assessment-exams', fileName: path.basename(raw) };
    }
    if (raw.startsWith('assessment-answer-keys/')) {
      return { folder: 'assessment-answer-keys', fileName: path.basename(raw) };
    }

    // If only filename is provided, assume student-papers if starts with paper_, else throw
    if (/^paper_\d+_\d+\.(?:jpe?g|png|webp)$/i.test(raw)) {
      return { folder: 'student-papers', fileName: raw };
    }

    throw new BadRequestError(`Cannot resolve storage location for key: "${keyOrUrl}".`);
  }

  async upload({ folder, fileName, buffer, mimeType }) {
    if (!Buffer.isBuffer(buffer)) {
      throw new BadRequestError('File buffer is required for upload.');
    }
    const targetPath = this.resolvePath(folder, fileName);
    await writeFile(targetPath, buffer);
    const key = `${folder}/${fileName}`;
    return {
      key,
      fileName,
      folder,
      size: buffer.length,
      mimeType,
      path: targetPath,
    };
  }

  async read(folderOrKey, maybeFileName) {
    let folder, fileName;
    if (maybeFileName) {
      folder = folderOrKey;
      fileName = maybeFileName;
    } else {
      const parsed = this.parseKey(folderOrKey);
      folder = parsed.folder;
      fileName = parsed.fileName;
    }
    const targetPath = this.resolvePath(folder, fileName);
    try {
      return await readFile(targetPath);
    } catch (error) {
      if (error.code === 'ENOENT') {
        throw new NotFoundError(`Storage file not found: ${folder}/${fileName}`);
      }
      throw error;
    }
  }

  async delete(folderOrKey, maybeFileName) {
    let folder, fileName;
    if (maybeFileName) {
      folder = folderOrKey;
      fileName = maybeFileName;
    } else {
      try {
        const parsed = this.parseKey(folderOrKey);
        folder = parsed.folder;
        fileName = parsed.fileName;
      } catch {
        return; // Safe deletion on unknown key
      }
    }
    try {
      const targetPath = this.resolvePath(folder, fileName);
      await unlink(targetPath);
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    }
  }

  async exists(folderOrKey, maybeFileName) {
    let folder, fileName;
    if (maybeFileName) {
      folder = folderOrKey;
      fileName = maybeFileName;
    } else {
      try {
        const parsed = this.parseKey(folderOrKey);
        folder = parsed.folder;
        fileName = parsed.fileName;
      } catch {
        return false;
      }
    }
    try {
      const targetPath = this.resolvePath(folder, fileName);
      await stat(targetPath);
      return true;
    } catch (error) {
      if (error.code === 'ENOENT') return false;
      throw error;
    }
  }

  async getSignedUrl(folderOrKey, maybeFileName) {
    let folder, fileName;
    if (maybeFileName) {
      folder = folderOrKey;
      fileName = maybeFileName;
    } else {
      const parsed = this.parseKey(folderOrKey);
      folder = parsed.folder;
      fileName = parsed.fileName;
    }

    if (folder === 'student-papers') {
      return `/uploads/papers/${fileName}`;
    }
    return `/storage/${folder}/${fileName}`;
  }

  async createSignedUploadUrl({ folder, fileName, mimeType }) {
    const key = `${folder}/${fileName}`;
    return {
      directUpload: false,
      uploadUrl: null,
      token: null,
      key,
      fileName,
    };
  }
}

export default LocalStorageProvider;
