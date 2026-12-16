import env from '../../config/environment.js';
import LocalStorageProvider from './LocalStorageProvider.js';
import SupabaseStorageProvider from './SupabaseStorageProvider.js';

export class StorageService {
  constructor(options = {}) {
    const providerType = (options.provider || env.FILE_STORAGE_PROVIDER || 'local').toLowerCase();

    if (options.instance) {
      this.provider = options.instance;
    } else if (providerType === 'supabase') {
      this.provider = new SupabaseStorageProvider(options);
    } else {
      this.provider = new LocalStorageProvider(options);
    }
  }

  get providerName() {
    return this.provider.name;
  }

  get isCloud() {
    return this.provider.name === 'supabase';
  }

  async upload({ folder, fileName, buffer, mimeType }) {
    return this.provider.upload({ folder, fileName, buffer, mimeType });
  }

  async read(folderOrKey, maybeFileName) {
    return this.provider.read(folderOrKey, maybeFileName);
  }

  async delete(folderOrKey, maybeFileName) {
    return this.provider.delete(folderOrKey, maybeFileName);
  }

  async exists(folderOrKey, maybeFileName) {
    return this.provider.exists(folderOrKey, maybeFileName);
  }

  async getSignedUrl(folderOrKey, maybeFileName, expiresIn = 3600) {
    return this.provider.getSignedUrl(folderOrKey, maybeFileName, expiresIn);
  }

  async createSignedUploadUrl({ folder, fileName, mimeType, expiresIn = 900 }) {
    return this.provider.createSignedUploadUrl({ folder, fileName, mimeType, expiresIn });
  }

  parseKey(keyOrUrl) {
    return this.provider.parseKey(keyOrUrl);
  }

  // --- Student Papers ---
  async uploadStudentPaper({ fileName, buffer, mimeType }) {
    return this.upload({ folder: 'student-papers', fileName, buffer, mimeType });
  }

  async readStudentPaper(fileNameOrKey) {
    return this.read(fileNameOrKey.includes('/') ? fileNameOrKey : `student-papers/${fileNameOrKey}`);
  }

  async deleteStudentPaper(fileNameOrKey) {
    return this.delete(fileNameOrKey.includes('/') ? fileNameOrKey : `student-papers/${fileNameOrKey}`);
  }

  // --- Assessment Exam Papers ---
  async uploadExamPaper({ fileName, buffer, mimeType }) {
    return this.upload({ folder: 'assessment-exams', fileName, buffer, mimeType });
  }

  async readExamPaper(fileNameOrKey) {
    return this.read(fileNameOrKey.includes('/') ? fileNameOrKey : `assessment-exams/${fileNameOrKey}`);
  }

  async deleteExamPaper(fileNameOrKey) {
    return this.delete(fileNameOrKey.includes('/') ? fileNameOrKey : `assessment-exams/${fileNameOrKey}`);
  }

  // // --- Assessment Answer Keys ---
  // async uploadAnswerKey({ fileName, buffer, mimeType }) {
  //   return this.upload({ folder: 'assessment-answer-keys', fileName, buffer, mimeType });
  // }

  // async readAnswerKey(fileNameOrKey) {
  //   return this.read(fileNameOrKey.includes('/') ? fileNameOrKey : `assessment-answer-keys/${fileNameOrKey}`);
  // }

  // async deleteAnswerKey(fileNameOrKey) {
  //   return this.delete(fileNameOrKey.includes('/') ? fileNameOrKey : `assessment-answer-keys/${fileNameOrKey}`);
  // }

    // --- Assessment Answer Keys ---
  async uploadAnswerKey({ fileName, buffer, mimeType }) {
    return this.upload({
      folder: 'assessment-answer-keys',
      fileName,
      buffer,
      mimeType,
    });
  }

  async readAnswerKey(fileNameOrKey) {
    return this.read(
      fileNameOrKey.includes('/')
        ? fileNameOrKey
        : `assessment-answer-keys/${fileNameOrKey}`
    );
  }

  async deleteAnswerKey(fileNameOrKey) {
    return this.delete(
      fileNameOrKey.includes('/')
        ? fileNameOrKey
        : `assessment-answer-keys/${fileNameOrKey}`
    );
  }
}

export const storageService = new StorageService();
export default storageService;
