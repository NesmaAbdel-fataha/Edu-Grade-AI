import { Schema, model } from 'mongoose';

const reportSchema = new Schema(
  {
    title: {
      type: String,
      required: [true, 'Report title is required'],
      trim: true,
    },
    teacher: {
      type: Schema.Types.ObjectId,
      ref: 'Teacher',
      required: [true, 'Teacher reference is required'],
    },
    class: {
      type: Schema.Types.ObjectId,
      ref: 'Class',
      required: [true, 'Class reference is required'],
    },
    type: {
      type: String,
      enum: {
        values: ['Class Performance', 'Student Progress', 'Assessment Summary'],
        message: '{VALUE} is not a valid report type',
      },
      required: [true, 'Report type is required'],
    },
    data: {
      type: Schema.Types.Mixed,
      required: [true, 'Report data is required'],
    },
    generatedAt: {
      type: Date,
      default: Date.now,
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
  }
);

// Indexes
reportSchema.index({ teacher: 1 });
reportSchema.index({ class: 1 });
reportSchema.index({ type: 1 });
reportSchema.index({ isDeleted: 1 });

export const Report = model('Report', reportSchema);
export default Report;
