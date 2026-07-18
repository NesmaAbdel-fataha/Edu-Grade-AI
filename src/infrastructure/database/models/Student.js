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
    guardianContact: {
      type: String,
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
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
studentSchema.index({ class: 1 });
studentSchema.index({ class: 1, rollNumber: 1 }, { unique: true });
studentSchema.index({ lastName: 1 });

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
