import jwt from 'jsonwebtoken';
import env from '../config/environment.js';

/**
 * Generates a short-lived access token.
 * @param {object} payload - Token payload (e.g. { id, role })
 * @returns {string} Signed JWT Access Token
 */
export const generateAccessToken = (payload) => {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.ACCESS_TOKEN_EXPIRES,
  });
};

/**
 * Generates a long-lived refresh token.
 * @param {object} payload - Token payload (e.g. { id })
 * @returns {string} Signed JWT Refresh Token
 */
export const generateRefreshToken = (payload) => {
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: env.REFRESH_TOKEN_EXPIRES,
  });
};

/**
 * Verifies and decodes an access token.
 * @param {string} token - Access token
 * @returns {object|null} Decoded payload or null if invalid/expired
 */
export const verifyAccessToken = (token) => {
  try {
    return jwt.verify(token, env.JWT_ACCESS_SECRET);
  } catch (error) {
    return null;
  }
};

/**
 * Verifies and decodes a refresh token.
 * @param {string} token - Refresh token
 * @returns {object|null} Decoded payload or null if invalid/expired
 */
export const verifyRefreshToken = (token) => {
  try {
    return jwt.verify(token, env.JWT_REFRESH_SECRET);
  } catch (error) {
    return null;
  }
};

export default {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
};
