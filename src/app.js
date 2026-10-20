import express from 'express';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import compression from 'compression';
import env from './config/environment.js';
import logger from './infrastructure/logging/WinstonLogger.js';
import configureSecurity from './config/security.js';
import rateLimiter from './interfaces/http/middlewares/rateLimiter.js';
import apiRouter from './interfaces/http/routes/index.js';
import errorHandler from './interfaces/http/middlewares/errorHandler.js';
import path from 'path';
import { NotFoundError } from './core/errors/AppError.js';

const app = express();

// Trust proxy for rate limiter to extract correct client IPs when behind reverse proxies
app.set('trust proxy', 1);

// Pipe morgan HTTP logs through Winston logger
const morganFormat = env.NODE_ENV === 'production' ? 'combined' : 'dev';
const morganStream = {
  write: (message) => logger.info(`[HTTP] ${message.trim()}`),
};
app.use(morgan(morganFormat, { stream: morganStream }));

// Configure CORS and Helmet
configureSecurity(app);

// Compress all HTTP responses
app.use(compression());

// Serve uploaded files statically with cross-origin access
app.use(
  '/uploads',
  (req, res, next) => {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    next();
  },
  express.static(path.join(process.cwd(), 'uploads'))
);

// Parse JSON and URL-encoded body data
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// Apply rate limiting to all requests
app.use(rateLimiter);

// Mount Health Check endpoint at root level
app.get('/health', (req, res, next) => apiRouter(req, res, next));

// Mount API routes under /api/v1 version namespace
app.use('/api/v1', apiRouter);

// Catch-all for undefined routes
app.all('*', (req, res, next) => {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
});

// Global Error Handler Middleware (must be registered last)
app.use(errorHandler);

export default app;
