import mongoose from 'mongoose';
import StructuredQuestionAnswerRepository from '../infrastructure/database/repositories/StructuredQuestionAnswerRepository.js';
import StudentPaperRepository from '../infrastructure/database/repositories/StudentPaperRepository.js';
import OCRExtractionRepository from '../infrastructure/database/repositories/OCRExtractionRepository.js';
import AssessmentRepository from '../infrastructure/database/repositories/AssessmentRepository.js';
import AssessmentQuestionRepository from '../infrastructure/database/repositories/AssessmentQuestionRepository.js';
import StudentRepository from '../infrastructure/database/repositories/StudentRepository.js';
import ClassRepository from '../infrastructure/database/repositories/ClassRepository.js';
import LearningOutcomeRepository from '../infrastructure/database/repositories/LearningOutcomeRepository.js';
import GradeRepository from '../infrastructure/database/repositories/GradeRepository.js';
import { assertNewPublishedPaper } from './publishedPaperWorkflow.js';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../core/errors/AppError.js';
import LLMProviderFactory from './llm/LLMProviderFactory.js';
import { extractStudentAnswers } from './StudentAnswerExtraction.js';
import { parseAuthoredQuestionAnswers } from '../utils/studentAnswerSegmentation.js';

// Kept exported from here because this module owns student-answer segmentation.
export { parseAuthoredQuestionAnswers };

export class StructuredQuestionAnswerService {
  constructor() {
    this.repo = new StructuredQuestionAnswerRepository();
    this.papers = new StudentPaperRepository();
    this.ocr = new OCRExtractionRepository();
    this.assessments = new AssessmentRepository();
    this.assessmentQuestions = new AssessmentQuestionRepository();
    this.students = new StudentRepository();
    this.classes = new ClassRepository();
    this.outcomes = new LearningOutcomeRepository();
    this.grades = new GradeRepository();
    this.llmProvider = null;
  }

  // The model reads the sheet; a provider that cannot be built only costs the
  // fallback, so a configuration problem must not break segmentation outright.
  answerExtractionProvider() {
    if (this.llmProvider !== undefined) return this.llmProvider;
    try {
      this.llmProvider = LLMProviderFactory.getProvider();
    } catch {
      this.llmProvider = null;
    }
    return this.llmProvider;
  }

  assertId(id) {
    if (!mongoose.isValidObjectId(id)) throw new BadRequestError('Invalid MongoDB ObjectId');
  }

  async context(user, data, { requireWritable = false } = {}) {
    for (const key of ['studentPaper', 'assessment', 'student', 'ocrExtraction']) {
      if (!mongoose.isValidObjectId(data[key])) throw new BadRequestError('Invalid MongoDB ObjectId');
    }

    const paper = await this.papers.findById(data.studentPaper);
    const extraction = await this.ocr.findById(data.ocrExtraction);
    const assessment = await this.assessments.findById(data.assessment);
    const student = await this.students.findById(data.student);
    if (!paper || !extraction || !assessment || !student) {
      throw new NotFoundError('Structured evidence context not found');
    }
    if (
      String(extraction.studentPaper) !== String(paper._id) ||
      String(paper.assessment) !== String(assessment._id) ||
      String(paper.student) !== String(student._id)
    ) {
      throw new BadRequestError('Structured evidence references do not match');
    }
    if (paper.ocrStatus !== 'Completed' || extraction.status !== 'Completed') {
      throw new BadRequestError('Completed OCR is required before structuring');
    }
    if (requireWritable) {
      if (assessment.status === 'Published') {
        await assertNewPublishedPaper(assessment, paper, this.grades);
      } else if (!['ReadyForCorrection', 'Correcting'].includes(assessment.status)) {
        throw new BadRequestError('OCR and assessment workflow do not allow structuring');
      }
    }

    const classObj = await this.classes.findById(assessment.class);
    if (user.role !== 'admin' && String(classObj.teacher) !== String(user.id)) {
      throw new ForbiddenError('You do not have permission to access this assessment');
    }

    if (data.learningOutcome) {
      const learningOutcome = await this.outcomes.findById(data.learningOutcome);
      if (!learningOutcome || !learningOutcome.isActive) {
        throw new NotFoundError('Learning outcome not found');
      }
      if (learningOutcome.subject !== assessment.subject) {
        throw new BadRequestError('Learning outcome subject must match assessment subject');
      }
    }

    return { paper, extraction, assessment, student };
  }

  async create(user, data) {
    await this.context(user, data, { requireWritable: true });
    if (await this.repo.findExistingQuestion(data.ocrExtraction, data.questionNumber)) {
      throw new ConflictError('An active question already exists');
    }
    const answerText = data.answerText ?? '';
    return this.repo.create({
      ...data,
      answerText,
      answerStatus: data.answerStatus ?? (answerText.trim() ? 'Extracted' : 'Unreadable'),
    });
  }

  async get(id, user) {
    this.assertId(id);
    const question = await this.repo.findById(id);
    if (!question) throw new NotFoundError('Structured question answer not found');
    await this.context(user, question);
    return question;
  }

  async list(user, key, id) {
    this.assertId(id);
    const methods = {
      studentPaper: 'findByStudentPaperId',
      assessment: 'findByAssessmentId',
      student: 'findByStudentId',
      ocrExtraction: 'findByOCRExtractionId',
    };
    const questions = await this.repo[methods[key]](id);
    if (questions[0]) await this.context(user, questions[0]);
    return questions;
  }

  async update(id, user, data) {
    const question = await this.get(id, user);
    await this.context(user, { ...question.toObject(), ...data }, { requireWritable: true });
    const changes = { ...data };
    // A teacher who types the answer has reviewed it, so it stops being unreadable.
    if (Object.prototype.hasOwnProperty.call(changes, 'answerText')) {
      const answerText = String(changes.answerText ?? '').trim();
      changes.answerStatus = answerText ? 'Extracted' : 'Unreadable';
      changes.answerConfidence = answerText ? 1 : 0;
      changes.extractionNote = answerText
        ? ''
        : 'No answer text has been entered for this question yet.';
    }
    return this.repo.update(id, changes);
  }

  async delete(id, user) {
    const question = await this.get(id, user);
    await this.context(user, question, { requireWritable: true });
    return this.repo.softDelete(id);
  }

  async segment(paperId, user) {
    this.assertId(paperId);
    const paper = await this.papers.findById(paperId);
    if (!paper) throw new NotFoundError('Student paper not found');

    const extractions = await this.ocr.findByStudentPaperId(paperId, { limit: 100 });
    const extraction = extractions.find((item) => item.status === 'Completed');
    if (!extraction) throw new BadRequestError('No completed OCR extraction found');

    await this.context(user, {
      studentPaper: paper._id,
      assessment: paper.assessment,
      student: paper.student,
      ocrExtraction: extraction._id,
    }, { requireWritable: true });

    const existing = await this.repo.findByOCRExtractionId(extraction._id, {
      sort: { questionOrder: 1 },
      limit: 10000,
    });
    if (existing.length) return existing;

    const authoredQuestions = await this.assessmentQuestions.findByAssessmentId(paper.assessment, {
      limit: 10000,
    });
    const extractionResult = await extractStudentAnswers({
      extractedText: extraction.extractedText,
      authoredQuestions,
      provider: this.answerExtractionProvider(),
    });

    const rows = [];
    for (let index = 0; index < extractionResult.answers.length; index += 1) {
      const parsed = extractionResult.answers[index];
      rows.push(await this.create(user, {
        studentPaper: paper._id,
        assessment: paper.assessment,
        student: paper.student,
        ocrExtraction: extraction._id,
        questionNumber: parsed.questionNumber,
        questionOrder: index,
        questionText: parsed.questionText || `Question ${parsed.questionNumber}`,
        answerText: parsed.answerText,
        answerStatus: parsed.answerStatus,
        answerConfidence: parsed.answerConfidence,
        extractionMethod: extractionResult.method,
        extractionNote: parsed.extractionNote,
        pageStart: extraction.pages?.length === 1 ? extraction.pages[0].page : undefined,
        pageEnd: extraction.pages?.length === 1 ? extraction.pages[0].page : undefined,
        sourceTextRange: parsed.sourceTextRange,
      }));
    }

    return rows;
  }
}

export default new StructuredQuestionAnswerService();
