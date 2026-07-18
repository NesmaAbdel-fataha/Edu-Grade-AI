import { Schema, model } from 'mongoose';

const gradeSchema = new Schema(
  {
    student: {
      type: Schema.Types.ObjectId,
      ref: 'Student',
      required: [true, 'Student reference is required'],
    },
    assessment: {
      type: Schema.Types.ObjectId,
      ref: 'Assessment',
      required: [true, 'Assessment reference is required'],
    },
    score: {
      type: Number,
      required: [true, 'Score is required'],
      min: [0, 'Score cannot be negative'],
    },
    maxScore: {
      type: Number,
      required: [true, 'Maximum score is required'],
      min: [1, 'Maximum score must be at least 1'],
    },
    feedback: {
      type: String,
      trim: true,
    },
    published: {
      type: Boolean,
      default: false,
      required: true,
    },
    teacherEdited: {
      type: Boolean,
      default: false,
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes
gradeSchema.index({ student: 1 });
gradeSchema.index({ assessment: 1 });
gradeSchema.index({ student: 1, assessment: 1 }, { unique: true });

// Custom validation: score cannot exceed maxScore
gradeSchema.path('score').validate(function (value) {
  return value <= this.maxScore;
}, 'Score cannot exceed the maximum score.');

// Virtual field for percentage
gradeSchema.virtual('percentage').get(function () {
  if (!this.maxScore) return 0;
  return parseFloat(((this.score / this.maxScore) * 100).toFixed(2));
});

export const Grade = model('Grade', gradeSchema);
export default Grade;
