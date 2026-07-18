/**
 * Abstract class representing the Logger Interface.
 * Adheres to Dependency Inversion Principle (DIP).
 */
export class LoggerInterface {
  info(message, meta) {
    throw new Error('Method "info(message, meta)" must be implemented.');
  }

  warn(message, meta) {
    throw new Error('Method "warn(message, meta)" must be implemented.');
  }

  error(message, meta) {
    throw new Error('Method "error(message, meta)" must be implemented.');
  }

  debug(message, meta) {
    throw new Error('Method "debug(message, meta)" must be implemented.');
  }
}

export default LoggerInterface;
