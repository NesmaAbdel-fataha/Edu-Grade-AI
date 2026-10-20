import mongoose, { Schema, model } from 'mongoose';

const studentLearningOutcomeResultSchema = new Schema(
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
    learningOutcome: {
      type: Schema.Types.ObjectId,
      ref: 'LearningOutcome',
      required: [true, 'Learning outcome reference is required'],
    },
    assessmentLearningOutcome: {
      type: Schema.Types.ObjectId,
      ref: 'AssessmentLearningOutcome',
      required: [true, 'Assessment learning outcome reference is required'],
    },
    marksObtained: {
      type: Number,
      required: [true, 'Marks obtained is required'],
      min: [0, 'Marks obtained cannot be negative'],
    },
    totalMarks: {
      type: Number,
      required: [true, 'Total marks is required'],
      min: [1, 'Total marks must be at least 1'],
    },
    percentage: {
      type: Number,
      required: true,
      min: [0, 'Percentage cannot be negative'],
      max: [100, 'Percentage cannot exceed 100'],
    },
    status: {
      type: String,
      enum: {
        values: ['Draft', 'Graded', 'Reviewed', 'Published'],
        message: '{VALUE} is not a valid learning outcome result status',
      },
      default: 'Draft',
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

studentLearningOutcomeResultSchema.index({ assessment: 1, learningOutcome: 1 });
studentLearningOutcomeResultSchema.index({ student: 1, learningOutcome: 1 });
studentLearningOutcomeResultSchema.index({ assessmentLearningOutcome: 1 });
studentLearningOutcomeResultSchema.index({ status: 1 });
studentLearningOutcomeResultSchema.index({ isDeleted: 1 });
studentLearningOutcomeResultSchema.index(
  { student: 1, assessment: 1, learningOutcome: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);

studentLearningOutcomeResultSchema.path('marksObtained').validate({
  validator: async function (value) {
    if (this instanceof mongoose.Query) {
      const updatedTotalMarks = this.get('totalMarks');
      if (updatedTotalMarks !== undefined) return value <= updatedTotalMarks;

      const existing = await this.model.findOne(this.getQuery()).select('totalMarks');
      return !existing || value <= existing.totalMarks;
    }

    return value <= this.totalMarks;
  },
  message: 'Marks obtained cannot exceed total marks.',
});

/*
 * Service-layer invariants: the student must belong to the assessment class;
 * assessmentLearningOutcome must link this assessment and learningOutcome;
 * percentage is calculated by trusted backend logic; assessment workflow applies.
 */
export const StudentLearningOutcomeResult = model('StudentLearningOutcomeResult', studentLearningOutcomeResultSchema);
export default StudentLearningOutcomeResult;
