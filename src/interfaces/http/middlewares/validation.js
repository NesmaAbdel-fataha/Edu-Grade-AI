import { BadRequestError } from '../../../core/errors/AppError.js';

/**
 * Express middleware to validate request body using a Zod schema.
 * @param {import('zod').ZodSchema} schema - The Zod validation schema
 * @returns {import('express').RequestHandler} Middleware function
 */
export const validateRequest = (schema) => {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      // Map Zod validation errors to a consistent field-based structure
      const validationErrors = result.error.errors.map((err) => ({
        field: err.path.join('.'),
        message: err.message,
      }));

      return next(new BadRequestError('Validation Failed', validationErrors));
    }
    // Set parsed data back on request body
    req.body = result.data;
    next();
  };
};

export default validateRequest;
