import gradeService from '../../../services/GradeService.js';

export class GradeController {
  async create(req, res, next) {
    try {
      const grade = await gradeService.createGrade(req.user, req.body);
      res.status(201).json({ status: 'success', data: { grade } });
    } catch (error) { next(error); }
  }

  async getAll(req, res, next) {
    try {
      const result = await gradeService.searchGrades(req.user, req.query);
      res.status(200).json({ status: 'success', data: result });
    } catch (error) { next(error); }
  }

  async getById(req, res, next) {
    try {
      const grade = await gradeService.getGrade(req.params.id, req.user);
      res.status(200).json({ status: 'success', data: { grade } });
    } catch (error) { next(error); }
  }

  async update(req, res, next) {
    try {
      const grade = await gradeService.updateGrade(req.params.id, req.user, req.body);
      res.status(200).json({ status: 'success', data: { grade } });
    } catch (error) { next(error); }
  }

  async delete(req, res, next) {
    try {
      await gradeService.deleteGrade(req.params.id, req.user);
      res.status(200).json({ status: 'success', message: 'Grade deleted successfully' });
    } catch (error) { next(error); }
  }

  async getByAssessment(req, res, next) {
    try {
      const result = await gradeService.getAssessmentGrades(req.params.assessmentId, req.user, req.query);
      res.status(200).json({ status: 'success', data: result });
    } catch (error) { next(error); }
  }

  async getByStudent(req, res, next) {
    try {
      const result = await gradeService.getStudentGrades(req.params.studentId, req.user, req.query);
      res.status(200).json({ status: 'success', data: result });
    } catch (error) { next(error); }
  }
}

const gradeController = new GradeController();
export default gradeController;
