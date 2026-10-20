import { Schema, model } from 'mongoose';

const evaluationSchema = new Schema({
  structuredQuestionAnswer: { type: Schema.Types.ObjectId, ref: 'StructuredQuestionAnswer', required: true },
  studentPaper: { type: Schema.Types.ObjectId, ref: 'StudentPaper', required: true },
  assessment: { type: Schema.Types.ObjectId, ref: 'Assessment', required: true },
  student: { type: Schema.Types.ObjectId, ref: 'Student', required: true },
  assessmentQuestion: { type: Schema.Types.ObjectId, ref: 'AssessmentQuestion', required: true },
  questionNumberSnapshot: { type: String, required: true, trim: true },
  questionOrderSnapshot: { type: Number, required: true, min: 0 },
  maximumMarksSnapshot: { type: Number, required: true, min: 0.01 },
  attempt: { type: Number, required: true, min: 1 },
  isCurrent: { type: Boolean, default: true, required: true },
  status: { type: String, enum: ['Pending', 'Processing', 'Proposed', 'Approved', 'Rejected', 'Failed', 'Superseded'], required: true, default: 'Pending' },
  awardedMarks: { type: Number, min: 0 },
  percentage: { type: Number, min: 0, max: 100 },
  feedback: { type: String, trim: true },
  confidence: { type: Number, min: 0, max: 1 },
  provider: { type: String, required: true, trim: true },
  providerModel: { type: String, trim: true },
  promptVersion: { type: String, required: true, trim: true },
  inputHash: { type: String, required: true, trim: true },
  startedAt: Date,
  completedAt: Date,
  failedAt: Date,
  failureCode: { type: String, trim: true },
  failureMessage: { type: String, trim: true },
  reviewer: { type: Schema.Types.ObjectId, ref: 'Teacher' },
  reviewedAt: Date,
  reviewDecision: { type: String, enum: ['Approved', 'Rejected', 'Overridden'] },
  overrideMarks: { type: Number, min: 0 },
  overrideFeedback: { type: String, trim: true },
  appliedGrade: { type: Schema.Types.ObjectId, ref: 'Grade' },
  appliedOutcomeResult: { type: Schema.Types.ObjectId, ref: 'StudentLearningOutcomeResult' },
  appliedAt: Date,
  isDeleted: { type: Boolean, default: false, required: true },
  deletedAt: Date,
}, { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } });

evaluationSchema.path('awardedMarks').validate(function (value) {
  return value === undefined || value <= this.maximumMarksSnapshot;
}, 'Awarded marks cannot exceed maximum marks.');
evaluationSchema.path('overrideMarks').validate(function (value) {
  return value === undefined || value <= this.maximumMarksSnapshot;
}, 'Override marks cannot exceed maximum marks.');

evaluationSchema.index({ structuredQuestionAnswer: 1 });
evaluationSchema.index({ studentPaper: 1, status: 1 });
evaluationSchema.index({ assessment: 1, student: 1, status: 1 });
evaluationSchema.index({ isDeleted: 1 });
evaluationSchema.index(
  { structuredQuestionAnswer: 1, attempt: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);
evaluationSchema.index(
  { structuredQuestionAnswer: 1, isCurrent: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false, isCurrent: true } }
);

export const StructuredQuestionAnswerEvaluation = model('StructuredQuestionAnswerEvaluation', evaluationSchema);
export default StructuredQuestionAnswerEvaluation;
