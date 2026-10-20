import assessmentLearningOutcomeService from '../../../services/AssessmentLearningOutcomeService.js';

export class AssessmentLearningOutcomeController {
  async create(req, res, next) { try { const mapping = await assessmentLearningOutcomeService.mapOutcomeToAssessment(req.user, req.params.assessmentId, req.body); res.status(201).json({ status: 'success', data: { mapping } }); } catch (error) { next(error); } }
  async getByAssessment(req, res, next) { try { const result = await assessmentLearningOutcomeService.getAssessmentOutcomes(req.user, req.params.assessmentId); res.status(200).json({ status: 'success', data: result }); } catch (error) { next(error); } }
  async getByOutcome(req, res, next) { try { const mappings = await assessmentLearningOutcomeService.getOutcomeAssessments(req.user, req.params.learningOutcomeId); res.status(200).json({ status: 'success', data: { mappings } }); } catch (error) { next(error); } }
  async update(req, res, next) { try { const mapping = await assessmentLearningOutcomeService.updateAssessmentOutcome(req.params.id, req.user, req.body); res.status(200).json({ status: 'success', data: { mapping } }); } catch (error) { next(error); } }
  async delete(req, res, next) { try { await assessmentLearningOutcomeService.deleteAssessmentOutcome(req.params.id, req.user); res.status(200).json({ status: 'success', message: 'Assessment learning outcome mapping deleted successfully' }); } catch (error) { next(error); } }
}
const assessmentLearningOutcomeController = new AssessmentLearningOutcomeController();
export default assessmentLearningOutcomeController;
