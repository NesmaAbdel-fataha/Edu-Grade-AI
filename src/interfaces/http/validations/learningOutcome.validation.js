import { z } from 'zod';

export const learningOutcomeStatuses = ['Draft', 'Graded', 'Reviewed', 'Published'];

export const createLearningOutcomeSchema = z.object({
  subject: z.string().trim().min(1, 'Subject is required'),
  title: z.string().trim().min(1, 'Learning outcome title is required'),
  code: z.string().trim().min(1, 'Learning outcome code is required'),
  description: z.string().trim().optional(),
});

export const updateLearningOutcomeSchema = z.object({
  subject: z.string().trim().min(1, 'Subject cannot be empty').optional(),
  title: z.string().trim().min(1, 'Learning outcome title cannot be empty').optional(),
  code: z.string().trim().min(1, 'Learning outcome code cannot be empty').optional(),
  description: z.string().trim().optional(),
  isActive: z.boolean().optional(),
}).refine((data) => Object.keys(data).length > 0, 'At least one learning outcome field must be provided');
