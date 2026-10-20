import reportService from '../../../services/ReportService.js';

export class ReportController {
  async generateClassPerformance(req, res, next) {
    try {
      const report = await reportService.generateClassPerformance(req.user, req.body);
      res.status(201).json({ status: 'success', data: { report } });
    } catch (error) { next(error); }
  }

  async generateStudentProgress(req, res, next) {
    try {
      const report = await reportService.generateStudentProgress(req.user, req.body);
      res.status(201).json({ status: 'success', data: { report } });
    } catch (error) { next(error); }
  }

  async generateAssessmentSummary(req, res, next) {
    try {
      const report = await reportService.generateAssessmentSummary(req.user, req.body);
      res.status(201).json({ status: 'success', data: { report } });
    } catch (error) { next(error); }
  }

  async getAll(req, res, next) {
    try {
      const result = await reportService.getReports(req.user, req.query);
      res.status(200).json({ status: 'success', data: result });
    } catch (error) { next(error); }
  }

  async getById(req, res, next) {
    try {
      const report = await reportService.getReport(req.params.id, req.user);
      res.status(200).json({ status: 'success', data: { report } });
    } catch (error) { next(error); }
  }
}

const reportController = new ReportController();
export default reportController;
