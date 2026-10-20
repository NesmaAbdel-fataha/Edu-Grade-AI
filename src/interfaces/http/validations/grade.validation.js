import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const objectIdSchema = z.string().regex(objectIdRegex, 'Invalid MongoDB ObjectId');
const gradeStatuses = ['Draft', 'Graded', 'Reviewed', 'Published'];

export const createGradeSchema = z.object({
  student: objectIdSchema,
  assessment: objectIdSchema,
  studentPaper: objectIdSchema.optional(),
  marksObtained: z.number().min(0, 'Marks obtained cannot be negative'),
  feedback: z.string().trim().max(5000, 'Feedback cannot exceed 5000 characters').optional(),
  status: z.enum(gradeStatuses).optional(),
});

export const updateGradeSchema = z.object({
  studentPaper: objectIdSchema.optional(),
  marksObtained: z.number().min(0, 'Marks obtained cannot be negative').optional(),
  feedback: z.string().trim().max(5000, 'Feedback cannot exceed 5000 characters').optional(),
  status: z.enum(gradeStatuses).optional(),
}).refine((data) => Object.keys(data).length > 0, 'At least one grade field must be provided');
