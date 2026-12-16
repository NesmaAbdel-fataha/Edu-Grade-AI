import { z } from 'zod';

const id = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');
const base = {
  studentPaper: id,
  assessment: id,
  student: id,
  ocrExtraction: id,
  questionNumber: z.string().min(1),
  questionOrder: z.number().int().min(0),
  questionText: z.string().min(1),
  answerText: z.string().optional(),
  answerStatus: z.enum(['Extracted', 'Unreadable']).optional(),
  answerConfidence: z.number().min(0).max(1).optional(),
  extractionMethod: z.enum(['ai', 'pattern', 'manual']).optional(),
  extractionNote: z.string().max(300).optional(),
  pageStart: z.number().int().min(1).optional(),
  pageEnd: z.number().int().min(1).optional(),
  sourceTextRange: z.string().optional(),
  learningOutcome: id.optional(),
};

export const createStructuredQuestionAnswerSchema = z.object(base).refine(
  (value) => !value.pageStart || !value.pageEnd || value.pageEnd >= value.pageStart,
  { path: ['pageEnd'], message: 'pageEnd must not precede pageStart' }
);

export const updateStructuredQuestionAnswerSchema = z.object({
  questionText: z.string().min(1).optional(),
  answerText: z.string().optional(),
  questionOrder: z.number().int().min(0).optional(),
  pageStart: z.number().int().min(1).optional(),
  pageEnd: z.number().int().min(1).optional(),
  sourceTextRange: z.string().optional(),
  learningOutcome: id.optional(),
});
