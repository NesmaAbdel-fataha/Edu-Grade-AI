import classService from '../../../services/ClassService.js';

export class ClassController {
  /**
   * Create a class.
   */
  async create(req, res, next) {
    try {
      const classObj = await classService.createClass(req.user.id, req.body);
      res.status(201).json({
        status: 'success',
        data: { class: classObj },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get class by ID.
   */
  async getById(req, res, next) {
    try {
      const classObj = await classService.getClassById(req.params.id, req.user);
      res.status(200).json({
        status: 'success',
        data: { class: classObj },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update class attributes.
   */
  async update(req, res, next) {
    try {
      const classObj = await classService.updateClass(req.params.id, req.user, req.body);
      res.status(200).json({
        status: 'success',
        data: { class: classObj },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Delete class (soft delete).
   */
  async delete(req, res, next) {
    try {
      await classService.deleteClass(req.params.id, req.user);
      res.status(200).json({
        status: 'success',
        message: 'Class deleted successfully',
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get list of classes (paginated, sorted, filtered, searched).
   */
  async getAll(req, res, next) {
    try {
      const paginatedResult = await classService.getClasses(req.user, req.query);
      res.status(200).json({
        status: 'success',
        data: paginatedResult,
      });
    } catch (error) {
      next(error);
    }
  }
}

const classController = new ClassController();
export default classController;
