import { Schema, model } from 'mongoose';

const answerDraftSchema = new Schema({
  questionNumber: { type: String, required: true, trim: true },
  answerText: { type: String, default: '', trim: true },
  assessmentQuestion: { type: Schema.Types.ObjectId, ref: 'AssessmentQuestion', default: null },
  matchStatus: {
    type: String,
    enum: ['Matched', 'Unmatched', 'Ambiguous', 'Missing', 'Unreadable'],
    required: true,
  },
  issue: { type: String, trim: true },
});

const assessmentAnswerKeySchema = new Schema({
  assessment: { type: Schema.Types.ObjectId, ref: 'Assessment', required: true, index: true },
  uploadedBy: { type: Schema.Types.ObjectId, ref: 'Teacher', required: true },
  originalName: { type: String, required: true, trim: true },
  fileName: { type: String, required: true, trim: true },
  mimeType: { type: String, enum: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'], required: true },
  fileSize: { type: Number, required: true, min: 1 },
  status: {
    type: String,
    enum: ['Uploaded', 'Processing', 'Failed', 'ReadyForReview', 'Approved'],
    default: 'Uploaded',
    required: true,
  },
  extractedText: { type: String, default: '' },
  answers: { type: [answerDraftSchema], default: [] },
  error: { type: String, trim: true },
  approvedBy: { type: Schema.Types.ObjectId, ref: 'Teacher' },
  approvedAt: Date,
}, { timestamps: true });

assessmentAnswerKeySchema.index({ assessment: 1, createdAt: -1 });

export const AssessmentAnswerKey = model('AssessmentAnswerKey', assessmentAnswerKeySchema);
export default AssessmentAnswerKey;
