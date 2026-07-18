import { verifyAccessToken } from '../../../utils/jwt.js';
import TeacherRepository from '../../../infrastructure/database/repositories/TeacherRepository.js';
import { UnauthorizedError } from '../../../core/errors/AppError.js';

const teacherRepository = new TeacherRepository();

/**
 * Authentication middleware validating the Authorization Bearer JWT.
 */
export const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('Please authenticate by providing a valid bearer token');
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyAccessToken(token);

    if (!decoded || !decoded.id) {
      throw new UnauthorizedError('Invalid or expired access token');
    }

    const teacher = await teacherRepository.findById(decoded.id);
    if (!teacher || !teacher.isActive) {
      throw new UnauthorizedError('User account is inactive or no longer exists');
    }

    // Attach authenticated user details to request object
    req.user = {
      id: teacher._id.toString(),
      firstName: teacher.firstName,
      lastName: teacher.lastName,
      email: teacher.email,
      role: teacher.role,
    };

    next();
  } catch (error) {
    next(error);
  }
};

export default authenticate;
