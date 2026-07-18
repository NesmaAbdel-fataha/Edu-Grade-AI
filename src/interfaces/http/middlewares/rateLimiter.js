import rateLimit from 'express-rate-limit';
import env from '../../../config/environment.js';
import { TooManyRequestsError } from '../../../core/errors/AppError.js';

export const rateLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX,
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  handler: (req, res, next) => {
    next(new TooManyRequestsError());
  },
});

export default rateLimiter;
