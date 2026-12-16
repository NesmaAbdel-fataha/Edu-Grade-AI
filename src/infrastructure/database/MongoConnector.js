import mongoose from 'mongoose';
import env from '../../config/environment.js';
import logger from '../logging/WinstonLogger.js';
import Grade from './models/Grade.js';
import StudentPaper from './models/StudentPaper.js';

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
    // Serverless: a warm invocation already holds a live connection, so reuse it
    // instead of opening (and re-running the migrations against) a new one.
    if (mongoose.connection.readyState === 1) return;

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
      await this.migrateGradeIndex();
      await this.migrateStudentPaperIndex();
    } catch (error) {
      logger.error('❌ MongoDB: Failed to establish initial connection:', error);
      throw error;
    }
  }

  /**
   * Replaces only the legacy Grade compound index, which blocked re-grading after
   * soft deletion, with the active-record partial unique index.
   */
  async migrateGradeIndex() {
    const indexes = await Grade.collection.indexes();
    const legacyIndex = indexes.find((index) =>
      index.name === 'student_1_assessment_1' &&
      index.unique === true &&
      index.partialFilterExpression === undefined
    );

    if (legacyIndex) {
      await Grade.collection.dropIndex(legacyIndex.name);
      logger.info('Migrated legacy Grade student/assessment unique index to soft-delete-compatible index.');
    }

    await Grade.collection.createIndex(
      { student: 1, assessment: 1 },
      { name: 'grade_active_student_assessment_unique', unique: true, partialFilterExpression: { isDeleted: false } }
    );
  }

  /** Replaces only the legacy StudentPaper unique index so soft-deleted papers
   * do not prevent a later, active re-submission. */
  async migrateStudentPaperIndex() {
    const indexes = await StudentPaper.collection.indexes();
    const activeIndex = indexes.find((index) => index.key.student === 1 && index.key.assessment === 1 && index.unique === true && index.partialFilterExpression?.isDeleted === false);
    if (activeIndex) return;
    const legacyIndex = indexes.find((index) => index.name === 'student_1_assessment_1' && index.unique === true && index.partialFilterExpression === undefined);
    if (legacyIndex) {
      await StudentPaper.collection.dropIndex(legacyIndex.name);
      logger.info('Migrated legacy StudentPaper student/assessment unique index to soft-delete-compatible index.');
    }
    await StudentPaper.collection.createIndex(
      { student: 1, assessment: 1 },
      { name: 'student_paper_active_student_assessment_unique', unique: true, partialFilterExpression: { isDeleted: false } }
    );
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
