import app from '../src/app.js';
import mongoConnector from '../src/infrastructure/database/MongoConnector.js';
import logger from '../src/infrastructure/logging/WinstonLogger.js';

// Vercel serverless entry point for the Express API.
// vercel.json rewrites /api/(.*) and /health here, and everything else to the
// built SPA, so the frontend and the API are served from the same origin.
export default async function handler(req, res) {
  try {
    await mongoConnector.connect();
  } catch (dbError) {
    logger.error('Database connection failed in serverless handler:', dbError);

    const requestPath = new URL(req.url || '/', 'http://localhost').pathname;
    const isHealthCheck =
      requestPath === '/health' || requestPath === '/api/v1/health';

    // Let Express report the actual database status.
    if (isHealthCheck) {
      return app(req, res);
    }

    // Do not process database-dependent API requests without a connection.
    return res.status(503).json({
      status: 'error',
      message: 'Service temporarily unavailable',
    });
  }

  return app(req, res);
}
