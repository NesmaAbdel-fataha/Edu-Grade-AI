import { Router } from 'express';
import mongoose from 'mongoose';
import authRouter from './auth.routes.js';
import classRouter from './class.routes.js';
import studentRouter from './student.routes.js';

const router = Router();

// Mount authentication routes
router.use('/auth', authRouter);

// Mount class and student routes
router.use('/classes', classRouter);
router.use('/students', studentRouter);

/**
 * @route GET /health
 * @desc System health check endpoint
 */
router.get('/health', (req, res) => {
  const dbStatus = mongoose.connection.readyState;
  const dbStates = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };

  res.status(200).json({
    status: 'success',
    timestamp: new Date().toISOString(),
    uptime: `${Math.floor(process.uptime())}s`,
    environment: process.env.NODE_ENV || 'development',
    services: {
      database: dbStates[dbStatus] || 'unknown',
    },
  });
});

export default router;
