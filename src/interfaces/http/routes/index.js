import { Router } from 'express';
import mongoose from 'mongoose';

const router = Router();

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
