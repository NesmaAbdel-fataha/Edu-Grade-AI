import { z } from 'zod';

// MongoDB ObjectId validator
const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const objectIdSchema = z.string().regex(objectIdRegex, 'Invalid MongoDB ObjectId');

export const addStudentSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required'),
  lastName: z.string().trim().min(1, 'Last name is required'),
  rollNumber: z.union([z.string(), z.number()]).transform((val) => val.toString().trim()).refine((val) => val.length > 0, 'Roll number is required'),
  class: objectIdSchema,
  guardianName: z.string().trim().optional().default(''),
  guardianPhone: z.string().trim().optional().default(''),
  notes: z.string().trim().optional().default(''),
});

export const updateStudentSchema = z.object({
  firstName: z.string().trim().min(1, 'First name cannot be empty').optional(),
  lastName: z.string().trim().min(1, 'Last name cannot be empty').optional(),
  rollNumber: z.union([z.string(), z.number()]).transform((val) => val.toString().trim()).refine((val) => val.length > 0, 'Roll number cannot be empty').optional(),
  class: objectIdSchema.optional(),
  guardianName: z.string().trim().optional(),
  guardianPhone: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  isActive: z.boolean().optional(),
});
