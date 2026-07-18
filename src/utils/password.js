import bcrypt from 'bcrypt';

const SALT_ROUNDS = 12;

/**
 * Hashes a plain-text password using bcrypt.
 * @param {string} password - The password to hash
 * @returns {Promise<string>} The hashed password
 */
export const hashPassword = async (password) => {
  if (!password) {
    throw new Error('Password is required for hashing');
  }
  return await bcrypt.hash(password, SALT_ROUNDS);
};

/**
 * Compares a plain-text password with a hash.
 * @param {string} password - The plain-text password
 * @param {string} hash - The bcrypt hash to compare against
 * @returns {Promise<boolean>} True if matching, false otherwise
 */
export const comparePassword = async (password, hash) => {
  if (!password || !hash) {
    return false;
  }
  return await bcrypt.compare(password, hash);
};

export default {
  hashPassword,
  comparePassword,
};
