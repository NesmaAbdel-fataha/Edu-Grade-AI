import { Router } from 'express';
import mongoose from 'mongoose';
import authRouter from './auth.routes.js';
import classRouter from './class.routes.js';
import studentRouter from './student.routes.js';
import assessmentRouter from './assessment.routes.js';
import studentPaperRouter from './studentPaper.routes.js';
import gradeRouter from './grade.routes.js';
import reportRouter from './report.routes.js';
import learningOutcomeRouter from './learningOutcome.routes.js';
import assessmentLearningOutcomeRouter from './assessmentLearningOutcome.routes.js';
import studentLearningOutcomeResultRouter from './studentLearningOutcomeResult.routes.js';
import structuredQuestionAnswerRouter from './structuredQuestionAnswer.routes.js';
import assessmentQuestionRouter from './assessmentQuestion.routes.js';
import evaluationRouter from './evaluation.routes.js';

const router = Router();

// Mount authentication routes
router.use('/auth', authRouter);

// Mount class, student, assessment, and student-paper routes
router.use('/classes', classRouter);
router.use('/students', studentRouter);
router.use('/assessments', assessmentRouter);
router.use('/student-papers', studentPaperRouter);
router.use('/grades', gradeRouter);
router.use('/reports', reportRouter);
router.use('/learning-outcomes', learningOutcomeRouter);
router.use('/', assessmentLearningOutcomeRouter);
router.use('/', studentLearningOutcomeResultRouter);
router.use('/structured-question-answers', structuredQuestionAnswerRouter);
router.use('/assessment-questions', assessmentQuestionRouter);
router.use('/', evaluationRouter);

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
