import { Schema, model } from 'mongoose';

const learningOutcomeSchema = new Schema(
  {
    subject: {
      type: String,
      required: [true, 'Subject is required'],
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Learning outcome title is required'],
      trim: true,
    },
    code: {
      type: String,
      required: [true, 'Learning outcome code is required'],
      trim: true,
      uppercase: true,
    },
    description: {
      type: String,
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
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

// An outcome code identifies one active outcome within a subject.
learningOutcomeSchema.index({ subject: 1 });
learningOutcomeSchema.index({ isActive: 1 });
learningOutcomeSchema.index({ isDeleted: 1 });
learningOutcomeSchema.index(
  { subject: 1, code: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);

export const LearningOutcome = model('LearningOutcome', learningOutcomeSchema);
export default LearningOutcome;
