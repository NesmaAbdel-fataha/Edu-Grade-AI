import winston from 'winston';
import LoggerInterface from '../../core/interfaces/LoggerInterface.js';
import env from '../../config/environment.js';

const { createLogger, format, transports } = winston;
const { combine, timestamp, printf, colorize, json, errors } = format;

// Custom console format for development
const devLogFormat = printf(({ level, message, timestamp, stack, ...metadata }) => {
  let log = `${timestamp} [${level}]: ${message}`;
  if (stack) {
    log += `\nStack: ${stack}`;
  }
  if (Object.keys(metadata).length > 0) {
    log += `\nMeta: ${JSON.stringify(metadata, null, 2)}`;
  }
  return log;
});

export class WinstonLogger extends LoggerInterface {
  constructor() {
    super();

    const isProduction = env.NODE_ENV === 'production';

    this.logger = createLogger({
      level: isProduction ? 'info' : 'debug',
      format: combine(
        timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        errors({ stack: true }), // capture stack traces
        isProduction ? json() : combine(colorize(), devLogFormat)
      ),
      transports: [
        new transports.Console({
          silent: env.NODE_ENV === 'test',
        }),
      ],
    });
  }

  info(message, meta = {}) {
    this.logger.info(message, meta);
  }

  warn(message, meta = {}) {
    this.logger.warn(message, meta);
  }

  error(message, meta = {}) {
    if (message instanceof Error) {
      this.logger.error(message.message, { stack: message.stack, ...meta });
    } else {
      this.logger.error(message, meta);
    }
  }

  debug(message, meta = {}) {
    this.logger.debug(message, meta);
  }
}

// Export singleton instance
const logger = new WinstonLogger();
export default logger;
