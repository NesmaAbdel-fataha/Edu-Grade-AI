import learningOutcomeService from '../../../services/LearningOutcomeService.js';

export class LearningOutcomeController {
  async create(req, res, next) { try { const outcome = await learningOutcomeService.createLearningOutcome(req.user, req.body); res.status(201).json({ status: 'success', data: { outcome } }); } catch (error) { next(error); } }
  async getById(req, res, next) { try { const outcome = await learningOutcomeService.getLearningOutcomeById(req.params.id, req.user); res.status(200).json({ status: 'success', data: { outcome } }); } catch (error) { next(error); } }
  async getAll(req, res, next) { try { const result = await learningOutcomeService.listLearningOutcomes(req.user, req.query); res.status(200).json({ status: 'success', data: result }); } catch (error) { next(error); } }
  async update(req, res, next) { try { const outcome = await learningOutcomeService.updateLearningOutcome(req.params.id, req.user, req.body); res.status(200).json({ status: 'success', data: { outcome } }); } catch (error) { next(error); } }
  async delete(req, res, next) { try { await learningOutcomeService.deleteLearningOutcome(req.params.id, req.user); res.status(200).json({ status: 'success', message: 'Learning outcome deleted successfully' }); } catch (error) { next(error); } }
}
const learningOutcomeController = new LearningOutcomeController();
export default learningOutcomeController;
