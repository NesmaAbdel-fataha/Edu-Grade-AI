import cors from 'cors';
import helmet from 'helmet';
import env from './environment.js';

/**
 * Configures CORS and Helmet security middleware.
 * @param {import('express').Express} app - Express app instance
 */
export const configureSecurity = (app) => {
  // Helmet defaults help protect against common web vulnerabilities by setting HTTP headers correctly
  app.use(helmet());

  // Setup CORS options
  const corsOptions = {
    origin: env.CORS_ORIGIN === '*' ? '*' : env.CORS_ORIGIN.split(','),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    // Browsers block credential requests when origin is wildcard
    credentials: env.CORS_ORIGIN !== '*',
    maxAge: 86400, // Cache preflight requests for 24 hours
  };

  app.use(cors(corsOptions));
};

export default configureSecurity;
