import { Schema, model } from 'mongoose';

const classSchema = new Schema(
  {
    name: {
      type: String,
      required: [true, 'Class name is required'],
      trim: true,
    },
    academicYear: {
      type: String,
      required: [true, 'Academic year is required'],
      trim: true,
    },
    gradeLevel: {
      type: String,
      required: [true, 'Grade level is required'],
      trim: true,
    },
    semester: {
      type: String,
      required: [true, 'Semester is required'],
      trim: true,
    },
    teacher: {
      type: Schema.Types.ObjectId,
      ref: 'Teacher',
      required: [true, 'Teacher reference is required'],
    },
    subject: {
      type: String,
      required: [true, 'Subject is required'],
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

// Indexes
classSchema.index({ teacher: 1 });
classSchema.index({ name: 1, academicYear: 1 });
classSchema.index({ isActive: 1 });
classSchema.index({ isDeleted: 1 });

// Virtual populate for students (Class has many Students)
classSchema.virtual('students', {
  ref: 'Student',
  localField: '_id',
  foreignField: 'class',
});

// Virtual populate for assessments (Class has many Assessments)
classSchema.virtual('assessments', {
  ref: 'Assessment',
  localField: '_id',
  foreignField: 'class',
});

export const Class = model('Class', classSchema);
export default Class;
