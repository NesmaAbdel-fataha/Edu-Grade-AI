import mongoose from 'mongoose';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { EXAM_PAPERS_DIR } from '../interfaces/http/middlewares/assessmentExamPaperUpload.js';
import AssessmentExamPaperRepository from '../infrastructure/database/repositories/AssessmentExamPaperRepository.js';
import AssessmentRepository from '../infrastructure/database/repositories/AssessmentRepository.js';
import AssessmentQuestionRepository from '../infrastructure/database/repositories/AssessmentQuestionRepository.js';
import ClassRepository from '../infrastructure/database/repositories/ClassRepository.js';
import assessmentQuestionService from './AssessmentQuestionService.js';
import OCRProviderFactory from './ocr/OCRProviderFactory.js';
import storageService from './storage/StorageService.js';
import { AppError, BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../core/errors/AppError.js';
import { validateExamPaperFileMetadata, validateExamPaperFileSignature } from '../utils/examPaperFile.js';

const EDITABLE_ASSESSMENT_STATUSES = ['Draft', 'ReadyForCorrection'];
const STORED_FILENAME_PATTERN = /^[0-9a-f-]+\.(?:pdf|jpe?g|png|webp)$/i;

export function extractExamQuestions(extractedText) {
  const lines = String(extractedText || '').replace(/\r\n?/g, '\n').split('\n');
  const questionNumber = String.raw`[\p{Nd}]+(?:[.\u066B][\p{Nd}]+)*(?:\([a-z\p{Nd}]+\))?`;
  const prefixedMarker = new RegExp(
    String.raw`^\s*(?:question|q)\s*(${questionNumber})(?![.\u066B]\p{Nd})(?:\s*[.):]\s*|\s+|$)(.*)$`,
    'iu'
  );
  const numberedMarker = new RegExp(
    String.raw`^\s*(${questionNumber})(?![.\u066B]\p{Nd})\s*[.):]\s*(.*)$`,
    'u'
  );
  const questions = [];
  let current = null;

  const saveCurrent = () => {
    if (current?.questionText.trim()) {
      current.questionText = current.questionText.trim();
      current.questionOrder = questions.length;
      questions.push(current);
    }
  };

  for (const line of lines) {
    const match = line.match(prefixedMarker) || line.match(numberedMarker);
    if (match) {
      saveCurrent();
      current = {
        questionNumber: match[1].trim(),
        questionText: match[2].trim(),
        maximumMarks: null,
        expectedAnswer: '',
        learningOutcome: null,
        rubric: '',
        markingCriteria: [],
      };
    } else if (current && line.trim()) {
      current.questionText = `${current.questionText}${current.questionText ? '\n' : ''}${line.trim()}`;
    }
  }

  saveCurrent();
  return questions;
}

export class AssessmentExamPaperService {
  constructor({
    examPapers = new AssessmentExamPaperRepository(),
    assessments = new AssessmentRepository(),
    questions = new AssessmentQuestionRepository(),
    classes = new ClassRepository(),
    questionService = assessmentQuestionService,
    provider = OCRProviderFactory.getProvider(),
    storage = storageService,
    storageDirectory = EXAM_PAPERS_DIR,
  } = {}) {
    this.examPapers = examPapers;
    this.assessments = assessments;
    this.questions = questions;
    this.classes = classes;
    this.questionService = questionService;
    this.provider = provider;
    this.storage = storage;
    this.storageDirectory = storageDirectory;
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
      throw new ForbiddenError('You do not have permission to manage this assessment exam paper.');
    }
    return assessment;
  }

  assertEditableAssessment(assessment) {
    if (!EDITABLE_ASSESSMENT_STATUSES.includes(assessment.status)) {
      throw new BadRequestError('Exam paper upload and question review are only available while the assessment is Draft or ReadyForCorrection.');
    }
  }

  async upload(assessmentId, user, file) {
    const assessment = await this.assessmentContext(assessmentId, user);
    this.assertEditableAssessment(assessment);
    if (!file?.filename || !STORED_FILENAME_PATTERN.test(file.filename)) {
      throw new BadRequestError('Uploaded exam paper file is invalid.');
    }
    validateExamPaperFileMetadata(file);
    await validateExamPaperFileSignature(file.buffer || file.path, file.mimetype);
    const originalName = path.basename(file.originalname).replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 255);
    if (!originalName) throw new BadRequestError('Original exam paper filename is invalid.');

    // The upload middleware already put the bytes in storage (a serverless
    // deployment has no writable disk), so only upload here when it did not,
    // which is the legacy local-disk path.
    if (!file.storageKey) {
      if (file.buffer) {
        await this.storage.uploadExamPaper({
          fileName: file.filename,
          buffer: file.buffer,
          mimeType: file.mimetype,
        });
      } else if (file.path && this.storage.isCloud) {
        const bytes = await readFile(file.path);
        await this.storage.uploadExamPaper({
          fileName: file.filename,
          buffer: bytes,
          mimeType: file.mimetype,
        });
      }
    }

    return this.examPapers.create({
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
    this.assertEditableAssessment(assessment);
    validateExamPaperFileMetadata({ originalname, mimetype, size });
    if (!this.storage.isCloud) {
      return { directUpload: false };
    }
    const ext = path.extname(originalname).toLowerCase();
    const fileName = `${randomUUID()}${ext}`;
    const signed = await this.storage.createSignedUploadUrl({
      folder: 'assessment-exams',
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
    this.assertEditableAssessment(assessment);
    if (!fileName || !STORED_FILENAME_PATTERN.test(fileName)) {
      throw new BadRequestError('Uploaded exam paper file is invalid.');
    }
    validateExamPaperFileMetadata({ originalname: originalName, mimetype: mimeType, size: fileSize });

    const buffer = await this.storage.readExamPaper(fileName);
    if (!buffer || buffer.length === 0) {
      throw new BadRequestError('Exam paper file cannot be empty.');
    }
    validateExamPaperFileMetadata({ originalname: originalName, mimetype: mimeType, size: buffer.length });
    await validateExamPaperFileSignature(buffer, mimeType);

    const cleanOriginalName = path.basename(originalName || '').replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 255);
    if (!cleanOriginalName) {
      throw new BadRequestError('Original exam paper filename is invalid.');
    }

    const fileExt = path.extname(fileName).toLowerCase();
    const origExt = path.extname(cleanOriginalName).toLowerCase();
    const normFileExt = fileExt === '.jpeg' ? '.jpg' : fileExt;
    const normOrigExt = origExt === '.jpeg' ? '.jpg' : origExt;
    if (normFileExt !== normOrigExt) {
      throw new BadRequestError('Stored filename extension does not match original file extension.');
    }

    return this.examPapers.create({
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
    return this.examPapers.findLatestByAssessmentId(assessmentId);
  }

  async getPaper(assessmentId, examPaperId, user) {
    await this.assessmentContext(assessmentId, user);
    this.assertId(examPaperId, 'Exam paper ID');
    const examPaper = await this.examPapers.findByAssessmentAndId(assessmentId, examPaperId);
    if (!examPaper) throw new NotFoundError('Assessment exam paper not found.');
    if (!STORED_FILENAME_PATTERN.test(examPaper.fileName)) {
      throw new BadRequestError('Stored exam paper filename is invalid.');
    }
    return examPaper;
  }

  async deletePaper(assessmentId, examPaperId, user) {
    const assessment = await this.assessmentContext(assessmentId, user);
    this.assertEditableAssessment(assessment);
    const examPaper = await this.getPaper(assessmentId, examPaperId, user);
    if (examPaper.status === 'Processing') {
      throw new BadRequestError('Wait for the running OCR to finish before deleting this exam paper.');
    }
    if (examPaper.status === 'Confirmed' || examPaper.confirmedQuestionIds?.length) {
      throw new BadRequestError('The questions from this exam paper are already saved in the question studio, so the upload cannot be deleted on its own. Delete the assessment to remove it with its questions.');
    }
    await this.removeStoredFile(examPaper.fileName);
    await this.examPapers.delete(examPaper._id);
    return { examPaper, deleted: true };
  }

  async removeStoredFile(fileName) {
    if (!STORED_FILENAME_PATTERN.test(fileName)) {
      throw new BadRequestError('Stored exam paper filename is invalid.');
    }
    await this.storage.deleteExamPaper(fileName);
  }

  async processOCR(assessmentId, examPaperId, user) {
    const assessment = await this.assessmentContext(assessmentId, user);
    this.assertEditableAssessment(assessment);
    const examPaper = await this.getPaper(assessmentId, examPaperId, user);
    if (examPaper.status === 'Confirmed') {
      throw new BadRequestError('Confirmed exam-paper questions cannot be reprocessed.');
    }
    if (!['Uploaded', 'Failed'].includes(examPaper.status)) {
      throw new BadRequestError(`OCR cannot start while the exam paper is ${examPaper.status}.`);
    }
    if (!STORED_FILENAME_PATTERN.test(examPaper.fileName)) {
      throw new BadRequestError('Stored exam paper filename is invalid.');
    }

    await this.examPapers.update(examPaper._id, { status: 'Processing', error: undefined });
    let extractedText;
    try {
      const filePath = path.join(this.storageDirectory, examPaper.fileName);
      const result = await this.provider.extractDocument({
        filePath,
        storageKey: `assessment-exams/${examPaper.fileName}`,
        mimeType: examPaper.mimeType,
        purpose: 'exam-paper',
      });
      extractedText = result.extractedText;
      const questions = extractExamQuestions(result.extractedText);
      if (!questions.length) {
        throw new BadRequestError('OCR found no readable numbered questions. Check the document and retry with a clearer scan.');
      }
      return await this.examPapers.update(examPaper._id, {
        status: 'ReadyForReview',
        extractedText: result.extractedText,
        pages: result.pages || [],
        questions,
        error: undefined,
      });
    } catch (error) {
      await this.examPapers.update(examPaper._id, {
        status: 'Failed',
        // Keep whatever the provider read even when nothing parsed, so the upload can be
        // inspected without another provider call.
        ...(extractedText ? { extractedText } : {}),
        error: error.message || 'OCR failed. Please retry.',
      });
      if (error instanceof AppError) throw error;
      throw new AppError(error.message || 'Exam paper OCR failed. Please retry.', error.status || 502, 'OCR_FAILURE');
    }
  }

  async updateDraftQuestions(assessmentId, examPaperId, user, questions) {
    const assessment = await this.assessmentContext(assessmentId, user);
    this.assertEditableAssessment(assessment);
    const examPaper = await this.getPaper(assessmentId, examPaperId, user);
    if (examPaper.status !== 'ReadyForReview') {
      throw new BadRequestError('Questions can only be edited after OCR completes and before confirmation.');
    }
    const alreadyCreatedQuestions = await this.questions.find({ sourceExamPaper: examPaper._id }, { limit: 10000 });
    if (examPaper.confirmedQuestionIds?.length || alreadyCreatedQuestions.length) {
      throw new ConflictError('Some questions have already been saved. Retry confirmation instead of editing this draft.');
    }
    if (!Array.isArray(questions) || questions.length === 0) {
      throw new BadRequestError('At least one question is required.');
    }

    const existingIds = new Set(examPaper.questions.map((question) => question._id.toString()));
    const numbers = new Set();
    const orders = new Set();
    const normalizedQuestions = questions.map((question) => {
      if (question._id && !existingIds.has(question._id)) throw new BadRequestError('Question draft ID does not belong to this exam paper.');
      const questionNumber = String(question.questionNumber || '').trim();
      const questionText = String(question.questionText || '').trim();
      const order = Number(question.questionOrder);
      const normalizedNumber = questionNumber.toLowerCase();
      if (!questionNumber || !questionText) throw new BadRequestError('Every question needs a number and question text.');
      if (!Number.isInteger(order) || order < 0) throw new BadRequestError('Question order must be a non-negative whole number.');
      if (numbers.has(normalizedNumber)) throw new BadRequestError('Question numbers must be unique.');
      if (orders.has(order)) throw new BadRequestError('Question order values must be unique.');
      numbers.add(normalizedNumber);
      orders.add(order);

      const maximumMarks = question.maximumMarks === '' || question.maximumMarks === null || question.maximumMarks === undefined
        ? null
        : Number(question.maximumMarks);
      if (maximumMarks !== null && (!Number.isFinite(maximumMarks) || maximumMarks <= 0)) {
        throw new BadRequestError('Question marks must be positive when provided.');
      }
      return {
        ...(question._id && { _id: question._id }),
        questionNumber,
        questionOrder: order,
        questionText,
        maximumMarks,
        expectedAnswer: String(question.expectedAnswer || '').trim(),
        learningOutcome: question.learningOutcome || null,
        rubric: String(question.rubric || '').trim(),
        markingCriteria: Array.isArray(question.markingCriteria) ? question.markingCriteria : [],
      };
    });

    return this.examPapers.update(examPaper._id, { questions: normalizedQuestions });
  }

  async confirmQuestions(assessmentId, examPaperId, user) {
    const assessment = await this.assessmentContext(assessmentId, user);
    const examPaper = await this.examPapers.findByAssessmentAndId(assessmentId, examPaperId);
    if (!examPaper) throw new NotFoundError('Assessment exam paper not found.');
    if (examPaper.status === 'Confirmed') {
      const saved = await Promise.all((examPaper.confirmedQuestionIds || []).map((id) => this.questions.findById(id)));
      return { examPaper, questions: saved.filter(Boolean), alreadyConfirmed: true };
    }
    this.assertEditableAssessment(assessment);
    if (examPaper.status !== 'ReadyForReview') {
      throw new BadRequestError('OCR questions must be reviewed before confirmation.');
    }
    if (!examPaper.questions.length) throw new BadRequestError('There are no extracted questions to confirm.');

    const sortedDrafts = [...examPaper.questions].sort((left, right) => left.questionOrder - right.questionOrder);
    const missingDetails = sortedDrafts.some((question) =>
      !(question.maximumMarks > 0) ||
      !question.expectedAnswer?.trim() ||
      !question.learningOutcome
    );
    if (missingDetails) {
      throw new BadRequestError('Before confirmation, provide positive marks, an expected answer, and a learning outcome for every question.');
    }
    const existingQuestions = await this.questions.findByAssessmentId(assessment._id, { limit: 10000 });
    const existingMarks = existingQuestions
      .filter((question) => question.sourceExamPaper?.toString() !== examPaper._id.toString())
      .reduce((sum, question) => sum + question.maximumMarks, 0);
    const draftMarks = sortedDrafts.reduce((sum, question) => sum + question.maximumMarks, 0);
    if (existingMarks + draftMarks !== assessment.totalMarks) {
      throw new BadRequestError('Confirmed question maximum marks must equal the assessment total marks.');
    }

    for (const draft of sortedDrafts) {
      await this.questionService.context(user, assessment._id, draft.learningOutcome);
    }

    const createdQuestions = [];
    for (const draft of sortedDrafts) {
      let question = await this.questions.findOne({ sourceExamPaper: examPaper._id, questionNumber: draft.questionNumber });
      if (!question) {
        try {
          question = await this.questionService.create(user, {
            assessment: assessment._id.toString(),
            sourceExamPaper: examPaper._id,
            questionNumber: draft.questionNumber,
            questionOrder: draft.questionOrder,
            questionText: draft.questionText,
            maximumMarks: draft.maximumMarks,
            expectedAnswer: draft.expectedAnswer,
            learningOutcome: draft.learningOutcome.toString(),
            ...(draft.rubric && { rubric: draft.rubric }),
            ...(draft.markingCriteria?.length && { markingCriteria: draft.markingCriteria }),
          });
        } catch (error) {
          question = await this.questions.findOne({ sourceExamPaper: examPaper._id, questionNumber: draft.questionNumber });
          if (!question) throw error;
        }
      }
      createdQuestions.push(question);
      await this.examPapers.update(examPaper._id, {
        $addToSet: { confirmedQuestionIds: question._id },
      });
    }

    const confirmed = await this.examPapers.update(examPaper._id, {
      status: 'Confirmed',
      confirmedQuestionIds: createdQuestions.map((question) => question._id),
      error: undefined,
    });
    return { examPaper: confirmed, questions: createdQuestions, alreadyConfirmed: false };
  }
}

export default new AssessmentExamPaperService();
