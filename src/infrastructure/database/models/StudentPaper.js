import { Schema, model } from 'mongoose';

const studentPaperSchema = new Schema(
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
    uploadedImages: {
      type: [String],
      default: [],
      required: true,
    },
    ocrStatus: {
      type: String,
      enum: {
        values: ['Pending', 'Processing', 'Completed', 'Failed'],
        message: '{VALUE} is not a valid OCR status',
      },
      default: 'Pending',
      required: true,
    },
    correctionStatus: {
      type: String,
      enum: {
        values: ['Pending', 'In Progress', 'Completed'],
        message: '{VALUE} is not a valid correction status',
      },
      default: 'Pending',
      required: true,
    },
    teacherReviewStatus: {
      type: String,
      enum: {
        values: ['Pending', 'Reviewed'],
        message: '{VALUE} is not a valid teacher review status',
      },
      default: 'Pending',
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

// Indexes
studentPaperSchema.index({ student: 1 });
studentPaperSchema.index({ assessment: 1 });
studentPaperSchema.index({ ocrStatus: 1 });
studentPaperSchema.index({ correctionStatus: 1 });
studentPaperSchema.index({ teacherReviewStatus: 1 });
studentPaperSchema.index({ isDeleted: 1 });

// Compound unique index ensuring one active paper per student per assessment
studentPaperSchema.index(
  { student: 1, assessment: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);

export const StudentPaper = model('StudentPaper', studentPaperSchema);
export default StudentPaper;
