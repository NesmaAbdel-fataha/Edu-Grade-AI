import { Schema, model } from 'mongoose';

const assessmentLearningOutcomeSchema = new Schema(
  {
    assessment: {
      type: Schema.Types.ObjectId,
      ref: 'Assessment',
      required: [true, 'Assessment reference is required'],
    },
    learningOutcome: {
      type: Schema.Types.ObjectId,
      ref: 'LearningOutcome',
      required: [true, 'Learning outcome reference is required'],
    },
    maximumMarks: {
      type: Number,
      required: [true, 'Maximum marks is required'],
      min: [0, 'Maximum marks cannot be negative'],
    },
    isDeleted: {
      type: Boolean,
      default: false,
      required: true,
    },
    deletedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

assessmentLearningOutcomeSchema.index({ assessment: 1 });
assessmentLearningOutcomeSchema.index({ learningOutcome: 1 });
assessmentLearningOutcomeSchema.index({ isDeleted: 1 });
assessmentLearningOutcomeSchema.index(
  { assessment: 1, learningOutcome: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);

/*
 * Service-layer invariant: the assessment must be active, the learning outcome
 * must be active, and the mapping allocation must be valid for the assessment.
 */
export const AssessmentLearningOutcome = model('AssessmentLearningOutcome', assessmentLearningOutcomeSchema);
export default AssessmentLearningOutcome;
