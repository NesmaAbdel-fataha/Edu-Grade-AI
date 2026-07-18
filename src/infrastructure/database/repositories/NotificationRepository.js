import BaseRepository from './BaseRepository.js';
import Notification from '../models/Notification.js';

export class NotificationRepository extends BaseRepository {
  constructor() {
    super(Notification);
  }

  /**
   * Find unread notifications for a specific recipient.
   * @param {string} recipientId - Recipient Teacher ID reference
   * @param {object} options - Search options
   * @returns {Promise<Array>} List of unread notifications
   */
  async findUnreadByRecipient(recipientId, options = {}) {
    return await this.find({ recipient: recipientId, isRead: false }, options);
  }

  /**
   * Find all notifications for a specific recipient.
   * @param {string} recipientId - Recipient Teacher ID reference
   * @param {object} options - Search options
   * @returns {Promise<Array>} List of notifications
   */
  async findByRecipient(recipientId, options = {}) {
    return await this.find({ recipient: recipientId }, options);
  }

  /**
   * Mark a specific notification as read.
   * @param {string} id - Notification ID
   * @returns {Promise<import('mongoose').Document|null>} Updated notification document
   */
  async markAsRead(id) {
    return await this.update(id, { isRead: true, readAt: new Date() });
  }

  /**
   * Mark all unread notifications for a recipient as read.
   * @param {string} recipientId - Recipient Teacher ID reference
   * @returns {Promise<object>} MongoDB write result
   */
  async markAllAsRead(recipientId) {
    return await this.model.updateMany(
      { recipient: recipientId, isRead: false },
      { isRead: true, readAt: new Date() }
    ).exec();
  }
}

export default NotificationRepository;
