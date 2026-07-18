import env from '../../../config/environment.js';
import logger from '../../../infrastructure/logging/WinstonLogger.js';
import { HttpStatusCodes, ErrorTypes } from '../../../core/errors/errorTypes.js';

export const errorHandler = (err, req, res, next) => {
  err.statusCode = err.statusCode || HttpStatusCodes.INTERNAL_SERVER_ERROR;
  err.status = err.status || 'error';
  err.type = err.type || ErrorTypes.INTERNAL_SERVER_ERROR;

  // Log the error
  if (err.statusCode >= 500 || !err.isOperational) {
    logger.error('💥 Unexpected Server Error:', err);
  } else {
    logger.warn(`⚠️ Operational Client Error (${err.type}): ${err.message}`, {
      path: req.originalUrl,
      method: req.method,
      statusCode: err.statusCode,
    });
  }

  // Development Response
  if (env.NODE_ENV === 'development') {
    return res.status(err.statusCode).json({
      status: err.status,
      type: err.type,
      message: err.message,
      errors: err.errors,
      stack: err.stack,
      error: err,
    });
  }

  // Production Response
  if (err.isOperational) {
    return res.status(err.statusCode).json({
      status: err.status,
      type: err.type,
      message: err.message,
      ...(err.errors && { errors: err.errors }),
    });
  }

  // Non-operational (e.g. library crash) - hide details in production
  return res.status(HttpStatusCodes.INTERNAL_SERVER_ERROR).json({
    status: 'error',
    type: ErrorTypes.INTERNAL_SERVER_ERROR,
    message: 'An unexpected error occurred. Please try again later.',
  });
};

export default errorHandler;
