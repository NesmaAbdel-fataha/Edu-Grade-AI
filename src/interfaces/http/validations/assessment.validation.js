import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const objectIdSchema = z.string().regex(objectIdRegex, 'Invalid MongoDB ObjectId');

const assessmentTypes = [
  'Monthly Exam',
  'Weekly Assessment',
  'Homework',
  'Quiz',
  'Midterm',
  'Final Exam',
  'Practical',
  'Custom',
];

const assessmentStatuses = [
  'Draft',
  'ReadyForCorrection',
  'Correcting',
  'Reviewed',
  'Published',
  'Closed',
];

// Helper to validate and transform date inputs
const dateSchema = z.preprocess(
  (val) => {
    if (typeof val === 'string') {
      const parsed = new Date(val);
      return isNaN(parsed.getTime()) ? undefined : parsed;
    }
    return val;
  },
  z.date({ invalid_type_error: 'Invalid date format' })
);

export const createAssessmentSchema = z.object({
  title: z.string().trim().min(1, 'Title is required'),
  type: z.enum(assessmentTypes, {
    errorMap: () => ({ message: 'Invalid assessment type' }),
  }),
  class: objectIdSchema,
  subject: z.string().trim().min(1, 'Subject is required'),
  totalMarks: z.number().min(0, 'Total marks cannot be negative'),
  date: dateSchema.optional(),
  notes: z.string().trim().optional(),
});

export const updateAssessmentSchema = z.object({
  title: z.string().trim().min(1, 'Title cannot be empty').optional(),
  type: z.enum(assessmentTypes).optional(),
  class: objectIdSchema.optional(),
  subject: z.string().trim().min(1, 'Subject cannot be empty').optional(),
  totalMarks: z.number().min(0, 'Total marks cannot be negative').optional(),
  date: dateSchema.optional(),
  notes: z.string().trim().optional(),
  status: z.enum(assessmentStatuses).optional(),
});
