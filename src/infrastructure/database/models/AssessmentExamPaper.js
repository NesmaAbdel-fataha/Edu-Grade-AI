import { Schema, model } from 'mongoose';

const examQuestionDraftSchema = new Schema({
  questionNumber: { type: String, required: true, trim: true },
  questionOrder: { type: Number, required: true, min: 0 },
  questionText: { type: String, required: true, trim: true },
  maximumMarks: { type: Number, default: null, min: 0.01 },
  expectedAnswer: { type: String, default: '', trim: true },
  learningOutcome: { type: Schema.Types.ObjectId, ref: 'LearningOutcome', default: null },
  rubric: { type: String, default: '', trim: true },
  markingCriteria: { type: [String], default: [] },
});

const assessmentExamPaperSchema = new Schema({
  assessment: { type: Schema.Types.ObjectId, ref: 'Assessment', required: true, index: true },
  uploadedBy: { type: Schema.Types.ObjectId, ref: 'Teacher', required: true },
  originalName: { type: String, required: true, trim: true },
  fileName: { type: String, required: true, trim: true },
  mimeType: { type: String, enum: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'], required: true },
  fileSize: { type: Number, required: true, min: 1 },
  status: { type: String, enum: ['Uploaded', 'Processing', 'Failed', 'ReadyForReview', 'Confirmed'], default: 'Uploaded', required: true },
  extractedText: { type: String, default: '' },
  pages: [{ page: { type: Number, required: true, min: 1 }, text: { type: String, default: '' } }],
  questions: { type: [examQuestionDraftSchema], default: [] },
  error: { type: String, trim: true },
  confirmedQuestionIds: [{ type: Schema.Types.ObjectId, ref: 'AssessmentQuestion' }],
}, { timestamps: true });

assessmentExamPaperSchema.index({ assessment: 1, createdAt: -1 });

export const AssessmentExamPaper = model('AssessmentExamPaper', assessmentExamPaperSchema);
export default AssessmentExamPaper;
