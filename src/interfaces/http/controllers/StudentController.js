import studentService from '../../../services/StudentService.js';
import { BadRequestError } from '../../../core/errors/AppError.js';

export class StudentController {
  /**
   * Add a new student.
   */
  async create(req, res, next) {
    try {
      const student = await studentService.addStudent(req.user, req.body);
      res.status(201).json({
        status: 'success',
        data: { student },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get student details by ID.
   */
  async getById(req, res, next) {
    try {
      const student = await studentService.getStudentById(req.params.id, req.user);
      res.status(200).json({
        status: 'success',
        data: { student },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update student details.
   */
  async update(req, res, next) {
    try {
      const student = await studentService.updateStudent(req.params.id, req.user, req.body);
      res.status(200).json({
        status: 'success',
        data: { student },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Delete student (soft delete).
   */
  async delete(req, res, next) {
    try {
      await studentService.deleteStudent(req.params.id, req.user);
      res.status(200).json({
        status: 'success',
        message: 'Student deleted successfully',
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get list of students (paginated, sorted, filtered, searched).
   */
  async getAll(req, res, next) {
    try {
      const paginatedResult = await studentService.getStudents(req.user, req.query);
      res.status(200).json({
        status: 'success',
        data: paginatedResult,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Upload an Excel sheet (.xlsx) to bulk import students.
   */
  async importExcel(req, res, next) {
    try {
      if (!req.file) {
        throw new BadRequestError('No Excel file uploaded. Please upload a .xlsx file.');
      }

      // Allow classId to be provided in body or query parameters
      const classId = req.body?.class || req.query?.classId;
      if (!classId) {
        throw new BadRequestError('Class ID is required to import students. Please specify it in the "class" body field or "classId" query parameter.');
      }

      const result = await studentService.importStudents(req.user, classId, req.file.buffer);

      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}

const studentController = new StudentController();
export default studentController;
