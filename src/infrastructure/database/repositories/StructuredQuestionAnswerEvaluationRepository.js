import BaseRepository from './BaseRepository.js';
import StructuredQuestionAnswerEvaluation from '../models/StructuredQuestionAnswerEvaluation.js';

export class StructuredQuestionAnswerEvaluationRepository extends BaseRepository {
  constructor() { super(StructuredQuestionAnswerEvaluation); }
  async findByStructuredQuestionAnswerId(id, options = {}) { return this.find({ structuredQuestionAnswer: id }, { sort: { attempt: 1 }, ...options }); }
  async findCurrentByStructuredQuestionAnswerId(id) { return this.findOne({ structuredQuestionAnswer: id, isCurrent: true }); }
  async findByStudentPaperId(id, options = {}) { return this.find({ studentPaper: id }, options); }
  async findCurrentApprovedByStudentPaperId(id) { return this.find({ studentPaper: id, isCurrent: true, status: 'Approved' }, { limit: 10000 }); }
  // Discards the evaluations written for answers that are being replaced by a
  // re-segmentation. An evaluation already applied to a grade is kept.
  async discardForAnswers(answerIds) {
    if (!answerIds?.length) return { matchedCount: 0, modifiedCount: 0 };
    const result = await this.model.updateMany(
      { structuredQuestionAnswer: { $in: answerIds }, isDeleted: { $ne: true }, appliedGrade: null },
      { $set: { isCurrent: false, isDeleted: true, deletedAt: new Date() } }
    ).exec();
    return { matchedCount: result.matchedCount, modifiedCount: result.modifiedCount };
  }
  async update(id, data, options = { new: true, runValidators: true }) {
    const existing = await this.model.findOne({ _id: id, isDeleted: { $ne: true } }).exec();
    if (!existing) return null;
    Object.assign(existing, data);
    await existing.save(options);
    return existing;
  }
  async getHighestAttempt(id) {
    const rows = await this.findByStructuredQuestionAnswerId(id, { sort: { attempt: -1 }, limit: 1 });
    return rows[0]?.attempt || 0;
  }
}
export default StructuredQuestionAnswerEvaluationRepository;
