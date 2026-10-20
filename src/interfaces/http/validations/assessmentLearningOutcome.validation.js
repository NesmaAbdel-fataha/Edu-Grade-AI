import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const objectIdSchema = z.string().regex(objectIdRegex, 'Invalid MongoDB ObjectId');

export const createAssessmentLearningOutcomeSchema = z.object({
  learningOutcome: objectIdSchema,
  maximumMarks: z.number().positive('Maximum marks must be greater than zero'),
});

export const updateAssessmentLearningOutcomeSchema = z.object({
  maximumMarks: z.number().positive('Maximum marks must be greater than zero'),
});
