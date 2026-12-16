function reportFailure(res, error, logger) {
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? String(error.stack || '') : '';
  try {
    logger?.error('Serverless handler failed:', error);
  } catch {
    // fall through to console
  }
  console.error('Serverless handler failed:', message, stack);

  const body = {
    status: 'error',
    message: 'Service temporarily unavailable',
  };
  // Previews surface the reason so a failed deploy is diagnosable; production stays quiet.
  if (process.env.VERCEL_ENV !== 'production') {
    body.diagnostic = { message, stack: stack.split('\n').slice(0, 8) };
  }
  return res.status(500).json(body);
}

// Vercel serverless entry point for the Express API.
// vercel.json rewrites /api/(.*) and /health here, and everything else to the
// built SPA, so the frontend and the API are served from the same origin.
// Modules load lazily so a load-time failure is reported instead of crashing the
// whole invocation with an opaque FUNCTION_INVOCATION_FAILED.
export default async function handler(req, res) {
  let app;
  let mongoConnector;
  let logger;

  try {
    [{ default: app }, { default: mongoConnector }, { default: logger }] = await Promise.all([
      import('../src/app.js'),
      import('../src/infrastructure/database/MongoConnector.js'),
      import('../src/infrastructure/logging/WinstonLogger.js'),
    ]);
  } catch (error) {
    return reportFailure(res, error, null);
  }

  try {
    await mongoConnector.connect();
  } catch (dbError) {
    try {
      logger.error('Database connection failed in serverless handler:', dbError);
    } catch {
      console.error('Database connection failed in serverless handler:', dbError);
    }

    const requestPath = new URL(req.url || '/', 'http://localhost').pathname;
    const isHealthCheck =
      requestPath === '/health' || requestPath === '/api/v1/health';

    // Let Express report the actual database status.
    if (isHealthCheck) {
      try {
        return app(req, res);
      } catch (error) {
        return reportFailure(res, error, logger);
      }
    }

    // Do not process database-dependent API requests without a connection.
    return res.status(503).json({
      status: 'error',
      message: 'Service temporarily unavailable',
    });
  }

  try {
    return app(req, res);
  } catch (error) {
    return reportFailure(res, error, logger);
  }
}
