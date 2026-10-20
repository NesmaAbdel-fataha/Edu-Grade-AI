import OCRExtractionRepository from '../infrastructure/database/repositories/OCRExtractionRepository.js';
import StudentPaperRepository from '../infrastructure/database/repositories/StudentPaperRepository.js';
import AssessmentRepository from '../infrastructure/database/repositories/AssessmentRepository.js';
import ClassRepository from '../infrastructure/database/repositories/ClassRepository.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../core/errors/AppError.js';
import OCRProviderFactory from './ocr/OCRProviderFactory.js';
import GradeRepository from '../infrastructure/database/repositories/GradeRepository.js';
import { assertNewPublishedPaper } from './publishedPaperWorkflow.js';
import mongoose from 'mongoose';

export class OCRService {
  constructor({ provider = OCRProviderFactory.getProvider() } = {}) { this.provider = provider; this.extractionRepository = new OCRExtractionRepository(); this.paperRepository = new StudentPaperRepository(); this.assessmentRepository = new AssessmentRepository(); this.classRepository = new ClassRepository(); this.gradeRepository = new GradeRepository(); }
  async processPaper(id, user) {
    this.assertId(id);
    const paper = await this.paperRepository.findById(id); if (!paper) throw new NotFoundError('Student paper not found');
    const assessment = await this.assessmentRepository.findById(paper.assessment); if (!assessment) throw new NotFoundError('Assessment not found');
    const classObj = await this.classRepository.findById(assessment.class);
    if (user.role !== 'admin' && (!classObj || classObj.teacher.toString() !== user.id)) throw new ForbiddenError('You do not have permission to process this student paper');
    if (assessment.status === 'Published') {
      await assertNewPublishedPaper(assessment, paper, this.gradeRepository);
    } else if (!['ReadyForCorrection', 'Correcting'].includes(assessment.status)) {
      throw new BadRequestError('OCR processing is only allowed when an assessment is ReadyForCorrection or Correcting');
    }
    if (!paper.uploadedImages.length) throw new BadRequestError('Student paper has no uploaded images');
    if (!['Pending', 'Failed'].includes(paper.ocrStatus)) throw new BadRequestError(`OCR processing cannot start from ${paper.ocrStatus}`);
    await this.paperRepository.update(id, { ocrStatus: 'Processing' });
    const extraction = await this.extractionRepository.create({ studentPaper: paper._id, provider: this.provider.name || 'unknown', status: 'Processing', startedAt: new Date() });
    try {
      const result = await this.provider.extract(paper.uploadedImages);
      const completed = await this.extractionRepository.update(extraction._id, { status: 'Completed', pages: result.pages, extractedText: result.extractedText, confidence: result.confidence, processingMetadata: result.metadata, completedAt: new Date() });
      await this.paperRepository.update(id, { ocrStatus: 'Completed' });
      return completed;
    } catch (error) {
      await this.extractionRepository.update(extraction._id, { status: 'Failed', error: error.message, failedAt: new Date() });
      await this.paperRepository.update(id, { ocrStatus: 'Failed' });
      throw new BadRequestError('OCR processing failed');
    }
  }
  async getExtractions(id, user) { this.assertId(id); const paper = await this.paperRepository.findById(id); if (!paper) throw new NotFoundError('Student paper not found'); const assessment = await this.assessmentRepository.findById(paper.assessment); const classObj = assessment && await this.classRepository.findById(assessment.class); if (!assessment || !classObj) throw new NotFoundError('Assessment not found'); if (user.role !== 'admin' && classObj.teacher.toString() !== user.id) throw new ForbiddenError('You do not have permission to access OCR extractions'); return this.extractionRepository.findByStudentPaperId(id, { limit: 100 }); }
  assertId(id) { if (!mongoose.isValidObjectId(id)) throw new BadRequestError('Student paper ID is invalid'); }
}
export default new OCRService();
