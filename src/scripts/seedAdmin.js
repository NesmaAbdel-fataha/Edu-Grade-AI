import TeacherRepository from '../infrastructure/database/repositories/TeacherRepository.js';
import mongoConnector from '../infrastructure/database/MongoConnector.js';
import { hashPassword } from '../utils/password.js';
import logger from '../infrastructure/logging/WinstonLogger.js';

/**
 * Seeding script to create the initial Admin account.
 */
async function seed() {
  try {
    logger.info('🌱 Database Seeder: Starting admin account provision...');
    await mongoConnector.connect();

    const teacherRepository = new TeacherRepository();
    const adminEmail = 'admin@edugrade.ai';

    const existingAdmin = await teacherRepository.findByEmail(adminEmail);
    if (existingAdmin) {
      logger.info(`ℹ️ Admin account already exists at: ${adminEmail}`);
    } else {
      const hashedPassword = await hashPassword('AdminPassword123!');
      await teacherRepository.create({
        firstName: 'System',
        lastName: 'Admin',
        email: adminEmail,
        password: hashedPassword,
        role: 'admin',
        isActive: true,
      });
      logger.info(`✅ Admin account created successfully! Email: ${adminEmail}, Temp Password: AdminPassword123!`);
    }

    await mongoConnector.disconnect();
    logger.info('👋 Database Seeder completed successfully.');
    process.exit(0);
  } catch (error) {
    logger.error('💥 Database Seeder failed with error:', error);
    process.exit(1);
  }
}

seed();
