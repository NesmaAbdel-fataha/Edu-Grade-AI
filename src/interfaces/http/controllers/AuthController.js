import authService from '../../../services/AuthService.js';
import env from '../../../config/environment.js';
import { UnauthorizedError } from '../../../core/errors/AppError.js';

export class AuthController {
  /**
   * Register a new teacher account.
   */
  async register(req, res, next) {
    try {
      const user = await authService.register(req.body);
      res.status(201).json({
        status: 'success',
        data: { user },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Log in user, set httpOnly refresh cookie, and return access token.
   */
  async login(req, res, next) {
    try {
      const { email, password } = req.body;
      const { user, accessToken, refreshToken } = await authService.login(email, password);

      // Set Refresh Token as httpOnly cookie
      res.cookie('refreshToken', refreshToken, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: env.NODE_ENV === 'production' ? 'strict' : 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      });

      res.status(200).json({
        status: 'success',
        data: {
          user,
          accessToken,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Refresh the access token using the stored refresh token.
   */
  async refreshToken(req, res, next) {
    try {
      // Look for token in cookies, body, or fallback custom header
      const refreshToken = 
        req.cookies?.refreshToken || 
        req.body?.refreshToken || 
        req.headers['x-refresh-token'];

      if (!refreshToken) {
        throw new UnauthorizedError('Refresh token is required');
      }

      const { accessToken } = await authService.refresh(refreshToken);

      res.status(200).json({
        status: 'success',
        data: { accessToken },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Log out user and clear refresh token cookie.
   */
  async logout(req, res, next) {
    try {
      res.clearCookie('refreshToken', {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: env.NODE_ENV === 'production' ? 'strict' : 'lax',
      });

      res.status(200).json({
        status: 'success',
        message: 'Logged out successfully',
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Fetch details of currently authenticated user.
   */
  async getCurrentUser(req, res, next) {
    try {
      res.status(200).json({
        status: 'success',
        data: { user: req.user },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Change password for the current authenticated user.
   */
  async changePassword(req, res, next) {
    try {
      const { currentPassword, newPassword } = req.body;
      await authService.changePassword(req.user.id, currentPassword, newPassword);

      res.status(200).json({
        status: 'success',
        message: 'Password changed successfully',
      });
    } catch (error) {
      next(error);
    }
  }
}

const authController = new AuthController();
export default authController;
