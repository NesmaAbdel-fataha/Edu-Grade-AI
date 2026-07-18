import { z } from 'zod';

export const createClassSchema = z.object({
  name: z.string().trim().min(1, 'Class name is required'),
  subject: z.string().trim().min(1, 'Subject is required'),
  academicYear: z.string().trim().min(1, 'Academic year is required'),
  gradeLevel: z.string().trim().min(1, 'Grade level is required'),
  semester: z.string().trim().min(1, 'Semester is required'),
});

export const updateClassSchema = z.object({
  name: z.string().trim().min(1, 'Class name cannot be empty').optional(),
  subject: z.string().trim().min(1, 'Subject cannot be empty').optional(),
  academicYear: z.string().trim().min(1, 'Academic year cannot be empty').optional(),
  gradeLevel: z.string().trim().min(1, 'Grade level cannot be empty').optional(),
  semester: z.string().trim().min(1, 'Semester cannot be empty').optional(),
  isActive: z.boolean().optional(),
});
