import { Schema, model } from 'mongoose';

// Authored assessment configuration. It is deliberately separate from
// StructuredQuestionAnswer, which is student-specific OCR evidence.
const assessmentQuestionSchema = new Schema({
  assessment: { type: Schema.Types.ObjectId, ref: 'Assessment', required: [true, 'Assessment reference is required'] },
  sourceExamPaper: { type: Schema.Types.ObjectId, ref: 'AssessmentExamPaper' },
  learningOutcome: { type: Schema.Types.ObjectId, ref: 'LearningOutcome', required: [true, 'Learning outcome reference is required'] },
  questionNumber: { type: String, required: [true, 'Question number is required'], trim: true },
  questionOrder: { type: Number, required: [true, 'Question order is required'], min: [0, 'Question order cannot be negative'] },
  questionText: { type: String, required: [true, 'Question text is required'], trim: true },
  maximumMarks: { type: Number, required: [true, 'Maximum marks is required'], min: [0.01, 'Maximum marks must be greater than zero'] },
  expectedAnswer: { type: String, required: [true, 'Expected answer is required'], trim: true },
  rubric: { type: String, trim: true },
  markingCriteria: { type: [String], default: [] },
  isDeleted: { type: Boolean, default: false, required: true },
  deletedAt: Date,
}, { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } });

assessmentQuestionSchema.index({ assessment: 1 });
assessmentQuestionSchema.index({ learningOutcome: 1 });
assessmentQuestionSchema.index({ sourceExamPaper: 1 });
assessmentQuestionSchema.index({ isDeleted: 1 });
assessmentQuestionSchema.index(
  { assessment: 1, questionNumber: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);

export const AssessmentQuestion = model('AssessmentQuestion', assessmentQuestionSchema);
export default AssessmentQuestion;
