import mongoose from 'mongoose';
import { createHash } from 'node:crypto';
import StructuredQuestionAnswerRepository from '../infrastructure/database/repositories/StructuredQuestionAnswerRepository.js';
import StructuredQuestionAnswerEvaluationRepository from '../infrastructure/database/repositories/StructuredQuestionAnswerEvaluationRepository.js';
import AssessmentQuestionRepository from '../infrastructure/database/repositories/AssessmentQuestionRepository.js';
import StudentPaperRepository from '../infrastructure/database/repositories/StudentPaperRepository.js';
import OCRExtractionRepository from '../infrastructure/database/repositories/OCRExtractionRepository.js';
import AssessmentRepository from '../infrastructure/database/repositories/AssessmentRepository.js';
import StudentRepository from '../infrastructure/database/repositories/StudentRepository.js';
import ClassRepository from '../infrastructure/database/repositories/ClassRepository.js';
import LearningOutcomeRepository from '../infrastructure/database/repositories/LearningOutcomeRepository.js';
import AssessmentLearningOutcomeRepository from '../infrastructure/database/repositories/AssessmentLearningOutcomeRepository.js';
import GradeRepository from '../infrastructure/database/repositories/GradeRepository.js';
import StudentLearningOutcomeResultRepository from '../infrastructure/database/repositories/StudentLearningOutcomeResultRepository.js';
import gradeService from './GradeService.js';
import outcomeResultService from './StudentLearningOutcomeResultService.js';
import LLMProviderFactory from './llm/LLMProviderFactory.js';
import { PROMPT_VERSION } from './llm/PromptBuilder.js';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../core/errors/AppError.js';
import { normalizeQuestionNumber } from '../utils/questionNumber.js';

export function matchAuthoredQuestionsToAnswers(questions, answers) {
  const answerByQuestionNumber = new Map();
  for (const answer of answers) {
    const normalizedNumber = normalizeQuestionNumber(answer.questionNumber);
    if (!normalizedNumber) throw new BadRequestError('Structured answer has an invalid question number');
    if (answerByQuestionNumber.has(normalizedNumber)) {
      throw new BadRequestError('Multiple active structured answers exist for an authored question');
    }
    answerByQuestionNumber.set(normalizedNumber, answer);
  }

  const authoredNumbers = new Set();
  return questions.map((question) => {
    const normalizedNumber = normalizeQuestionNumber(question.questionNumber);
    if (!normalizedNumber || authoredNumbers.has(normalizedNumber)) {
      throw new BadRequestError('Authored assessment question numbers must be valid and unique');
    }
    authoredNumbers.add(normalizedNumber);
    return { question, answer: answerByQuestionNumber.get(normalizedNumber) };
  });
}

export function hasStudentAnswer(answerText) {
  return typeof answerText === 'string' && answerText.trim().length > 0;
}

// Segmentation flags an answer it could not read; a flagged answer is reviewed by the
// teacher, never scored as if it were the student's response.
export function isUnreadableStudentAnswer(answer) {
  return answer?.answerStatus === 'Unreadable';
}

export function hasScorableStudentAnswer(answer) {
  return hasStudentAnswer(answer?.answerText) && !isUnreadableStudentAnswer(answer);
}

export class EvaluationService {
  constructor(provider = LLMProviderFactory.getProvider()) {
    this.provider = provider;
    this.answers = new StructuredQuestionAnswerRepository();
    this.evaluations = new StructuredQuestionAnswerEvaluationRepository();
    this.questions = new AssessmentQuestionRepository();
    this.papers = new StudentPaperRepository();
    this.ocr = new OCRExtractionRepository();
    this.assessments = new AssessmentRepository();
    this.students = new StudentRepository();
    this.classes = new ClassRepository();
    this.outcomes = new LearningOutcomeRepository();
    this.mappings = new AssessmentLearningOutcomeRepository();
    this.grades = new GradeRepository();
    this.outcomeResults = new StudentLearningOutcomeResultRepository();
  }

  assertId(id, label = 'ID') { if (!mongoose.isValidObjectId(id)) throw new BadRequestError(`${label} is invalid`); }
  calculatePercentage(marks, maximum) { return Number(((marks / maximum) * 100).toFixed(2)); }

  assertStudentAnswer(answer) {
    if (isUnreadableStudentAnswer(answer)) {
      throw new BadRequestError('This answer is flagged unreadable. Review or type the student answer before evaluating it.');
    }
    if (!hasStudentAnswer(answer.answerText)) {
      throw new BadRequestError('Student answer is blank; AI evaluation was skipped. Enter or extract the student response before evaluating.');
    }
  }

  async requestEvaluation(user, answerId, responseLanguage = 'en') {
    const context = await this.getAnswerContext(user, answerId);
    await this.assertEvaluationWorkflow(context.assessment, context.paper);
    this.assertStudentAnswer(context.answer);
    const current = await this.evaluations.findCurrentByStructuredQuestionAnswerId(context.answer._id);
    if (current) throw new ConflictError(current.status === 'Failed' ? 'Failed evaluation must be retried explicitly' : 'An active current evaluation already exists');
    return this.createAndRun(context, (await this.evaluations.getHighestAttempt(context.answer._id)) + 1, responseLanguage);
  }

  async evaluateAllForStudentPaper(user, paperId, responseLanguage = 'en') {
    this.assertId(paperId, 'Student paper ID');
    const paper = await this.papers.findById(paperId);
    if (!paper) throw new NotFoundError('Student paper not found');
    const assessment = await this.assessments.findById(paper.assessment);
    if (!assessment) throw new NotFoundError('Assessment not found');
    await this.assertEvaluationWorkflow(assessment, paper);
    await this.assertAssessmentAccess(user, assessment);

    const answers = await this.answers.findByStudentPaperId(paper._id, { limit: 10000 });
    const results = [];
    for (const answer of answers) {
      const result = {
        structuredQuestionAnswerId: answer._id,
        questionNumber: answer.questionNumber,
      };
      try {
        const context = await this.getAnswerContext(user, answer._id);
        if (isUnreadableStudentAnswer(context.answer)) {
          results.push({
            ...result,
            status: 'skipped',
            skipCode: 'UNREADABLE_STUDENT_ANSWER',
            reason: 'Student answer is flagged unreadable and was not evaluated. Review or type the answer first.',
          });
          continue;
        }
        if (!hasStudentAnswer(context.answer.answerText)) {
          results.push({
            ...result,
            status: 'skipped',
            skipCode: 'MISSING_STUDENT_ANSWER',
            reason: 'Student answer is blank and was not evaluated.',
          });
          continue;
        }
        const current = await this.evaluations.findCurrentByStructuredQuestionAnswerId(answer._id);
        if (current && current.status !== 'Failed') {
          results.push({ ...result, status: 'skipped', reason: `Evaluation is already ${current.status}.`, evaluation: current });
          continue;
        }

        try {
          const evaluation = current
            ? await this.retryEvaluation(user, current._id, responseLanguage)
            : await this.requestEvaluation(user, answer._id, responseLanguage);
          results.push({ ...result, status: 'evaluated', evaluation });
        } catch (error) {
          const concurrentEvaluation = await this.evaluations.findCurrentByStructuredQuestionAnswerId(answer._id);
          if (error instanceof ConflictError && concurrentEvaluation && concurrentEvaluation.status !== 'Failed') {
            results.push({
              ...result,
              status: 'skipped',
              reason: `Evaluation is already ${concurrentEvaluation.status}.`,
              evaluation: concurrentEvaluation,
            });
            continue;
          }
          results.push({
            ...result,
            status: 'failed',
            reason: error.message || 'Evaluation failed.',
            evaluation: await this.evaluations.findCurrentByStructuredQuestionAnswerId(answer._id),
          });
        }
      } catch (error) {
        results.push({ ...result, status: 'failed', reason: error.message || 'Answer could not be evaluated.' });
      }
    }

    return {
      summary: {
        total: results.length,
        evaluated: results.filter((result) => result.status === 'evaluated').length,
        skipped: results.filter((result) => result.status === 'skipped').length,
        failed: results.filter((result) => result.status === 'failed').length,
      },
      results,
    };
  }

  async retryEvaluation(user, evaluationId, responseLanguage = 'en') {
    const evaluation = await this.getEvaluation(evaluationId, user);
    if (evaluation.status !== 'Failed') throw new BadRequestError('Only failed evaluations can be retried');
    const context = await this.getAnswerContext(user, evaluation.structuredQuestionAnswer);
    await this.assertEvaluationWorkflow(context.assessment, context.paper);
    this.assertStudentAnswer(context.answer);
    await this.evaluations.update(evaluation._id, { isCurrent: false });
    return this.createAndRun(context, (await this.evaluations.getHighestAttempt(context.answer._id)) + 1, responseLanguage);
  }

  async createAndRun(context, attempt, responseLanguage = 'en') {
    this.assertStudentAnswer(context.answer);
    const input = this.buildProviderInput(context, responseLanguage);
    const payload = {
      structuredQuestionAnswer: context.answer._id,
      studentPaper: context.paper._id,
      assessment: context.assessment._id,
      student: context.student._id,
      assessmentQuestion: context.question._id,
      questionNumberSnapshot: context.question.questionNumber,
      questionOrderSnapshot: context.question.questionOrder,
      maximumMarksSnapshot: context.question.maximumMarks,
      attempt,
      isCurrent: true,
      status: 'Processing',
      provider: this.provider.name || 'unknown',
      providerModel: this.provider.model || undefined,
      promptVersion: PROMPT_VERSION,
      inputHash: createHash('sha256').update(JSON.stringify(input)).digest('hex'),
      startedAt: new Date(),
    };
    let evaluation;
    try { evaluation = await this.evaluations.create(payload); }
    catch (error) {
      if (error?.code === 11000) throw new ConflictError('An active evaluation already exists for this structured answer');
      throw error;
    }
    try {
      const output = await this.provider.evaluateQuestion(input);
      this.validateProviderOutput(output, context.question.maximumMarks);
      return await this.evaluations.update(evaluation._id, {
        status: 'Proposed',
        awardedMarks: output.awardedMarks,
        percentage: this.calculatePercentage(output.awardedMarks, context.question.maximumMarks),
        feedback: output.feedback || '',
        ...(output.confidence !== undefined && { confidence: output.confidence }),
        completedAt: new Date(),
      });
    } catch (error) {
      await this.evaluations.update(evaluation._id, {
        status: 'Failed', failedAt: new Date(), failureCode: error.code || 'PROVIDER_FAILURE', failureMessage: error.message,
      });
      if (error instanceof BadRequestError) throw error;
      throw new BadRequestError('LLM evaluation failed');
    }
  }

  validateProviderOutput(output, maximumMarks) {
    if (!output || typeof output.awardedMarks !== 'number' || !Number.isFinite(output.awardedMarks)) throw new BadRequestError('LLM provider returned an invalid awarded mark');
    if (output.awardedMarks < 0 || output.awardedMarks > maximumMarks) throw new BadRequestError('LLM provider awarded marks outside the configured question bounds');
    if (output.confidence !== undefined && (typeof output.confidence !== 'number' || output.confidence < 0 || output.confidence > 1)) throw new BadRequestError('LLM provider returned invalid confidence');
    if (output.feedback !== undefined && typeof output.feedback !== 'string') throw new BadRequestError('LLM provider returned invalid feedback');
  }

  async getEvaluation(id, user) {
    this.assertId(id, 'Evaluation ID');
    const evaluation = await this.evaluations.findById(id);
    if (!evaluation) throw new NotFoundError('Evaluation not found');
    await this.getAnswerContext(user, evaluation.structuredQuestionAnswer);
    return evaluation;
  }

  async listEvaluations(user, answerId) {
    await this.getAnswerContext(user, answerId);
    return this.evaluations.findByStructuredQuestionAnswerId(answerId, { limit: 10000 });
  }

  /**
   * Current-evaluation statuses per student paper for one assessment, so list
   * screens can show the real evaluation state instead of correctionStatus.
   */
  async getAssessmentEvaluationSummary(user, assessmentId) {
    this.assertId(assessmentId, 'Assessment ID');
    const assessment = await this.assessments.findById(assessmentId);
    if (!assessment) throw new NotFoundError('Assessment not found');
    await this.assertAssessmentAccess(user, assessment);
    const evaluations = await this.evaluations.find({ assessment: assessment._id, isCurrent: true }, { limit: 10000 });
    const byPaper = new Map();
    for (const evaluation of evaluations) {
      const paperId = evaluation.studentPaper?.toString();
      if (!paperId) continue;
      const entry = byPaper.get(paperId) || { studentPaper: paperId, statuses: [] };
      entry.statuses.push(evaluation.status);
      byPaper.set(paperId, entry);
    }
    return [...byPaper.values()];
  }

  async getCurrentEvaluation(user, answerId) {
    await this.getAnswerContext(user, answerId);
    const evaluation = await this.evaluations.findCurrentByStructuredQuestionAnswerId(answerId);
    if (!evaluation) throw new NotFoundError('Current evaluation not found');
    return evaluation;
  }

  async approve(user, id) {
    const evaluation = await this.getEvaluation(id, user);
    const context = await this.getAnswerContext(user, evaluation.structuredQuestionAnswer);
    await this.assertEvaluationWorkflow(context.assessment, context.paper);
    if (evaluation.status !== 'Proposed') throw new BadRequestError('Only proposed evaluations can be approved');
    return this.evaluations.update(id, { status: 'Approved', reviewer: user.id, reviewedAt: new Date(), reviewDecision: 'Approved' });
  }

  async reject(user, id) {
    const evaluation = await this.getEvaluation(id, user);
    const context = await this.getAnswerContext(user, evaluation.structuredQuestionAnswer);
    await this.assertEvaluationWorkflow(context.assessment, context.paper);
    if (evaluation.status !== 'Proposed') throw new BadRequestError('Only proposed evaluations can be rejected');
    return this.evaluations.update(id, { status: 'Rejected', isCurrent: false, reviewer: user.id, reviewedAt: new Date(), reviewDecision: 'Rejected' });
  }

  async override(user, id, data) {
    const evaluation = await this.getEvaluation(id, user);
    const context = await this.getAnswerContext(user, evaluation.structuredQuestionAnswer);
    await this.assertEvaluationWorkflow(context.assessment, context.paper);
    if (evaluation.status !== 'Proposed') throw new BadRequestError('Only proposed evaluations can be overridden');
    if (data.marks < 0 || data.marks > evaluation.maximumMarksSnapshot) throw new BadRequestError('Override marks must be within configured question bounds');
    return this.evaluations.update(id, {
      status: 'Approved', reviewer: user.id, reviewedAt: new Date(), reviewDecision: 'Overridden',
      overrideMarks: data.marks, ...(data.feedback !== undefined && { overrideFeedback: data.feedback }),
    });
  }

  async applyApprovedEvaluations(user, paperId) {
    this.assertId(paperId, 'Student paper ID');
    const paper = await this.papers.findById(paperId);
    if (!paper) throw new NotFoundError('Student paper not found');
    const assessment = await this.assessments.findById(paper.assessment);
    const student = await this.students.findById(paper.student);
    if (!assessment || !student) throw new NotFoundError('Score application context not found');
    await this.assertAssessmentAccess(user, assessment);
    await this.assertEvaluationWorkflow(assessment, paper);
    const questions = await this.questions.findByAssessmentId(assessment._id, { limit: 10000 });
    if (!questions.length) throw new BadRequestError('Assessment has no active authored questions');
    const configuredTotal = questions.reduce((sum, question) => sum + question.maximumMarks, 0);
    if (configuredTotal !== assessment.totalMarks) throw new BadRequestError('Authored question maximum marks must equal the assessment total marks before score application');
    const answers = await this.answers.findByStudentPaperId(paper._id, { limit: 10000 });
    const approved = await this.evaluations.findCurrentApprovedByStudentPaperId(paper._id);
    const evaluationByAnswer = new Map(approved.map((item) => [item.structuredQuestionAnswer.toString(), item]));
    const selected = matchAuthoredQuestionsToAnswers(questions, answers).map(({ question, answer }) => {
      const evaluation = answer && evaluationByAnswer.get(answer._id.toString());
      if (!answer || !evaluation || evaluation.assessmentQuestion.toString() !== question._id.toString()) throw new BadRequestError('All authored questions require a current approved evaluation before score application');
      return { question, answer, evaluation };
    });
    const outcomeGroups = new Map();
    for (const item of selected) {
      const key = item.question.learningOutcome.toString();
      const group = outcomeGroups.get(key) || { questionMaximum: 0, marks: 0, items: [], outcome: item.question.learningOutcome };
      const effectiveMarks = item.evaluation.overrideMarks === undefined ? item.evaluation.awardedMarks : item.evaluation.overrideMarks;
      group.questionMaximum += item.question.maximumMarks; group.marks += effectiveMarks; group.items.push(item); outcomeGroups.set(key, group);
    }
    const totalMarks = selected.reduce((sum, item) => sum + (
      item.evaluation.overrideMarks === undefined ? item.evaluation.awardedMarks : item.evaluation.overrideMarks
    ), 0);
    const applicationFeedback = 'Explicitly applied from approved LLM evaluations';
    const appliedStatus = assessment.status === 'Published' ? 'Published' : 'Graded';
    let grade = await this.grades.findExistingGrade(student._id, assessment._id);
    const isReapplyingPaperEvaluation = Boolean(
      grade &&
      grade.studentPaper?.toString() === paper._id.toString() &&
      grade.feedback === applicationFeedback &&
      grade.status === appliedStatus
    );
    if (grade && !isReapplyingPaperEvaluation) {
      throw new ConflictError('An active Grade already exists; score application will not overwrite a manual or unrelated grade');
    }
    const mappings = new Map();
    for (const group of outcomeGroups.values()) {
      const mapping = await this.mappings.findMapping(assessment._id, group.outcome);
      if (!mapping || mapping.maximumMarks !== group.questionMaximum) throw new BadRequestError('Question outcome allocations must exactly match the assessment learning outcome allocation');
      const existingResult = await this.outcomeResults.findExistingResult(student._id, assessment._id, group.outcome);
      if (existingResult && existingResult.status !== appliedStatus) {
        throw new ConflictError('An active Learning Outcome result has a different status; score application will not overwrite it');
      }
      if (existingResult &&
        (existingResult.marksObtained !== group.marks || existingResult.totalMarks !== group.questionMaximum) &&
        !isReapplyingPaperEvaluation) {
        throw new ConflictError('An active Learning Outcome result does not match the approved evaluations; score application will not overwrite it');
      }
      group.existingResult = existingResult;
      mappings.set(group.outcome.toString(), mapping);
    }
    if (grade) {
      if (grade.marksObtained !== totalMarks) {
        grade = await this.grades.updateGrade(grade._id, {
          marksObtained: totalMarks,
          totalMarks: assessment.totalMarks,
          percentage: this.calculatePercentage(totalMarks, assessment.totalMarks),
        });
        if (!grade) throw new ConflictError('Grade could not be updated during score reapplication');
      }
    } else {
      const gradeData = {
        student: student._id,
        assessment: assessment._id,
        studentPaper: paper._id,
        marksObtained: totalMarks,
        feedback: applicationFeedback,
      };
      grade = assessment.status === 'Published'
        ? await gradeService.createPublishedPaperGrade(user, gradeData)
        : await gradeService.createGrade(user, { ...gradeData, status: 'Graded' });
    }
    const outcomeResults = [];
    for (const group of outcomeGroups.values()) {
      const mapping = mappings.get(group.outcome.toString());
      const resultData = {
        student: student._id,
        assessment: assessment._id,
        learningOutcome: group.outcome,
        assessmentLearningOutcome: mapping._id,
        marksObtained: group.marks,
      };
      const existingResult = group.existingResult;
      const result = existingResult
        ? existingResult.marksObtained !== group.marks || existingResult.totalMarks !== group.questionMaximum
          ? await this.outcomeResults.update(existingResult._id, {
            marksObtained: group.marks,
            totalMarks: group.questionMaximum,
            percentage: this.calculatePercentage(group.marks, group.questionMaximum),
          })
          : existingResult
        : assessment.status === 'Published'
          ? await outcomeResultService.createPublishedPaperResult(user, { ...resultData, studentPaper: paper._id })
          : await outcomeResultService.createResult(user, { ...resultData, status: 'Graded' });
      if (!result) throw new ConflictError('Learning Outcome result could not be saved');
      outcomeResults.push(result);
      await Promise.all(group.items.map(({ evaluation }) => {
        if (
          evaluation.appliedGrade?.toString() === grade._id.toString() &&
          evaluation.appliedOutcomeResult?.toString() === result._id.toString()
        ) return null;
        return this.evaluations.update(evaluation._id, {
          appliedGrade: grade._id,
          appliedOutcomeResult: result._id,
          appliedAt: new Date(),
        });
      }));
    }
    return { grade, outcomeResults };
  }

  async getAnswerContext(user, answerId) {
    this.assertId(answerId, 'Structured question answer ID');
    const answer = await this.answers.findById(answerId);
    if (!answer) throw new NotFoundError('Structured question answer not found');
    const [paper, assessment, student, extraction] = await Promise.all([
      this.papers.findById(answer.studentPaper), this.assessments.findById(answer.assessment), this.students.findById(answer.student), this.ocr.findById(answer.ocrExtraction),
    ]);
    if (!paper || !assessment || !student || !extraction) throw new NotFoundError('Evaluation source context not found');
    if (paper.student.toString() !== student._id.toString() || paper.assessment.toString() !== assessment._id.toString() || extraction.studentPaper.toString() !== paper._id.toString()) throw new BadRequestError('Structured answer source relationships do not match');
    if (paper.ocrStatus !== 'Completed' || extraction.status !== 'Completed') throw new BadRequestError('Completed OCR is required before evaluation');
    await this.assertAssessmentAccess(user, assessment);
    const normalizedAnswerNumber = normalizeQuestionNumber(answer.questionNumber);
    const matchingQuestions = normalizedAnswerNumber
      ? (await this.questions.findByAssessmentId(assessment._id, { limit: 10000 }))
        .filter((item) => normalizeQuestionNumber(item.questionNumber) === normalizedAnswerNumber)
      : [];
    if (!matchingQuestions.length) {
      throw new BadRequestError('No active authored assessment question matches this structured answer');
    }
    if (matchingQuestions.length > 1) {
      throw new BadRequestError('Multiple authored assessment questions match this structured answer');
    }
    const [question] = matchingQuestions;
    const outcome = await this.outcomes.findById(question.learningOutcome);
    if (!outcome || !outcome.isActive || outcome.subject !== assessment.subject) throw new BadRequestError('Authored question learning outcome is not valid for this assessment');
    if (answer.learningOutcome && answer.learningOutcome.toString() !== question.learningOutcome.toString()) throw new BadRequestError('Structured answer learning outcome does not match its authored question');
    const mapping = await this.mappings.findMapping(assessment._id, outcome._id);
    if (!mapping) throw new BadRequestError('Authored question learning outcome has no active assessment allocation');
    return { answer, paper, assessment, student, extraction, question, outcome, mapping };
  }

  buildProviderInput(context, responseLanguage = 'en') {
    return {
      questionText: context.question.questionText,
      studentAnswer: context.answer.answerText,
      expectedAnswer: context.question.expectedAnswer,
      rubric: context.question.rubric || '',
      markingCriteria: context.question.markingCriteria || [],
      maximumMarks: context.question.maximumMarks,
      subject: context.assessment.subject,
      responseLanguage,
      learningOutcome: { code: context.outcome.code, title: context.outcome.title, description: context.outcome.description || '' },
    };
  }

  async assertEvaluationWorkflow(assessment, paper) {
    if (String(paper.assessment) !== String(assessment._id)) {
      throw new BadRequestError('Student paper must belong to the assessment');
    }
    if (assessment.status === 'Correcting' || assessment.status === 'Published') return;
    throw new BadRequestError('LLM evaluation and score application are only allowed while an assessment is Correcting or Published');
  }

  async assertAssessmentAccess(user, assessment) {
    const classObj = await this.classes.findById(assessment.class);
    if (!classObj) throw new NotFoundError('Class not found');
    if (user.role !== 'admin' && classObj.teacher.toString() !== user.id) throw new ForbiddenError('You do not have permission to evaluate this assessment');
  }
}

export default new EvaluationService();
