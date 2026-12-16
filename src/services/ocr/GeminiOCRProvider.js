import { readFile } from 'node:fs/promises';
import path from 'node:path';
import OCRProvider from './OCRProvider.js';
import env from '../../config/environment.js';
import storageService from '../storage/StorageService.js';
import { fetchWithRetry } from '../../utils/providerRetry.js';

const DEFAULT_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
const TRANSCRIPTION_PROMPT = [
  'Transcribe all visible printed and handwritten text in this student paper image faithfully.',
  'Preserve visible question numbers, wording, spelling, line breaks, and paragraph boundaries where possible.',
  'Do not answer questions, correct grammar, summarize, or infer missing content.',
  'Mark only genuinely unreadable portions as [unreadable].',
  'Return only the transcription. Do not add headings, explanations, or question numbers that are not visible.',
].join(' ');
const EXAM_PAPER_PROMPT = [
  'Transcribe the visible contents of this original exam question paper faithfully.',
  'Preserve question numbering, question order, punctuation, line breaks, subparts, and page content where possible.',
  'Do not answer questions, solve problems, summarize, or infer missing content.',
  'Mark genuinely unreadable portions as [unreadable].',
  'Return only the transcription without headings or explanations.',
].join(' ');
const ANSWER_KEY_PROMPT = [
  'Transcribe this official answer key faithfully.',
  'Preserve every visible question number, answer text, line break, and page order.',
  'Do not solve questions, supply missing answers, assign marks, or infer question numbers.',
  'Mark genuinely unreadable portions as [unreadable]. Return only the transcription.',
].join(' ');

const MIME_TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

export class OCRProviderError extends Error {
  constructor(code, message, status = 500) {
    super(message);
    this.name = 'OCRProviderError';
    this.code = code;
    this.status = status;
  }
}

export class GeminiOCRProvider extends OCRProvider {
  constructor(options = {}) {
    super();
    this.name = options.name || 'gemini';
    this.model = options.model || env.OCR_MODEL;
    this.apiKey = (
      options.apiKey !== undefined ? options.apiKey : env.OCR_API_KEY || env.LLM_API_KEY
    )?.trim();
    this.baseURL = (options.baseURL || env.OCR_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
    this.timeoutMs = options.timeoutMs || env.OCR_TIMEOUT_MS;
    this.retryAttempts = options.retryAttempts ?? 3;
    this.retryBaseDelayMs = options.retryBaseDelayMs ?? 800;
    this.uploadDirectory =
      options.uploadDirectory || path.join(process.cwd(), 'uploads', 'papers');
    this.fetchImpl = options.fetchImpl || fetch;
    this.storage = options.storage || storageService;
  }

  async extract(imageUrls) {
    if (!this.apiKey) {
      throw new OCRProviderError(
        'CONFIGURATION_ERROR',
        'OCR_API_KEY (or the existing LLM_API_KEY) is required when OCR_PROVIDER is "gemini".',
        500
      );
    }
    if (!Array.isArray(imageUrls) || imageUrls.length === 0) {
      throw new OCRProviderError('INVALID_INPUT', 'At least one uploaded image is required for OCR.', 400);
    }

    const pages = [];
    const mimeTypes = [];
    let usageMetadata;

    for (let index = 0; index < imageUrls.length; index += 1) {
      const { bytes, mimeType } = await this.readImage(imageUrls[index]);
      mimeTypes.push(mimeType);
      const result = await this.transcribeImage(bytes, mimeType);
      pages.push({ page: index + 1, text: result.text });
      usageMetadata = result.usageMetadata || usageMetadata;
    }

    const extractedText = pages.map((page) => page.text).join('\n\n').trim();
    if (!extractedText) {
      throw new OCRProviderError('EMPTY_RESPONSE', 'Gemini OCR returned an empty transcription.', 502);
    }

    return {
      pages,
      extractedText,
      metadata: {
        model: this.model,
        pageCount: pages.length,
        mimeTypes,
        ...(usageMetadata && { usageMetadata }),
      },
    };
  }

  async extractDocument({ filePath, storageKey, buffer, mimeType, purpose = 'exam-paper' } = {}) {
    if (!this.apiKey) {
      throw new OCRProviderError(
        'CONFIGURATION_ERROR',
        'OCR_API_KEY (or the existing LLM_API_KEY) is required when OCR_PROVIDER is "gemini".',
        500
      );
    }
    if (!['application/pdf', ...Object.values(MIME_TYPES)].includes(mimeType)) {
      throw new OCRProviderError('UNSUPPORTED_DOCUMENT_TYPE', 'Exam paper must be a PDF, JPEG, PNG, or WEBP file.', 400);
    }

    let bytes;
    if (Buffer.isBuffer(buffer)) {
      bytes = buffer;
    } else if (storageKey) {
      try {
        bytes = await this.storage.read(storageKey);
      } catch (storageErr) {
        throw new OCRProviderError('DOCUMENT_READ_FAILURE', 'The stored exam paper could not be read.', 500);
      }
    } else if (filePath) {
      try {
        bytes = await readFile(filePath);
      } catch (error) {
        try {
          const folder = purpose === 'answer-key' ? 'assessment-answer-keys' : 'assessment-exams';
          bytes = await this.storage.read(folder, path.basename(filePath));
        } catch {
          if (error.code === 'ENOENT' || error.code === 'EACCES') {
            throw new OCRProviderError('DOCUMENT_READ_FAILURE', 'The stored exam paper could not be read.', 500);
          }
          throw error;
        }
      }
    } else {
      throw new OCRProviderError('DOCUMENT_READ_FAILURE', 'The stored exam paper could not be read.', 500);
    }

    if (!bytes.length) throw new OCRProviderError('EMPTY_DOCUMENT', 'The uploaded exam paper is empty.', 400);

    const prompt = purpose === 'answer-key' ? ANSWER_KEY_PROMPT : EXAM_PAPER_PROMPT;
    const instruction = purpose === 'answer-key'
      ? 'Transcribe the attached official answer key.'
      : 'Transcribe the attached exam paper.';
    const result = await this.generateTranscription(bytes, mimeType, prompt, instruction);
    return {
      pages: [{ page: 1, text: result.text }],
      extractedText: result.text,
      metadata: {
        model: this.model,
        mimeType,
        ...(result.usageMetadata && { usageMetadata: result.usageMetadata }),
      },
    };
  }

  async readImage(imageInput) {
    if (!imageInput) {
      throw new OCRProviderError('INVALID_INPUT', 'At least one uploaded image is required for OCR.', 400);
    }

    if (Buffer.isBuffer(imageInput.bytes || imageInput.buffer)) {
      return {
        bytes: imageInput.bytes || imageInput.buffer,
        mimeType: imageInput.mimeType || 'image/png',
      };
    }

    if (typeof imageInput !== 'string') {
      throw new OCRProviderError('INVALID_INPUT', 'Uploaded image identifier is invalid.', 400);
    }

    // Full URL handling (strict local uploads directory or signed/remote URL)
    if (/^https?:\/\//i.test(imageInput)) {
      return this.readLocalImage(imageInput);
    }

    const ext = path.extname(imageInput).toLowerCase();
    const mimeType = MIME_TYPES[ext];
    if (!mimeType) {
      throw new OCRProviderError('UNSUPPORTED_IMAGE_TYPE', 'Uploaded image type is not supported for OCR.', 400);
    }

    // Try reading via storage abstraction
    try {
      const bytes = await this.storage.read(imageInput);
      if (!bytes || bytes.length === 0) {
        throw new OCRProviderError('EMPTY_IMAGE', 'Uploaded student paper image is empty.', 400);
      }
      return { bytes, mimeType };
    } catch (storageErr) {
      if (storageErr instanceof OCRProviderError) throw storageErr;
      const localPath = path.resolve(this.uploadDirectory, path.basename(imageInput));
      try {
        const bytes = await readFile(localPath);
        if (!bytes || bytes.length === 0) {
          throw new OCRProviderError('EMPTY_IMAGE', 'Uploaded student paper image is empty.', 400);
        }
        return { bytes, mimeType };
      } catch (fileErr) {
        throw new OCRProviderError('IMAGE_READ_FAILURE', 'The stored student paper image could not be read.', 500);
      }
    }
  }

  async readLocalImage(imageUrl) {
    let parsedUrl;
    try {
      parsedUrl = new URL(imageUrl);
    } catch {
      throw new OCRProviderError('INVALID_IMAGE_URL', 'Stored student paper image URL is invalid.', 400);
    }

    const imageMatch = parsedUrl.pathname.match(
      /^\/uploads\/papers\/(paper_\d+_\d+\.(?:jpe?g|png|webp))$/i
    );
    if (!['http:', 'https:'].includes(parsedUrl.protocol) || !imageMatch) {
      throw new OCRProviderError(
        'UNSUPPORTED_IMAGE_LOCATION',
        'OCR can only read images saved in the local student-paper uploads directory.',
        400
      );
    }
    const filename = imageMatch[1];

    const imagePath = path.resolve(this.uploadDirectory, filename);
    const relativePath = path.relative(path.resolve(this.uploadDirectory), imagePath);
    if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
      throw new OCRProviderError('INVALID_IMAGE_LOCATION', 'Stored image path is outside the uploads directory.', 400);
    }

    const mimeType = MIME_TYPES[path.extname(filename).toLowerCase()];
    if (!mimeType) {
      throw new OCRProviderError('UNSUPPORTED_IMAGE_TYPE', 'Uploaded image type is not supported for OCR.', 400);
    }

    try {
      const bytes = await readFile(imagePath);
      if (bytes.length === 0) {
        throw new OCRProviderError('EMPTY_IMAGE', 'Uploaded student paper image is empty.', 400);
      }
      return { bytes, mimeType };
    } catch (error) {
      if (error instanceof OCRProviderError) throw error;
      if (error.code === 'ENOENT' || error.code === 'EACCES') {
        throw new OCRProviderError(
          'IMAGE_READ_FAILURE',
          'The locally stored student paper image could not be read.',
          500
        );
      }
      throw error;
    }
  }

  async transcribeImage(bytes, mimeType) {
    return this.generateTranscription(bytes, mimeType, TRANSCRIPTION_PROMPT, 'Transcribe the attached page.');
  }

  async generateTranscription(bytes, mimeType, prompt, instruction) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const endpoint = `${this.baseURL}/models/${encodeURIComponent(this.model)}:generateContent`;
    const payload = {
      systemInstruction: { parts: [{ text: prompt }] },
      contents: [
        {
          role: 'user',
          parts: [
            { text: instruction },
            {
              inline_data: {
                mime_type: mimeType,
                data: bytes.toString('base64'),
              },
            },
          ],
        },
      ],
      generationConfig: { temperature: 0 },
    };

    try {
      const response = await fetchWithRetry(this.fetchImpl, endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.apiKey,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      }, { attempts: this.retryAttempts, baseDelayMs: this.retryBaseDelayMs });

      if (!response.ok) {
        throw await this.createHttpError(response);
      }

      let data;
      try {
        data = await response.json();
      } catch {
        throw new OCRProviderError('MALFORMED_RESPONSE', 'Gemini OCR returned an invalid response.', 502);
      }

      const candidate = data?.candidates?.[0];
      if (!candidate) {
        throw new OCRProviderError('MALFORMED_RESPONSE', 'Gemini OCR returned no transcription candidate.', 502);
      }
      if (candidate.finishReason === 'SAFETY') {
        throw new OCRProviderError('PROVIDER_REJECTED_IMAGE', 'Gemini OCR could not process this image.', 422);
      }

      const text = candidate.content?.parts
        ?.map((part) => part.text)
        .filter(Boolean)
        .join('\n')
        .trim();
      if (!text) {
        throw new OCRProviderError('EMPTY_RESPONSE', 'Gemini OCR returned an empty transcription.', 502);
      }

      return { text, usageMetadata: data.usageMetadata };
    } catch (error) {
      if (error instanceof OCRProviderError) throw error;
      if (error.name === 'AbortError') {
        throw new OCRProviderError(
          'PROVIDER_TIMEOUT',
          `Gemini OCR request timed out after ${this.timeoutMs}ms.`,
          504
        );
      }
      throw new OCRProviderError(
        'PROVIDER_NETWORK_ERROR',
        'Could not connect to the Gemini OCR service.',
        502
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async createHttpError(response) {
    let remoteMessage = '';
    try {
      const body = await response.json();
      remoteMessage = body?.error?.message || '';
    } catch {
      // The status code remains sufficient to report a safe provider error.
    }

    const status = response.status;
    if (
      status === 401 ||
      status === 403 ||
      (status === 400 && /api[\s_-]*key|credential/i.test(remoteMessage))
    ) {
      return new OCRProviderError('AUTHENTICATION_ERROR', `Gemini OCR authentication failed (HTTP ${status}).`, status);
    }
    if (status === 404 || (status === 400 && /model|not found/i.test(remoteMessage))) {
      return new OCRProviderError(
        'MODEL_UNAVAILABLE',
        `Configured Gemini OCR model "${this.model}" is unavailable (HTTP ${status}).`,
        status
      );
    }
    // Retries are already spent by the time an error is built, so say so plainly.
    const attempts = Number(response.retryAttempts) > 1 ? Number(response.retryAttempts) : 1;
    const after = attempts > 1 ? ` after ${attempts} attempts` : '';

    if (status === 429) {
      return new OCRProviderError('RATE_LIMIT_EXCEEDED', `Gemini OCR rate limit exceeded (HTTP 429)${after}.`, status);
    }
    if (status === 400) {
      return new OCRProviderError(
        'INVALID_IMAGE_OR_REQUEST',
        'Gemini OCR rejected the image or request (HTTP 400).',
        status
      );
    }
    if (status >= 500) {
      return new OCRProviderError(
        'PROVIDER_UNAVAILABLE',
        `Gemini OCR service failed (HTTP ${status})${after}.`,
        status
      );
    }
    return new OCRProviderError('PROVIDER_FAILURE', `Gemini OCR request failed (HTTP ${status}).`, status);
  }
}

export default GeminiOCRProvider;
