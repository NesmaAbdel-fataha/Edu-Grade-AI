import { Schema, model } from 'mongoose';

const gradeSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: 'Student', required: [true, 'Student reference is required'] },
    assessment: { type: Schema.Types.ObjectId, ref: 'Assessment', required: [true, 'Assessment reference is required'] },
    studentPaper: { type: Schema.Types.ObjectId, ref: 'StudentPaper' },
    marksObtained: { type: Number, required: [true, 'Marks obtained is required'], min: [0, 'Marks obtained cannot be negative'] },
    totalMarks: { type: Number, required: [true, 'Total marks is required'], min: [1, 'Total marks must be at least 1'] },
    percentage: { type: Number, required: true, min: 0, max: 100 },
    status: {
      type: String,
      enum: { values: ['Draft', 'Graded', 'Reviewed', 'Published'], message: '{VALUE} is not a valid grade status' },
      default: 'Draft',
      required: true,
    },
    feedback: { type: String, trim: true },
    gradedBy: { type: Schema.Types.ObjectId, ref: 'Teacher' },
    gradedAt: { type: Date },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'Teacher' },
    reviewedAt: { type: Date },
    publishedBy: { type: Schema.Types.ObjectId, ref: 'Teacher' },
    publishedAt: { type: Date },
    isDeleted: { type: Boolean, default: false, required: true },
    deletedAt: { type: Date },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

gradeSchema.index({ student: 1 });
gradeSchema.index({ assessment: 1 });
gradeSchema.index({ studentPaper: 1 });
gradeSchema.index({ status: 1 });
gradeSchema.index({ isDeleted: 1 });
gradeSchema.index(
  { student: 1, assessment: 1 },
  { name: 'grade_active_student_assessment_unique', unique: true, partialFilterExpression: { isDeleted: false } }
);

gradeSchema.path('marksObtained').validate(function (value) {
  const totalMarks = typeof this.get === 'function' ? this.get('totalMarks') : this.totalMarks;
  return totalMarks === undefined || value <= totalMarks;
}, 'Marks obtained cannot exceed total marks.');

export const Grade = model('Grade', gradeSchema);
export default Grade;
