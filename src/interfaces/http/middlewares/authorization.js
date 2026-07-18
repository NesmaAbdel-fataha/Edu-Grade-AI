import { ForbiddenError, UnauthorizedError } from '../../../core/errors/AppError.js';

/**
 * Authorization middleware validating that the authenticated user possesses the required role(s).
 * @param {...string} roles - The list of allowed roles (e.g. 'Admin', 'Teacher')
 * @returns {import('express').RequestHandler} Express middleware
 */
export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new UnauthorizedError('Please authenticate first'));
    }

    if (!roles.includes(req.user.role)) {
      return next(new ForbiddenError('You do not have permission to access this resource'));
    }

    next();
  };
};

export default authorize;
