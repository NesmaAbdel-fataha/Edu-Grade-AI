import mongoose from 'mongoose';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { ANSWER_KEYS_DIR } from '../interfaces/http/middlewares/assessmentAnswerKeyUpload.js';
import AssessmentAnswerKeyRepository from '../infrastructure/database/repositories/AssessmentAnswerKeyRepository.js';
import AssessmentRepository from '../infrastructure/database/repositories/AssessmentRepository.js';
import AssessmentQuestionRepository from '../infrastructure/database/repositories/AssessmentQuestionRepository.js';
import ClassRepository from '../infrastructure/database/repositories/ClassRepository.js';
import OCRProviderFactory from './ocr/OCRProviderFactory.js';
import storageService from './storage/StorageService.js';
import { AppError, BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../core/errors/AppError.js';
import { normalizeQuestionNumber } from '../utils/questionNumber.js';
import { isNonQuestionLine, readQuestionMarker, splitMarksAnnotation, stripBidiMarks } from '../utils/questionMarker.js';
import { validateExamPaperFileMetadata, validateExamPaperFileSignature } from '../utils/examPaperFile.js';

const ALLOWED_ASSESSMENT_STATUSES = ['Draft', 'ReadyForCorrection', 'Correcting'];
const STORED_FILENAME_PATTERN = /^[0-9a-f-]+\.(?:pdf|jpe?g|png|webp)$/i;
const UNREADABLE_MARKER = /\[unreadable\]/i;

export function extractAnswerKeyDrafts(extractedText) {
  const answers = [];
  let current = null;
  const saveCurrent = () => {
    if (current?.answerText.trim()) {
      answers.push({ questionNumber: current.questionNumber, answerText: current.answerText.trim() });
    }
  };

  for (const line of stripBidiMarks(extractedText).replace(/\r\n?/g, '\n').split('\n')) {
    const marker = readQuestionMarker(line);
    if (marker) {
      saveCurrent();
      current = {
        questionNumber: marker.questionNumber,
        answerText: splitMarksAnnotation(marker.text).text,
      };
    } else if (current && line.trim()) {
      if (isNonQuestionLine(line)) continue;
      current.answerText = `${current.answerText}${current.answerText ? '\n' : ''}${line.trim()}`;
    }
  }
  saveCurrent();
  return answers;
}

export class AssessmentAnswerKeyService {
  constructor({
    answerKeys = new AssessmentAnswerKeyRepository(),
    assessments = new AssessmentRepository(),
    questions = new AssessmentQuestionRepository(),
    classes = new ClassRepository(),
    provider = OCRProviderFactory.getProvider(),
    storage = storageService,
    storageDirectory = ANSWER_KEYS_DIR,
    connection = mongoose.connection,
  } = {}) {
    this.answerKeys = answerKeys;
    this.assessments = assessments;
    this.questions = questions;
    this.classes = classes;
    this.provider = provider;
    this.storage = storage;
    this.storageDirectory = storageDirectory;
    this.connection = connection;
  }

  assertId(id, label) {
    if (!mongoose.isValidObjectId(id)) throw new BadRequestError(`${label} is invalid.`);
  }

  async assessmentContext(assessmentId, user) {
    this.assertId(assessmentId, 'Assessment ID');
    const assessment = await this.assessments.findById(assessmentId);
    if (!assessment) throw new NotFoundError('Assessment not found.');
    const classObj = await this.classes.findById(assessment.class);
    if (!classObj) throw new NotFoundError('Assessment class not found.');
    if (user.role !== 'admin' && classObj.teacher.toString() !== user.id) {
      throw new ForbiddenError('You do not have permission to manage this official answer key.');
    }
    return assessment;
  }

  assertAssessmentAllowsAnswerKey(assessment) {
    if (!ALLOWED_ASSESSMENT_STATUSES.includes(assessment.status)) {
      throw new BadRequestError('Answer-key upload and approval are only available before the assessment is reviewed, published, or closed.');
    }
  }

  async upload(assessmentId, user, file) {
    const assessment = await this.assessmentContext(assessmentId, user);
    this.assertAssessmentAllowsAnswerKey(assessment);
    if (!file?.filename || !STORED_FILENAME_PATTERN.test(file.filename)) {
      throw new BadRequestError('Uploaded answer-key file is invalid.');
    }
    validateExamPaperFileMetadata(file);
    await validateExamPaperFileSignature(file.buffer || file.path, file.mimetype);
    const originalName = path.basename(file.originalname).replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 255);
    if (!originalName) throw new BadRequestError('Original answer-key filename is invalid.');

    // The upload middleware already put the bytes in storage (a serverless
    // deployment has no writable disk), so only upload here when it did not,
    // which is the legacy local-disk path.
    if (!file.storageKey) {
      if (file.buffer) {
        await this.storage.uploadAnswerKey({
          fileName: file.filename,
          buffer: file.buffer,
          mimeType: file.mimetype,
        });
      } else if (file.path && this.storage.isCloud) {
        const bytes = await readFile(file.path);
        await this.storage.uploadAnswerKey({
          fileName: file.filename,
          buffer: bytes,
          mimeType: file.mimetype,
        });
      }
    }

    return this.answerKeys.create({
      assessment: assessment._id,
      uploadedBy: user.id,
      originalName,
      fileName: file.filename,
      mimeType: file.mimetype,
      fileSize: file.size,
      status: 'Uploaded',
    });
  }

  async getDirectUploadUrl(assessmentId, user, { originalname, mimetype, size } = {}) {
    const assessment = await this.assessmentContext(assessmentId, user);
    this.assertAssessmentAllowsAnswerKey(assessment);
    validateExamPaperFileMetadata({ originalname, mimetype, size });
    if (!this.storage.isCloud) {
      return { directUpload: false };
    }
    const ext = path.extname(originalname).toLowerCase();
    const fileName = `${randomUUID()}${ext}`;
    const signed = await this.storage.createSignedUploadUrl({
      folder: 'assessment-answer-keys',
      fileName,
      mimeType: mimetype,
      expiresIn: 900,
    });
    return {
      directUpload: true,
      uploadUrl: signed.uploadUrl,
      token: signed.token,
      fileName,
      originalName: originalname,
      mimeType: mimetype,
      fileSize: size,
    };
  }

  async confirmDirectUpload(assessmentId, user, { fileName, originalName, mimeType, fileSize } = {}) {
    const assessment = await this.assessmentContext(assessmentId, user);
    this.assertAssessmentAllowsAnswerKey(assessment);
    if (!fileName || !STORED_FILENAME_PATTERN.test(fileName)) {
      throw new BadRequestError('Uploaded answer-key file is invalid.');
    }
    validateExamPaperFileMetadata({ originalname: originalName, mimetype: mimeType, size: fileSize });

    const buffer = await this.storage.readAnswerKey(fileName);
    if (!buffer || buffer.length === 0) {
      throw new BadRequestError('Answer key file cannot be empty.');
    }
    validateExamPaperFileMetadata({ originalname: originalName, mimetype: mimeType, size: buffer.length });
    await validateExamPaperFileSignature(buffer, mimeType);

    const cleanOriginalName = path.basename(originalName || '').replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 255);
    if (!cleanOriginalName) {
      throw new BadRequestError('Original answer key filename is invalid.');
    }

    const fileExt = path.extname(fileName).toLowerCase();
    const origExt = path.extname(cleanOriginalName).toLowerCase();
    const normFileExt = fileExt === '.jpeg' ? '.jpg' : fileExt;
    const normOrigExt = origExt === '.jpeg' ? '.jpg' : origExt;
    if (normFileExt !== normOrigExt) {
      throw new BadRequestError('Stored filename extension does not match original file extension.');
    }

    return this.answerKeys.create({
      assessment: assessment._id,
      uploadedBy: user.id,
      originalName: cleanOriginalName,
      fileName,
      mimeType,
      fileSize: buffer.length,
      status: 'Uploaded',
    });
  }

  async getLatest(assessmentId, user) {
    await this.assessmentContext(assessmentId, user);
    return this.answerKeys.findLatestByAssessmentId(assessmentId);
  }

  async getKey(assessmentId, answerKeyId, user) {
    await this.assessmentContext(assessmentId, user);
    this.assertId(answerKeyId, 'Answer key ID');
    const answerKey = await this.answerKeys.findByAssessmentAndId(assessmentId, answerKeyId);
    if (!answerKey) throw new NotFoundError('Official answer key not found.');
    if (!STORED_FILENAME_PATTERN.test(answerKey.fileName)) {
      throw new BadRequestError('Stored answer-key filename is invalid.');
    }
    return answerKey;
  }

  async deleteKey(assessmentId, answerKeyId, user) {
    const assessment = await this.assessmentContext(assessmentId, user);
    this.assertAssessmentAllowsAnswerKey(assessment);
    const answerKey = await this.getKey(assessmentId, answerKeyId, user);
    if (answerKey.status === 'Processing') {
      throw new BadRequestError('Wait for the running OCR to finish before deleting this answer key.');
    }
    if (answerKey.status === 'Approved') {
      throw new BadRequestError('This answer key is approved and its answers are the expected answers on the questions, so the upload cannot be deleted on its own. Delete the assessment to remove it.');
    }
    await this.removeStoredFile(answerKey.fileName);
    await this.answerKeys.delete(answerKey._id);
    return { answerKey, deleted: true };
  }

  async removeStoredFile(fileName) {
    if (!STORED_FILENAME_PATTERN.test(fileName)) {
      throw new BadRequestError('Stored answer-key filename is invalid.');
    }
    await this.storage.deleteAnswerKey(fileName);
  }

  async processOCR(assessmentId, answerKeyId, user) {
    const assessment = await this.assessmentContext(assessmentId, user);
    this.assertAssessmentAllowsAnswerKey(assessment);
    const answerKey = await this.getKey(assessmentId, answerKeyId, user);
    if (answerKey.status === 'Approved') throw new BadRequestError('Approved answer keys cannot be reprocessed.');
    if (!['Uploaded', 'Failed'].includes(answerKey.status)) {
      throw new BadRequestError(`OCR cannot start while the answer key is ${answerKey.status}.`);
    }
    await this.answerKeys.update(answerKey._id, { status: 'Processing', error: null });
    let extractedText;
    try {
      const result = await this.provider.extractDocument({
        filePath: path.join(this.storageDirectory, answerKey.fileName),
        storageKey: `assessment-answer-keys/${answerKey.fileName}`,
        mimeType: answerKey.mimeType,
        purpose: 'answer-key',
      });
      extractedText = result.extractedText;
      const extracted = extractAnswerKeyDrafts(result.extractedText);
      if (!extracted.length) {
        throw new BadRequestError('OCR found no numbered answers. Check the document and retry with a clearer scan.');
      }
      const questions = await this.questions.findByAssessmentId(assessment._id, { limit: 10000 });
      if (!questions.length) throw new BadRequestError('Author assessment questions before processing an official answer key.');
      return this.answerKeys.update(answerKey._id, {
        status: 'ReadyForReview',
        extractedText: result.extractedText,
        answers: this.reconcileAnswers(extracted, questions),
        error: null,
      });
    } catch (error) {
      await this.answerKeys.update(answerKey._id, {
        status: 'Failed',
        // Keep whatever the provider read even when nothing parsed, so the upload can be
        // inspected without another provider call.
        ...(extractedText ? { extractedText } : {}),
        error: error.message || 'Answer-key OCR failed. Please retry.',
      });
      if (error instanceof AppError) throw error;
      throw new AppError(error.message || 'Answer-key OCR failed. Please retry.', error.status || 502, 'OCR_FAILURE');
    }
  }

  reconcileAnswers(drafts, questions) {
    const populatedDrafts = drafts.filter((draft) => String(draft.answerText || '').trim());
    const questionsByNumber = new Map();
    for (const question of questions) {
      const number = normalizeQuestionNumber(question.questionNumber);
      if (!number) continue;
      const matched = questionsByNumber.get(number) || [];
      matched.push(question);
      questionsByNumber.set(number, matched);
    }

    const draftsByNumber = new Map();
    for (const draft of populatedDrafts) {
      const number = normalizeQuestionNumber(draft.questionNumber);
      if (number) draftsByNumber.set(number, (draftsByNumber.get(number) || 0) + 1);
    }

    const reconciled = populatedDrafts.map((draft) => {
      const number = normalizeQuestionNumber(draft.questionNumber);
      const matches = number ? questionsByNumber.get(number) || [] : [];
      if (number && draftsByNumber.get(number) > 1) {
        return { ...draft, assessmentQuestion: null, matchStatus: 'Ambiguous', issue: 'More than one OCR answer has this question number.' };
      }
      if (!matches.length) {
        return { ...draft, assessmentQuestion: null, matchStatus: 'Unmatched', issue: 'No authored assessment question has this number.' };
      }
      if (matches.length > 1) {
        return { ...draft, assessmentQuestion: null, matchStatus: 'Ambiguous', issue: 'More than one authored assessment question has this number.' };
      }
      if (UNREADABLE_MARKER.test(draft.answerText)) {
        return { ...draft, assessmentQuestion: matches[0]._id, matchStatus: 'Unreadable', issue: 'OCR marked part of this answer unreadable; correct it before approval.' };
      }
      return { ...draft, assessmentQuestion: matches[0]._id, matchStatus: 'Matched', issue: undefined };
    });

    const assignedIds = new Set(reconciled
      .filter((item) => item.matchStatus === 'Matched')
      .map((item) => item.assessmentQuestion.toString()));
    for (const question of questions) {
      if (!assignedIds.has(question._id.toString())) {
        reconciled.push({
          questionNumber: question.questionNumber,
          answerText: '',
          assessmentQuestion: question._id,
          matchStatus: 'Missing',
          issue: 'No extracted answer matched this authored question. Enter the official answer or resolve the numbering.',
        });
      }
    }
    return reconciled;
  }

  async updateDraftAnswers(assessmentId, answerKeyId, user, drafts) {
    const assessment = await this.assessmentContext(assessmentId, user);
    this.assertAssessmentAllowsAnswerKey(assessment);
    const answerKey = await this.getKey(assessmentId, answerKeyId, user);
    if (answerKey.status !== 'ReadyForReview') {
      throw new BadRequestError('Answers can only be edited after OCR completes and before approval.');
    }
    if (!Array.isArray(drafts) || drafts.length === 0) {
      throw new BadRequestError('At least one answer draft is required.');
    }
    const normalizedDrafts = drafts.map((draft) => {
      const questionNumber = String(draft.questionNumber || '').trim();
      const answerText = String(draft.answerText || '').trim();
      if (!questionNumber) throw new BadRequestError('Every answer draft needs a question number.');
      return { questionNumber, answerText };
    });
    const questions = await this.questions.findByAssessmentId(assessment._id, { limit: 10000 });
    return this.answerKeys.update(answerKey._id, {
      answers: this.reconcileAnswers(normalizedDrafts, questions),
    });
  }

  async approve(assessmentId, answerKeyId, user) {
    const assessment = await this.assessmentContext(assessmentId, user);
    this.assertAssessmentAllowsAnswerKey(assessment);
    const answerKey = await this.getKey(assessmentId, answerKeyId, user);
    if (answerKey.status === 'Approved') return { answerKey, alreadyApproved: true };
    if (answerKey.status !== 'ReadyForReview') {
      throw new BadRequestError('The answer key must finish OCR and teacher review before approval.');
    }

    const questions = await this.questions.findByAssessmentId(assessment._id, { limit: 10000 });
    const reconciled = this.reconcileAnswers(
      answerKey.answers.map(({ questionNumber, answerText }) => ({ questionNumber, answerText })),
      questions
    );
    const invalid = reconciled.filter((draft) =>
      draft.matchStatus !== 'Matched' || !draft.answerText.trim() || UNREADABLE_MARKER.test(draft.answerText)
    );
    if (invalid.length) {
      throw new BadRequestError(`Resolve all unmatched, ambiguous, missing, or unreadable answers before approval: ${invalid.map((draft) => draft.questionNumber).join(', ')}.`);
    }
    if (reconciled.length !== questions.length) {
      throw new BadRequestError('The answer key must provide exactly one answer for every authored assessment question.');
    }

    const updates = reconciled.map((draft) => {
      const question = questions.find((item) => item._id.toString() === draft.assessmentQuestion.toString());
      if (!question) throw new ConflictError(`Authored question ${draft.questionNumber} changed during answer-key review.`);
      return {
        question,
        answerText: draft.answerText,
        previousAnswer: question.expectedAnswer,
      };
    });
    const approvalData = {
      status: 'Approved',
      approvedBy: user.id,
      approvedAt: new Date(),
      answers: reconciled,
      error: null,
    };
    await this.persistApproval(answerKey, updates, approvalData);
    return { answerKey: await this.answerKeys.findById(answerKey._id), alreadyApproved: false };
  }

  async persistApproval(answerKey, updates, approvalData) {
    if (this.connection?.startSession) {
      const session = await this.connection.startSession();
      try {
        try {
          await session.withTransaction(async () => {
            for (const { question, answerText } of updates) {
              const updatedQuestion = await this.questions.update(question._id, { expectedAnswer: answerText }, {
                new: true, runValidators: true, session,
              });
              if (!updatedQuestion) throw new ConflictError('An authored question changed during answer-key approval.');
            }
            const updatedAnswerKey = await this.answerKeys.update(answerKey._id, approvalData, {
              new: true, runValidators: true, session,
            });
            if (!updatedAnswerKey) throw new ConflictError('The answer-key draft changed during approval.');
          });
          return;
        } catch (error) {
          if (!this.isTransactionUnsupported(error)) throw error;
        }
      } finally {
        await session.endSession();
      }
    }

    await this.persistApprovalWithRollback(answerKey, updates, approvalData);
  }

  isTransactionUnsupported(error) {
    return error?.code === 20 ||
      error?.codeName === 'IllegalOperation' ||
      /transactions are not supported|replica set|transaction numbers are only allowed/i.test(error?.message || '');
  }

  async persistApprovalWithRollback(answerKey, updates, approvalData) {
    const completed = [];
    let keyUpdated = false;
    try {
      for (const item of updates) {
        completed.push(item);
        const updatedQuestion = await this.questions.update(item.question._id, { expectedAnswer: item.answerText });
        if (!updatedQuestion) throw new ConflictError('An authored question changed during answer-key approval.');
      }
      keyUpdated = true;
      const updatedAnswerKey = await this.answerKeys.update(answerKey._id, approvalData);
      if (!updatedAnswerKey) throw new ConflictError('The answer-key draft changed during approval.');
    } catch (error) {
      const rollbackErrors = [];
      if (keyUpdated) {
        try {
          const restoredKey = await this.answerKeys.update(answerKey._id, {
            status: 'ReadyForReview',
            approvedBy: null,
            approvedAt: null,
          });
          if (!restoredKey) throw new Error('Answer-key draft could not be restored.');
        } catch (rollbackError) {
          rollbackErrors.push(rollbackError);
        }
      }
      for (const item of completed.reverse()) {
        try {
          const restoredQuestion = await this.questions.update(
            item.question._id,
            { expectedAnswer: item.previousAnswer }
          );
          if (!restoredQuestion) throw new Error(`Question ${item.question.questionNumber} could not be restored.`);
        } catch (rollbackError) {
          rollbackErrors.push(rollbackError);
        }
      }
      if (rollbackErrors.length) {
        throw new AppError(
          'Answer-key approval failed and automatic rollback was incomplete. Retry approval recovery after checking the assessment questions.',
          500,
          'ANSWER_KEY_ROLLBACK_FAILURE'
        );
      }
      throw error;
    }
  }
}

export default new AssessmentAnswerKeyService();
