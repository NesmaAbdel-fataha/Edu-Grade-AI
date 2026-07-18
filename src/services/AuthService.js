import TeacherRepository from '../infrastructure/database/repositories/TeacherRepository.js';
import { hashPassword, comparePassword } from '../utils/password.js';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../utils/jwt.js';
import { UnauthorizedError, ConflictError, NotFoundError } from '../core/errors/AppError.js';

export class AuthService {
  constructor() {
    this.teacherRepository = new TeacherRepository();
  }

  /**
   * Registers a new teacher account.
   * @param {object} registrationData - Request data (firstName, lastName, email, password)
   * @returns {Promise<object>} Formatted user profile
   */
  async register(registrationData) {
    const { firstName, lastName, email, password } = registrationData;

    const existingTeacher = await this.teacherRepository.findByEmail(email);
    if (existingTeacher) {
      throw new ConflictError('A user with this email address already exists');
    }

    const hashedPassword = await hashPassword(password);
    const newTeacher = await this.teacherRepository.create({
      firstName,
      lastName,
      email,
      password: hashedPassword,
      role: 'teacher',
    });

    return {
      id: newTeacher._id,
      firstName: newTeacher.firstName,
      lastName: newTeacher.lastName,
      email: newTeacher.email,
      role: newTeacher.role,
    };
  }

  /**
   * Authenticates a user and generates tokens.
   * @param {string} email - Email
   * @param {string} password - Password
   * @returns {Promise<object>} Authenticated profile and tokens
   */
  async login(email, password) {
    const teacher = await this.teacherRepository.findByEmail(email);
    if (!teacher || !teacher.isActive) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const isPasswordValid = await comparePassword(password, teacher.password);
    if (!isPasswordValid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const payload = { id: teacher._id, role: teacher.role };
    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken({ id: teacher._id });

    return {
      user: {
        id: teacher._id,
        firstName: teacher.firstName,
        lastName: teacher.lastName,
        email: teacher.email,
        role: teacher.role,
      },
      accessToken,
      refreshToken,
    };
  }

  /**
   * Refreshes an access token using a refresh token.
   * @param {string} refreshToken - Refresh token
   * @returns {Promise<object>} New access token
   */
  async refresh(refreshToken) {
    const decoded = verifyRefreshToken(refreshToken);
    if (!decoded || !decoded.id) {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    const teacher = await this.teacherRepository.findById(decoded.id);
    if (!teacher || !teacher.isActive) {
      throw new UnauthorizedError('User not found or inactive');
    }

    const payload = { id: teacher._id, role: teacher.role };
    const accessToken = generateAccessToken(payload);

    return { accessToken };
  }

  /**
   * Changes the password of a user.
   * @param {string} teacherId - User reference ID
   * @param {string} currentPassword - Current password
   * @param {string} newPassword - New password to set
   */
  async changePassword(teacherId, currentPassword, newPassword) {
    const teacher = await this.teacherRepository.findById(teacherId);
    if (!teacher) {
      throw new NotFoundError('User not found');
    }

    const isPasswordValid = await comparePassword(currentPassword, teacher.password);
    if (!isPasswordValid) {
      throw new UnauthorizedError('Incorrect current password');
    }

    const hashedNewPassword = await hashPassword(newPassword);
    await this.teacherRepository.update(teacherId, { password: hashedNewPassword });
  }
}

const authService = new AuthService();
export default authService;
