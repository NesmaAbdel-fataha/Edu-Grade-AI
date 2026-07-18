import mongoose from 'mongoose';
import env from '../../config/environment.js';
import logger from '../logging/WinstonLogger.js';

export class MongoConnector {
  constructor() {
    this.uri = env.MONGO_URI;

    // Configure mongoose options
    mongoose.set('strictQuery', true);

    // Setup connection event listeners
    mongoose.connection.on('connected', () => {
      logger.info('🔌 MongoDB connected successfully.');
    });

    mongoose.connection.on('error', (err) => {
      logger.error('❌ MongoDB connection error:', err);
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('🔌 MongoDB connection disconnected.');
    });
  }

  async connect() {
    try {
      logger.info('🔌 Connecting to MongoDB...');
      await mongoose.connect(this.uri);
    } catch (error) {
      logger.error('❌ Failed to establish initial MongoDB connection:', error);
      // In a production-ready app, we throw to allow bootstrap to handle crash/retry
      throw error;
    }
  }

  async disconnect() {
    try {
      logger.info('🔌 Disconnecting from MongoDB...');
      await mongoose.disconnect();
    } catch (error) {
      logger.error('❌ Error during MongoDB disconnection:', error);
      throw error;
    }
  }
}

const mongoConnector = new MongoConnector();
export default mongoConnector;
