import resultService from '../../../services/StudentLearningOutcomeResultService.js';

export class StudentLearningOutcomeResultController {
  async create(req, res, next) { try { const result = await resultService.createResult(req.user, req.body); res.status(201).json({ status: 'success', data: { result } }); } catch (error) { next(error); } }
  async getById(req, res, next) { try { const result = await resultService.getResultById(req.params.id, req.user); res.status(200).json({ status: 'success', data: { result } }); } catch (error) { next(error); } }
  async getAll(req, res, next) { try { const result = await resultService.listResults(req.user, req.query); res.status(200).json({ status: 'success', data: result }); } catch (error) { next(error); } }
  async getByStudent(req, res, next) { try { const result = await resultService.listResults(req.user, { ...req.query, studentId: req.params.studentId }); res.status(200).json({ status: 'success', data: result }); } catch (error) { next(error); } }
  async getByAssessment(req, res, next) { try { const result = await resultService.listResults(req.user, { ...req.query, assessmentId: req.params.assessmentId }); res.status(200).json({ status: 'success', data: result }); } catch (error) { next(error); } }
  async update(req, res, next) { try { const result = await resultService.updateResult(req.params.id, req.user, req.body); res.status(200).json({ status: 'success', data: { result } }); } catch (error) { next(error); } }
  async delete(req, res, next) { try { await resultService.deleteResult(req.params.id, req.user); res.status(200).json({ status: 'success', message: 'Student learning outcome result deleted successfully' }); } catch (error) { next(error); } }
  async studentMastery(req, res, next) { try { const result = await resultService.getStudentMastery(req.params.studentId, req.user); res.status(200).json({ status: 'success', data: result }); } catch (error) { next(error); } }
  async classMastery(req, res, next) { try { const result = await resultService.getClassMastery(req.params.classId, req.user); res.status(200).json({ status: 'success', data: result }); } catch (error) { next(error); } }
  async assessmentPerformance(req, res, next) { try { const result = await resultService.getAssessmentOutcomePerformance(req.params.assessmentId, req.user, req.query.learningOutcomeId); res.status(200).json({ status: 'success', data: result }); } catch (error) { next(error); } }
  async learningGaps(req, res, next) { try { const threshold = req.query.threshold === undefined ? undefined : Number(req.query.threshold); const result = await resultService.getLearningGaps(req.params.studentId, req.user, threshold); res.status(200).json({ status: 'success', data: result }); } catch (error) { next(error); } }
}
const studentLearningOutcomeResultController = new StudentLearningOutcomeResultController();
export default studentLearningOutcomeResultController;
