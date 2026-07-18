import mongoose from 'mongoose';
import env from '../../config/environment.js';
import logger from '../logging/WinstonLogger.js';

export class MongoConnector {
  constructor() {
    this.uri = env.MONGO_URI;

    // Configure global mongoose settings
    mongoose.set('strictQuery', true);

    // Connection Events
    mongoose.connection.on('connecting', () => {
      logger.info('🔌 MongoDB: Connecting to database...');
    });

    mongoose.connection.on('connected', () => {
      logger.info('🔌 MongoDB: Connected successfully.');
    });

    mongoose.connection.on('error', (err) => {
      logger.error('❌ MongoDB: Connection error occurred:', err);
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('🔌 MongoDB: Connection disconnected.');
    });

    mongoose.connection.on('reconnected', () => {
      logger.info('🔌 MongoDB: Connection successfully reestablished.');
    });

    mongoose.connection.on('disconnecting', () => {
      logger.info('🔌 MongoDB: Connection is disconnecting...');
    });
  }

  /**
   * Connect to the MongoDB database.
   */
  async connect() {
    // Optimal production configuration options
    const options = {
      serverSelectionTimeoutMS: 5000, // Timeout fast in dev/test if MongoDB is down
      socketTimeoutMS: 45000,         // Sockets close after 45s of inactivity
      maxPoolSize: 10,                // Up to 10 connections in pool
      minPoolSize: 2,                 // Keep at least 2 connections active
      family: 4,                      // Force IPv4 resolve
    };

    try {
      logger.info('🔌 MongoDB: Initializing database connection...');
      await mongoose.connect(this.uri, options);
    } catch (error) {
      logger.error('❌ MongoDB: Failed to establish initial connection:', error);
      throw error;
    }
  }

  /**
   * Disconnect from the MongoDB database.
   */
  async disconnect() {
    try {
      logger.info('🔌 MongoDB: Terminating connection...');
      await mongoose.disconnect();
    } catch (error) {
      logger.error('❌ MongoDB: Error occurred during disconnect:', error);
      throw error;
    }
  }

  /**
   * Returns the current database connection health status.
   * @returns {object} Health details
   */
  healthStatus() {
    const states = {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting',
      3: 'disconnecting',
    };

    const readyState = mongoose.connection.readyState;
    const isConnected = readyState === 1;

    return {
      status: states[readyState] || 'unknown',
      connected: isConnected,
      host: isConnected ? mongoose.connection.host : null,
      port: isConnected ? mongoose.connection.port : null,
      name: isConnected ? mongoose.connection.name : null,
    };
  }
}

const mongoConnector = new MongoConnector();
export default mongoConnector;
