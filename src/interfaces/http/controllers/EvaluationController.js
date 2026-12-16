import service from '../../../services/EvaluationService.js';

function getResponseLanguage(request) {
  const language = request.get('Accept-Language')?.split(',')[0]?.split('-')[0]?.toLowerCase();
  return language === 'ar' ? 'ar' : 'en';
}

export class EvaluationController {
  async request(req, res, next) { try { const evaluation = await service.requestEvaluation(req.user, req.params.structuredQuestionAnswerId, getResponseLanguage(req)); res.status(201).json({ status: 'success', data: { evaluation } }); } catch (error) { next(error); } }
  async evaluateAll(req, res, next) { try { const result = await service.evaluateAllForStudentPaper(req.user, req.params.studentPaperId, getResponseLanguage(req)); res.json({ status: 'success', data: result }); } catch (error) { next(error); } }
  async list(req, res, next) { try { const evaluations = await service.listEvaluations(req.user, req.params.structuredQuestionAnswerId); res.json({ status: 'success', data: { evaluations } }); } catch (error) { next(error); } }
  async current(req, res, next) { try { const evaluation = await service.getCurrentEvaluation(req.user, req.params.structuredQuestionAnswerId); res.json({ status: 'success', data: { evaluation } }); } catch (error) { next(error); } }
  async get(req, res, next) { try { const evaluation = await service.getEvaluation(req.params.id, req.user); res.json({ status: 'success', data: { evaluation } }); } catch (error) { next(error); } }
  async retry(req, res, next) { try { const evaluation = await service.retryEvaluation(req.user, req.params.id, getResponseLanguage(req)); res.status(201).json({ status: 'success', data: { evaluation } }); } catch (error) { next(error); } }
  async approve(req, res, next) { try { const evaluation = await service.approve(req.user, req.params.id); res.json({ status: 'success', data: { evaluation } }); } catch (error) { next(error); } }
  async reject(req, res, next) { try { const evaluation = await service.reject(req.user, req.params.id); res.json({ status: 'success', data: { evaluation } }); } catch (error) { next(error); } }
  async override(req, res, next) { try { const evaluation = await service.override(req.user, req.params.id, req.body); res.json({ status: 'success', data: { evaluation } }); } catch (error) { next(error); } }
  async assessmentSummary(req, res, next) { try { const papers = await service.getAssessmentEvaluationSummary(req.user, req.params.assessmentId); res.json({ status: 'success', data: { papers } }); } catch (error) { next(error); } }
  async apply(req, res, next) { try { const result = await service.applyApprovedEvaluations(req.user, req.params.studentPaperId); res.json({ status: 'success', data: result }); } catch (error) { next(error); } }
}
export default new EvaluationController();
