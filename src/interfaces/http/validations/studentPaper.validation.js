import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const objectIdSchema = z.string().regex(objectIdRegex, 'Invalid MongoDB ObjectId');

const ocrStatuses = ['Pending', 'Processing', 'Completed', 'Failed'];
const correctionStatuses = ['Pending', 'In Progress', 'Completed'];
const reviewStatuses = ['Pending', 'Reviewed'];

export const createPaperSchema = z.object({
  student: objectIdSchema,
  assessment: objectIdSchema,
  uploadedImages: z.array(z.string().url('Invalid image URL')).optional().default([]),
});

export const updateWorkflowStatusSchema = z.object({
  ocrStatus: z.enum(ocrStatuses).optional(),
  correctionStatus: z.enum(correctionStatuses).optional(),
  teacherReviewStatus: z.enum(reviewStatuses).optional(),
});
