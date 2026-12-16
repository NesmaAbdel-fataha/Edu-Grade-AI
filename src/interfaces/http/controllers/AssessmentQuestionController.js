import service from '../../../services/AssessmentQuestionService.js';

export class AssessmentQuestionController {
  async create(req, res, next) { try { const question = await service.create(req.user, req.body); res.status(201).json({ status: 'success', data: { question } }); } catch (error) { next(error); } }
  async get(req, res, next) { try { const question = await service.get(req.params.id, req.user); res.json({ status: 'success', data: { question } }); } catch (error) { next(error); } }
  async list(req, res, next) { try { const questions = await service.list(req.params.assessmentId, req.user); res.json({ status: 'success', data: { questions } }); } catch (error) { next(error); } }
  async update(req, res, next) { try { const question = await service.update(req.params.id, req.user, req.body); res.json({ status: 'success', data: { question } }); } catch (error) { next(error); } }
  async reorder(req, res, next) { try { const questions = await service.reorder(req.user, req.body.assessmentId, req.body.questionIds); res.json({ status: 'success', data: { questions } }); } catch (error) { next(error); } }
  async delete(req, res, next) { try { await service.delete(req.params.id, req.user); res.json({ status: 'success', message: 'Assessment question deleted successfully' }); } catch (error) { next(error); } }
}
export default new AssessmentQuestionController();
