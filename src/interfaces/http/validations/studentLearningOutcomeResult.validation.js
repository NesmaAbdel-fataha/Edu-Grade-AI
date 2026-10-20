import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const objectIdSchema = z.string().regex(objectIdRegex, 'Invalid MongoDB ObjectId');
const resultStatuses = ['Draft', 'Graded', 'Reviewed', 'Published'];

export const createStudentLearningOutcomeResultSchema = z.object({
  student: objectIdSchema,
  assessment: objectIdSchema,
  learningOutcome: objectIdSchema,
  assessmentLearningOutcome: objectIdSchema,
  marksObtained: z.number().min(0, 'Marks obtained cannot be negative'),
  status: z.enum(resultStatuses).optional(),
});

export const updateStudentLearningOutcomeResultSchema = z.object({
  marksObtained: z.number().min(0, 'Marks obtained cannot be negative').optional(),
  status: z.enum(resultStatuses).optional(),
}).refine((data) => Object.keys(data).length > 0, 'At least one result field must be provided');
