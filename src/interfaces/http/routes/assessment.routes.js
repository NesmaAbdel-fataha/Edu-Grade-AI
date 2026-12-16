import { Router } from 'express';
import assessmentController from '../controllers/AssessmentController.js';
import authenticate from '../middlewares/auth.js';
import validateRequest from '../middlewares/validation.js';
import { createAssessmentSchema, updateAssessmentSchema } from '../validations/assessment.validation.js';
import gradeController from '../controllers/GradeController.js';
import { uploadAssessmentExamPaper } from '../middlewares/assessmentExamPaperUpload.js';
import { updateExamPaperQuestionsSchema } from '../validations/assessmentExamPaper.validation.js';
import answerKeyController from '../controllers/AssessmentAnswerKeyController.js';
import { uploadAssessmentAnswerKey } from '../middlewares/assessmentAnswerKeyUpload.js';

const router = Router();

// Require authentication for all assessment routes
router.use(authenticate);

router.post('/', validateRequest(createAssessmentSchema), assessmentController.create);
router.get('/', assessmentController.getAll);
router.get('/:id', assessmentController.getById);
router.put('/:id', validateRequest(updateAssessmentSchema), assessmentController.update);
router.delete('/:id', assessmentController.delete);

router.post('/:id/publish', assessmentController.publish);
router.post('/:id/close', assessmentController.close);

// Direct-to-storage upload: the browser PUTs the file to a signed URL, then confirms.
// Kept alongside the multipart route because clients cached before the port still
// call this path, and it is the only way past the serverless request-body limit.
router.post('/:id/exam-papers/direct-upload-url', assessmentController.getExamPaperDirectUploadUrl);
router.post('/:id/exam-papers/confirm-direct-upload', assessmentController.confirmExamPaperDirectUpload);
router.post('/:id/exam-papers', uploadAssessmentExamPaper, assessmentController.uploadExamPaper);
router.get('/:id/exam-papers/latest', assessmentController.getLatestExamPaper);
router.get('/:id/exam-papers/:examPaperId/file', assessmentController.downloadExamPaper);
router.delete('/:id/exam-papers/:examPaperId', assessmentController.deleteExamPaper);
router.post('/:id/exam-papers/:examPaperId/ocr', assessmentController.processExamPaperOCR);
router.put(
  '/:id/exam-papers/:examPaperId/questions',
  validateRequest(updateExamPaperQuestionsSchema),
  assessmentController.updateExamPaperQuestions
);
router.post('/:id/exam-papers/:examPaperId/confirm', assessmentController.confirmExamPaperQuestions);

router.post('/:id/answer-keys/direct-upload-url', answerKeyController.getDirectUploadUrl);
router.post('/:id/answer-keys/confirm-direct-upload', answerKeyController.confirmDirectUpload);
router.post('/:id/answer-keys', uploadAssessmentAnswerKey, answerKeyController.upload);
router.get('/:id/answer-keys/latest', answerKeyController.getLatest);
router.get('/:id/answer-keys/:answerKeyId/file', answerKeyController.download);
router.delete('/:id/answer-keys/:answerKeyId', answerKeyController.deleteKey);
router.post('/:id/answer-keys/:answerKeyId/ocr', answerKeyController.processOCR);
router.put('/:id/answer-keys/:answerKeyId/answers', answerKeyController.updateDraft);
router.post('/:id/answer-keys/:answerKeyId/approve', answerKeyController.approve);

// Nested route for retrieving student papers belonging to an assessment
import studentPaperController from '../controllers/StudentPaperController.js';
router.get('/:assessmentId/student-papers', studentPaperController.getByAssessment);
router.get('/:assessmentId/grades', gradeController.getByAssessment);

export default router;
