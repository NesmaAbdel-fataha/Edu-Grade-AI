import { z } from 'zod';

export const overrideEvaluationSchema = z.object({
  marks: z.number().min(0, 'Override marks cannot be negative'),
  feedback: z.string().trim().optional(),
});
