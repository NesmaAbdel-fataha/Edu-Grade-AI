import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const objectIdSchema = z.string().regex(objectIdRegex, 'Invalid MongoDB ObjectId');
const dateSchema = z.preprocess((value) => {
  if (typeof value === 'string') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? undefined : parsed;
  }
  return value;
}, z.date({ invalid_type_error: 'Invalid date format' }));

const withDateRange = (scope) => z.object({
  ...scope,
  startDate: dateSchema.optional(),
  endDate: dateSchema.optional(),
}).refine(({ startDate, endDate }) => !startDate || !endDate || startDate <= endDate, {
  message: 'startDate must be before or equal to endDate',
  path: ['endDate'],
});

export const classPerformanceReportSchema = withDateRange({ class: objectIdSchema });
export const studentProgressReportSchema = withDateRange({ student: objectIdSchema });
export const assessmentSummaryReportSchema = z.object({ assessment: objectIdSchema });
