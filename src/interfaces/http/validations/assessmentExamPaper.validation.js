import { z } from 'zod';

const id = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');
const questionDraft = z.object({
  _id: id.optional(),
  questionNumber: z.string(),
  questionOrder: z.number().int().min(0),
  questionText: z.string(),
  maximumMarks: z.number().positive().nullable().optional(),
  expectedAnswer: z.string().optional(),
  learningOutcome: id.nullable().optional(),
  rubric: z.string().optional(),
  markingCriteria: z.array(z.string()).optional(),
});

export const updateExamPaperQuestionsSchema = z.object({
  questions: z.array(questionDraft).min(1),
});
