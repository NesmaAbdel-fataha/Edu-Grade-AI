import { z } from 'zod';

const id = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');
const fields = {
  assessment: id,
  learningOutcome: id,
  questionNumber: z.string().trim().min(1, 'Question number is required'),
  questionOrder: z.number().int().min(0),
  questionText: z.string().trim().min(1, 'Question text is required'),
  maximumMarks: z.number().positive('Maximum marks must be greater than zero'),
  expectedAnswer: z.string().trim().min(1, 'Expected answer is required'),
  rubric: z.string().trim().optional(),
  markingCriteria: z.array(z.string().trim().min(1)).optional(),
};

export const createAssessmentQuestionSchema = z.object(fields);
export const updateAssessmentQuestionSchema = z.object({
  learningOutcome: fields.learningOutcome.optional(), questionNumber: fields.questionNumber.optional(), questionOrder: fields.questionOrder.optional(),
  questionText: fields.questionText.optional(), maximumMarks: fields.maximumMarks.optional(), expectedAnswer: fields.expectedAnswer.optional(),
  rubric: fields.rubric, markingCriteria: fields.markingCriteria,
});
