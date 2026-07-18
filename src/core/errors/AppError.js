import { HttpStatusCodes, ErrorTypes } from './errorTypes.js';

export class AppError extends Error {
  constructor(message, statusCode = HttpStatusCodes.INTERNAL_SERVER_ERROR, type = ErrorTypes.INTERNAL_SERVER_ERROR, errors = null) {
    super(message);
    this.statusCode = statusCode;
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
    this.type = type;
    this.errors = errors;
    this.isOperational = true; // Identifies anticipated operational errors vs unexpected program bugs

    Error.captureStackTrace(this, this.constructor);
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Bad Request', errors = null) {
    super(message, HttpStatusCodes.BAD_REQUEST, ErrorTypes.BAD_REQUEST, errors);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized') {
    super(message, HttpStatusCodes.UNAUTHORIZED, ErrorTypes.UNAUTHORIZED);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden') {
    super(message, HttpStatusCodes.FORBIDDEN, ErrorTypes.FORBIDDEN);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource Not Found') {
    super(message, HttpStatusCodes.NOT_FOUND, ErrorTypes.NOT_FOUND);
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Conflict') {
    super(message, HttpStatusCodes.CONFLICT, ErrorTypes.CONFLICT);
  }
}

export class UnprocessableEntityError extends AppError {
  constructor(message = 'Unprocessable Entity', errors = null) {
    super(message, HttpStatusCodes.UNPROCESSABLE_ENTITY, ErrorTypes.UNPROCESSABLE_ENTITY, errors);
  }
}

export class TooManyRequestsError extends AppError {
  constructor(message = 'Too many requests, please try again later.') {
    super(message, HttpStatusCodes.TOO_MANY_REQUESTS, ErrorTypes.TOO_MANY_REQUESTS);
  }
}
