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
import { normalizeDigits } from '../utils/questionNumber.js';

export function parseAuthoredQuestionAnswers(extractedText, authoredQuestions) {
  const authoredNumbers = new Map();
  for (const question of authoredQuestions) {
    const raw = String(question.questionNumber).trim().replace(/^(?:question|q)[ \t]*/i, '');
    if (!raw) continue;
    const normalized = normalizeDigits(raw);
    if (!authoredNumbers.has(normalized)) authoredNumbers.set(normalized, raw);
  }
  const questionNumbers = [...authoredNumbers.keys()].sort((left, right) => right.length - left.length);

  if (!questionNumbers.length) return [];

  const escapedNumbers = questionNumbers.map((number) => number.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const markerPattern = new RegExp(
    `^[ \\t]*(?:question[ \\t]*|q[ \\t]*)?(${escapedNumbers.join('|')})(?=[ \\t]*[.):]|[ \\t]+|$)[ \\t]*(?:[.):][ \\t]*)?`,
    'gim'
  );
  // Digits are normalised one-for-one, so indices in the normalised text match the
  // original and the source slices below stay exact. OCR often returns authored
  // Arabic-Indic markers as 1 2 3, and handwriting may do the reverse.
  const markers = [...normalizeDigits(extractedText).matchAll(markerPattern)];

  return markers.map((marker, index) => {
    const contentStart = marker.index + marker[0].length;
    const contentEnd = markers[index + 1]?.index ?? extractedText.length;
    const lines = extractedText.slice(contentStart, contentEnd).trim().split(/\r?\n/);
    const nonEmptyLine = lines.findIndex((line) => line.trim());

    const questionNumber = authoredNumbers.get(marker[1]) ?? marker[1];

    if (nonEmptyLine === -1) {
      return {
        questionNumber,
        questionText: '',
        answerText: '',
        sourceTextRange: `${contentStart}:${contentEnd}`,
      };
    }

    const questionText = lines[nonEmptyLine].trim();
    const answerText = lines.slice(nonEmptyLine + 1).join('\n').trim();

    return {
      questionNumber,
      questionText,
      answerText,
      sourceTextRange: `${contentStart}:${contentEnd}`,
    };
  });
}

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
    return this.repo.create({ ...data, answerText: data.answerText ?? '' });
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
    return this.repo.update(id, data);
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
    const parsedQuestions = parseAuthoredQuestionAnswers(extraction.extractedText, authoredQuestions);
    if (!parsedQuestions.length) {
      throw new BadRequestError('OCR text contains no authored question markers');
    }

    const rows = [];
    for (let index = 0; index < parsedQuestions.length; index += 1) {
      const parsed = parsedQuestions[index];
      rows.push(await this.create(user, {
        studentPaper: paper._id,
        assessment: paper.assessment,
        student: paper.student,
        ocrExtraction: extraction._id,
        questionNumber: parsed.questionNumber,
        questionOrder: index,
        questionText: parsed.questionText,
        answerText: parsed.answerText,
        pageStart: extraction.pages?.length === 1 ? extraction.pages[0].page : undefined,
        pageEnd: extraction.pages?.length === 1 ? extraction.pages[0].page : undefined,
        sourceTextRange: parsed.sourceTextRange,
      }));
    }

    return rows;
  }
}

export default new StructuredQuestionAnswerService();
