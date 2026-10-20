import { Schema, model } from 'mongoose';

const assessmentSchema = new Schema(
  {
    title: {
      type: String,
      required: [true, 'Assessment title is required'],
      trim: true,
    },
    type: {
      type: String,
      enum: {
        values: [
          'Monthly Exam',
          'Weekly Assessment',
          'Homework',
          'Quiz',
          'Midterm',
          'Final Exam',
          'Practical',
          'Custom',
        ],
        message: '{VALUE} is not a valid assessment type',
      },
      required: [true, 'Assessment type is required'],
    },
    class: {
      type: Schema.Types.ObjectId,
      ref: 'Class',
      required: [true, 'Class reference is required'],
    },
    subject: {
      type: String,
      required: [true, 'Subject is required'],
      trim: true,
    },
    totalMarks: {
      type: Number,
      required: [true, 'Total marks are required'],
      min: [0, 'Total marks cannot be negative'],
    },
    date: {
      type: Date,
      required: [true, 'Assessment date is required'],
      default: Date.now,
    },
    notes: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: {
        values: ['Draft', 'ReadyForCorrection', 'Correcting', 'Reviewed', 'Published', 'Closed'],
        message: '{VALUE} is not a valid assessment status',
      },
      default: 'Draft',
      required: true,
    },
    publishedAt: {
      type: Date,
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

// Indexes
assessmentSchema.index({ class: 1 });
assessmentSchema.index({ status: 1 });
assessmentSchema.index({ date: -1 });
assessmentSchema.index({ class: 1, type: 1 });
assessmentSchema.index({ isDeleted: 1 });

// Virtual populate for student papers (Assessment has many Student Papers)
assessmentSchema.virtual('studentPapers', {
  ref: 'StudentPaper',
  localField: '_id',
  foreignField: 'assessment',
});

// Virtual populate for grades (Assessment has many Grades)
assessmentSchema.virtual('grades', {
  ref: 'Grade',
  localField: '_id',
  foreignField: 'assessment',
});

export const Assessment = model('Assessment', assessmentSchema);
export default Assessment;
