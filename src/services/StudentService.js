import XLSX from 'xlsx';
import StudentRepository from '../infrastructure/database/repositories/StudentRepository.js';
import ClassRepository from '../infrastructure/database/repositories/ClassRepository.js';
import { NotFoundError, ForbiddenError, ConflictError, BadRequestError } from '../core/errors/AppError.js';

export class StudentService {
  constructor() {
    this.studentRepository = new StudentRepository();
    this.classRepository = new ClassRepository();
  }

  /**
   * Enrolls a new student in a class.
   * @param {object} user - Logged-in user context
   * @param {object} studentData - Student attributes
   * @returns {Promise<object>} Created student
   */
  async addStudent(user, studentData) {
    const classObj = await this.classRepository.findById(studentData.class);
    if (!classObj) {
      throw new NotFoundError('Class not found');
    }

    // Authorization: Teachers can only add students to their own classes
    if (user.role !== 'admin' && classObj.teacher.toString() !== user.id) {
      throw new ForbiddenError('You do not have permission to manage students in this class');
    }

    // Check unique roll number within the class
    const existingStudent = await this.studentRepository.findByRollNumber(studentData.class, studentData.rollNumber);
    if (existingStudent) {
      throw new ConflictError(`Roll number "${studentData.rollNumber}" already exists in this class`);
    }

    return await this.studentRepository.create(studentData);
  }

  /**
   * Get student details by ID.
   */
  async getStudentById(studentId, user) {
    const student = await this.studentRepository.findById(studentId);
    if (!student) {
      throw new NotFoundError('Student not found');
    }

    const classObj = await this.classRepository.findById(student.class);
    if (user.role !== 'admin' && (!classObj || classObj.teacher.toString() !== user.id)) {
      throw new ForbiddenError('You do not have permission to access this student');
    }

    return student;
  }

  /**
   * Update student details, checking class permissions and unique roll number constraints.
   */
  async updateStudent(studentId, user, updateData) {
    const student = await this.studentRepository.findById(studentId);
    if (!student) {
      throw new NotFoundError('Student not found');
    }

    const classObj = await this.classRepository.findById(student.class);
    if (user.role !== 'admin' && (!classObj || classObj.teacher.toString() !== user.id)) {
      throw new ForbiddenError('You do not have permission to modify this student');
    }

    // If changing classes, verify permission on new class
    if (updateData.class && updateData.class !== student.class.toString()) {
      const newClassObj = await this.classRepository.findById(updateData.class);
      if (!newClassObj) {
        throw new NotFoundError('Target class not found');
      }
      if (user.role !== 'admin' && newClassObj.teacher.toString() !== user.id) {
        throw new ForbiddenError('You do not have permission to enroll students in target class');
      }
    }

    // Check unique roll number in target class if rollNumber or class changes
    const targetClass = updateData.class || student.class.toString();
    const targetRoll = updateData.rollNumber || student.rollNumber;
    if (targetClass !== student.class.toString() || targetRoll !== student.rollNumber) {
      const existing = await this.studentRepository.findByRollNumber(targetClass, targetRoll);
      if (existing && existing._id.toString() !== studentId) {
        throw new ConflictError(`Roll number "${targetRoll}" already exists in the target class`);
      }
    }

    return await this.studentRepository.update(studentId, updateData);
  }

  /**
   * Soft-deletes a student.
   */
  async deleteStudent(studentId, user) {
    const student = await this.studentRepository.findById(studentId);
    if (!student) {
      throw new NotFoundError('Student not found');
    }

    const classObj = await this.classRepository.findById(student.class);
    if (user.role !== 'admin' && (!classObj || classObj.teacher.toString() !== user.id)) {
      throw new ForbiddenError('You do not have permission to delete this student');
    }

    await this.studentRepository.softDelete(studentId);
  }

  /**
   * Retrieve students with filtering, sorting, searching, and pagination.
   */
  async getStudents(user, query) {
    const { page = 1, limit = 10, sortBy = 'createdAt:desc', q = '', classId, isActive } = query;

    const filter = {};

    if (user.role !== 'admin') {
      // Find classes owned by teacher
      const teacherClasses = await this.classRepository.find({ teacher: user.id });
      const teacherClassIds = teacherClasses.map((c) => c._id);
      
      if (classId) {
        // Ensure requested class belongs to teacher
        if (!teacherClassIds.map(id => id.toString()).includes(classId)) {
          throw new ForbiddenError('You do not have permission to view students from this class');
        }
        filter.class = classId;
      } else {
        filter.class = { $in: teacherClassIds };
      }
    } else if (classId) {
      // Admin class filter
      filter.class = classId;
    }

    if (isActive !== undefined) {
      filter.isActive = isActive === 'true';
    }

    const paginationOptions = { page, limit, sortBy, populate: ['class'] };

    return await this.studentRepository.searchStudents(q, filter, paginationOptions);
  }

  /**
   * Imports students from an Excel buffer.
   * @param {object} user - Logged-in user context
   * @param {string} classId - Class ID to import students into
   * @param {Buffer} buffer - Excel sheet buffer
   * @returns {Promise<object>} Count of inserted, skipped, and failed records
   */
  async importStudents(user, classId, buffer) {
    if (!buffer) {
      throw new BadRequestError('Excel file buffer is required');
    }

    const classObj = await this.classRepository.findById(classId);
    if (!classObj) {
      throw new NotFoundError('Target class not found');
    }

    if (user.role !== 'admin' && classObj.teacher.toString() !== user.id) {
      throw new ForbiddenError('You do not have permission to import students into this class');
    }

    // Read workbook
    let workbook;
    try {
      workbook = XLSX.read(buffer, { type: 'buffer' });
    } catch (e) {
      throw new BadRequestError('Failed to parse Excel sheet. File may be corrupted.');
    }

    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(worksheet);

    // Fetch existing students in class to map and check duplicates in O(1) memory lookup
    const existingStudents = await this.studentRepository.find({ class: classId });
    const existingRollNumbers = new Set(existingStudents.map((s) => s.rollNumber.toString().trim()));
    const batchProcessedRolls = new Set(); // Prevent duplicates in the sheet itself

    let inserted = 0;
    let skipped = 0;
    let failed = 0;

    // Standard variations mapping helper
    const mapRow = (row) => {
      const findValue = (keys) => {
        for (const key of keys) {
          const foundKey = Object.keys(row).find(
            (k) => k.toLowerCase().replace(/[\s_-]/g, '') === key.toLowerCase()
          );
          if (foundKey !== undefined) return row[foundKey];
        }
        return undefined;
      };

      return {
        firstName: findValue(['firstname', 'first', 'fname']),
        lastName: findValue(['lastname', 'last', 'lname']),
        rollNumber: findValue(['rollnumber', 'roll', 'rollno', 'id']),
        guardianName: findValue(['guardianname', 'guardian', 'parentname']),
        guardianPhone: findValue(['guardianphone', 'phone', 'contact']),
        notes: findValue(['notes', 'note', 'description']),
      };
    };

    for (const rawRow of rows) {
      const student = mapRow(rawRow);

      // Validate required columns
      if (!student.firstName || !student.lastName || student.rollNumber === undefined) {
        failed++;
        continue;
      }

      const rollStr = student.rollNumber.toString().trim();

      // Check unique constraints (already exists in class DB OR already processed in this Excel batch)
      if (existingRollNumbers.has(rollStr) || batchProcessedRolls.has(rollStr)) {
        skipped++;
        continue;
      }

      try {
        await this.studentRepository.create({
          firstName: student.firstName.toString().trim(),
          lastName: student.lastName.toString().trim(),
          rollNumber: rollStr,
          class: classId,
          guardianName: student.guardianName ? student.guardianName.toString().trim() : '',
          guardianPhone: student.guardianPhone ? student.guardianPhone.toString().trim() : '',
          notes: student.notes ? student.notes.toString().trim() : '',
          isActive: true,
        });

        batchProcessedRolls.add(rollStr);
        inserted++;
      } catch (err) {
        failed++;
      }
    }

    return { inserted, skipped, failed };
  }
}

const studentService = new StudentService();
export default studentService;
