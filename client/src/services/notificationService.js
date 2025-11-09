import { 
  ref, 
  push, 
  set, 
  get, 
  remove, 
  onValue, 
  off,
  query,
  orderByChild,
  equalTo,
  limitToLast
} from 'firebase/database';
import { doc, updateDoc, serverTimestamp, onSnapshot, getDoc } from 'firebase/firestore';
import { database, db } from '../firebase/config';
import { toast } from 'react-hot-toast';

class NotificationService {
  constructor() {
    this.notificationsRef = 'notifications';
    this.usersRef = 'users';
  }

  // Create a new notification
  async createNotification(userId, notificationData) {
    try {
      const notificationRef = ref(database, `${this.notificationsRef}/${userId}`);
      const newNotificationRef = push(notificationRef);
      
      const notification = {
        id: newNotificationRef.key,
        userId: userId,
        type: notificationData.type || 'info',
        title: notificationData.title,
        message: notificationData.message,
        data: notificationData.data || {},
        read: false,
        createdAt: Date.now(),
        expiresAt: notificationData.expiresAt || null
      };

      await set(newNotificationRef, notification);

      // Update user's notification count
      await this.updateNotificationCount(userId, 1);

      return {
        success: true,
        notification: notification
      };
    } catch (error) {
      console.error('Create notification failed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Get notifications for a user
  async getNotifications(userId, options = {}) {
    try {
      const {
        limit: limitCount = 50,
        unreadOnly = false,
        type = null
      } = options;

      let q = ref(database, `${this.notificationsRef}/${userId}`);
      
      if (unreadOnly) {
        q = query(q, orderByChild('read'), equalTo(false));
      }

      if (type) {
        q = query(q, orderByChild('type'), equalTo(type));
      }

      if (limitCount) {
        q = query(q, limitToLast(limitCount));
      }

      const snapshot = await get(q);
      
      if (!snapshot.exists()) {
        return {
          success: true,
          data: []
        };
      }

      const notifications = Object.values(snapshot.val())
        .sort((a, b) => b.createdAt - a.createdAt);

      return {
        success: true,
        data: notifications
      };
    } catch (error) {
      console.error('Get notifications failed:', error);
      return {
        success: false,
        error: error.message,
        data: []
      };
    }
  }

  // Mark notification as read
  async markAsRead(userId, notificationId) {
    try {
      const notificationRef = ref(database, `${this.notificationsRef}/${userId}/${notificationId}`);
      const snapshot = await get(notificationRef);
      
      if (!snapshot.exists()) {
        throw new Error('Notification not found');
      }

      const notification = snapshot.val();
      
      if (notification.read) {
        return { success: true }; // Already read
      }

      await set(ref(database, `${this.notificationsRef}/${userId}/${notificationId}/read`), true);
      
      // Update user's notification count
      await this.updateNotificationCount(userId, -1);

      return { success: true };
    } catch (error) {
      console.error('Mark notification as read failed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Mark all notifications as read
  async markAllAsRead(userId) {
    try {
      const notificationsRef = ref(database, `${this.notificationsRef}/${userId}`);
      const snapshot = await get(notificationsRef);
      
      if (!snapshot.exists()) {
        return { success: true };
      }

      const notifications = snapshot.val();
      const updates = {};
      
      Object.keys(notifications).forEach(notificationId => {
        if (!notifications[notificationId].read) {
          updates[`${notificationId}/read`] = true;
        }
      });

      if (Object.keys(updates).length > 0) {
        await set(ref(database, `${this.notificationsRef}/${userId}`), {
          ...notifications,
          ...updates
        });

        // Reset notification count
        await this.updateNotificationCount(userId, 0, true);
      }

      return { success: true };
    } catch (error) {
      console.error('Mark all notifications as read failed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Delete notification
  async deleteNotification(userId, notificationId) {
    try {
      const notificationRef = ref(database, `${this.notificationsRef}/${userId}/${notificationId}`);
      const snapshot = await get(notificationRef);
      
      if (!snapshot.exists()) {
        throw new Error('Notification not found');
      }

      const notification = snapshot.val();
      
      await remove(notificationRef);
      
      // Update notification count if notification was unread
      if (!notification.read) {
        await this.updateNotificationCount(userId, -1);
      }

      return { success: true };
    } catch (error) {
      console.error('Delete notification failed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Clear all notifications
  async clearAllNotifications(userId) {
    try {
      const notificationsRef = ref(database, `${this.notificationsRef}/${userId}`);
      await remove(notificationsRef);
      
      // Reset notification count
      await this.updateNotificationCount(userId, 0, true);

      return { success: true };
    } catch (error) {
      console.error('Clear all notifications failed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Update notification count for user
  async updateNotificationCount(userId, increment, reset = false) {
    try {
      const userRef = doc(db, 'users', userId);
      
      if (reset) {
        await updateDoc(userRef, {
          notificationCount: 0,
          updatedAt: serverTimestamp()
        });
      } else {
        // Get current count
        const userDoc = await getDoc(userRef);
        const currentCount = userDoc.data()?.notificationCount || 0;
        const newCount = Math.max(0, currentCount + increment);
        
        await updateDoc(userRef, {
          notificationCount: newCount,
          updatedAt: serverTimestamp()
        });
      }

      return { success: true };
    } catch (error) {
      console.error('Update notification count failed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Subscribe to notifications for real-time updates
  subscribeToNotifications(userId, callback, options = {}) {
    const {
      unreadOnly = false,
      limit: limitCount = 50
    } = options;

    let q = ref(database, `${this.notificationsRef}/${userId}`);
    
    if (unreadOnly) {
      q = query(q, orderByChild('read'), equalTo(false));
    }

    if (limitCount) {
      q = query(q, limitToLast(limitCount));
    }

    const unsubscribe = onValue(q, (snapshot) => {
      if (snapshot.exists()) {
        const notifications = Object.values(snapshot.val())
          .sort((a, b) => b.createdAt - a.createdAt);
        callback(notifications);
      } else {
        callback([]);
      }
    });

    return unsubscribe;
  }

  // Subscribe to notification count
  subscribeToNotificationCount(userId, callback) {
    const userRef = doc(db, 'users', userId);
    
    return onSnapshot(userRef, (doc) => {
      if (doc.exists()) {
        const count = doc.data()?.notificationCount || 0;
        callback(count);
      } else {
        callback(0);
      }
    });
  }

  // Create specific notification types
  async createBillDueNotification(userId, billData) {
    const daysUntilDue = Math.ceil((new Date(billData.dueDate) - new Date()) / (1000 * 60 * 60 * 24));
    
    let title, message;
    if (daysUntilDue === 0) {
      title = 'Bill Due Today';
      message = `${billData.vendor} bill is due today (${billData.amount?.formatted})`;
    } else if (daysUntilDue === 1) {
      title = 'Bill Due Tomorrow';
      message = `${billData.vendor} bill is due tomorrow (${billData.amount?.formatted})`;
    } else if (daysUntilDue < 0) {
      title = 'Overdue Bill';
      message = `${billData.vendor} bill is ${Math.abs(daysUntilDue)} days overdue (${billData.amount?.formatted})`;
    } else {
      title = 'Bill Reminder';
      message = `${billData.vendor} bill is due in ${daysUntilDue} days (${billData.amount?.formatted})`;
    }

    return await this.createNotification(userId, {
      type: daysUntilDue < 0 ? 'error' : daysUntilDue <= 1 ? 'warning' : 'info',
      title: title,
      message: message,
      data: {
        billId: billData.id,
        billType: 'due_reminder',
        dueDate: billData.dueDate,
        amount: billData.amount
      }
    });
  }

  async createBillPaidNotification(userId, billData) {
    return await this.createNotification(userId, {
      type: 'success',
      title: 'Bill Paid',
      message: `${billData.vendor} bill has been marked as paid (${billData.amount?.formatted})`,
      data: {
        billId: billData.id,
        billType: 'payment_confirmation',
        amount: billData.amount
      }
    });
  }

  async createOCRProcessedNotification(userId, billData, confidence) {
    return await this.createNotification(userId, {
      type: confidence > 80 ? 'success' : 'warning',
      title: 'OCR Processing Complete',
      message: `Bill from ${billData.vendor} has been processed with ${Math.round(confidence)}% confidence`,
      data: {
        billId: billData.id,
        billType: 'ocr_processed',
        confidence: confidence
      }
    });
  }

  async createSystemNotification(userId, title, message, type = 'info') {
    return await this.createNotification(userId, {
      type: type,
      title: title,
      message: message,
      data: {
        notificationType: 'system'
      }
    });
  }

  // Clean up expired notifications
  async cleanupExpiredNotifications(userId) {
    try {
      const notificationsRef = ref(database, `${this.notificationsRef}/${userId}`);
      const snapshot = await get(notificationsRef);
      
      if (!snapshot.exists()) {
        return { success: true };
      }

      const notifications = snapshot.val();
      const now = Date.now();
      const updates = {};
      
      Object.keys(notifications).forEach(notificationId => {
        const notification = notifications[notificationId];
        if (notification.expiresAt && notification.expiresAt < now) {
          updates[notificationId] = null; // Mark for deletion
        }
      });

      if (Object.keys(updates).length > 0) {
        await set(ref(database, `${this.notificationsRef}/${userId}`), {
          ...notifications,
          ...updates
        });
      }

      return { success: true };
    } catch (error) {
      console.error('Cleanup expired notifications failed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }
}

// Create singleton instance
const notificationService = new NotificationService();

export default notificationService;
