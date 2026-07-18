import { Schema, model } from 'mongoose';

const studentSchema = new Schema(
  {
    firstName: {
      type: String,
      required: [true, 'First name is required'],
      trim: true,
    },
    lastName: {
      type: String,
      required: [true, 'Last name is required'],
      trim: true,
    },
    class: {
      type: Schema.Types.ObjectId,
      ref: 'Class',
      required: [true, 'Class reference is required'],
    },
    rollNumber: {
      type: String,
      required: [true, 'Roll number is required'],
      trim: true,
    },
    guardianName: {
      type: String,
      trim: true,
    },
    guardianPhone: {
      type: String,
      trim: true,
    },
    notes: {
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

// Indexes
studentSchema.index({ class: 1 });
studentSchema.index({ lastName: 1 });
studentSchema.index({ isDeleted: 1 });

// Partial unique index: roll number must be unique per class only for non-deleted records
studentSchema.index(
  { class: 1, rollNumber: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);

// Virtual for full name
studentSchema.virtual('fullName').get(function () {
  return `${this.firstName} ${this.lastName}`;
});

// Virtual populate for grades (Student has many Grades)
studentSchema.virtual('grades', {
  ref: 'Grade',
  localField: '_id',
  foreignField: 'student',
});

export const Student = model('Student', studentSchema);
export default Student;
