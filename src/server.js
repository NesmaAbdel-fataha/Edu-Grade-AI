import app from './app.js';
import env from './config/environment.js';
import logger from './infrastructure/logging/WinstonLogger.js';
import mongoConnector from './infrastructure/database/MongoConnector.js';

let server;

// Handle uncaught exceptions (fail-fast for synchronous bugs)
process.on('uncaughtException', (error) => {
  logger.error('💥 UNCAUGHT EXCEPTION! Shutting down immediately...', error);
  process.exit(1);
});

/**
 * Bootstrap and start the Express server.
 */
async function bootstrap() {
  try {
    // Attempt database connection
    try {
      await mongoConnector.connect();
    } catch (dbError) {
      logger.error('⚠️ Database connection failed. Server will continue starting without DB connectivity.', dbError);
    }

    const port = env.PORT;
    server = app.listen(port, () => {
      logger.info(`🚀 Server running in [${env.NODE_ENV}] mode on port [${port}]`);
    });

    // Handle asynchronous unhandled promise rejections
    process.on('unhandledRejection', (reason) => {
      logger.error('💥 UNHANDLED REJECTION! Triggering graceful shutdown...', {
        reason: reason instanceof Error ? reason.message : reason,
        stack: reason instanceof Error ? reason.stack : undefined,
      });
      gracefulShutdown('unhandledRejection');
    });

  } catch (error) {
    logger.error('💥 Application boot failed:', error);
    process.exit(1);
  }
}

/**
 * Perform a clean, graceful shutdown of all services.
 * @param {string} signal - Triggering signal or event
 */
async function gracefulShutdown(signal) {
  logger.warn(`💡 Received shutdown signal: ${signal}. Commencing graceful exit...`);

  // Close HTTP Server first to stop accepting new requests
  if (server) {
    logger.info('💡 Closing HTTP server...');
    server.close(async (err) => {
      if (err) {
        logger.error('❌ Error during HTTP server close:', err);
      } else {
        logger.info('💡 HTTP server closed successfully.');
      }

      // Close database connection
      try {
        await mongoConnector.disconnect();
      } catch (dbErr) {
        logger.error('❌ Error during MongoDB disconnect:', dbErr);
      }

      logger.info('👋 Graceful shutdown complete. Exiting process.');
      process.exit(err ? 1 : 0);
    });
  } else {
    try {
      await mongoConnector.disconnect();
    } catch (dbErr) {
      logger.error('❌ Error during MongoDB disconnect:', dbErr);
    }
    logger.info('👋 Graceful shutdown complete. Exiting process.');
    process.exit(0);
  }
}

// Listen for OS termination/interrupt signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

bootstrap();
