import { toast } from 'react-hot-toast';

class SocketService {
  constructor() {
    this.isConnected = false;
    this.listeners = new Map();
  }

  // Connect to Socket.io server (disabled - using Firebase instead)
  connect(token, userId) {
    console.log('Socket.io connection disabled - using Firebase for real-time updates');
    this.isConnected = true;
    toast.success('Real-time updates enabled via Firebase');
  }

  // Setup event listeners (disabled - using Firebase instead)
  setupEventListeners() {
    console.log('Socket.io event listeners disabled - using Firebase for real-time updates');
  }

  // Emit event to listeners
  emit(event, data) {
    const listeners = this.listeners.get(event);
    if (listeners) {
      listeners.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`Error in ${event} listener:`, error);
        }
      });
    }
  }

  // Add event listener
  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(callback);

    // Return unsubscribe function
    return () => {
      const listeners = this.listeners.get(event);
      if (listeners) {
        listeners.delete(callback);
        if (listeners.size === 0) {
          this.listeners.delete(event);
        }
      }
    };
  }

  // Remove event listener
  off(event, callback) {
    const listeners = this.listeners.get(event);
    if (listeners) {
      listeners.delete(callback);
      if (listeners.size === 0) {
        this.listeners.delete(event);
      }
    }
  }

  // Emit event to server (disabled - using Firebase instead)
  emitToServer(event, data) {
    console.log('Socket.io emit disabled - using Firebase for real-time updates:', event);
  }

  // Join room for specific user (disabled - using Firebase instead)
  joinUserRoom(userId) {
    console.log('Socket.io room join disabled - using Firebase for real-time updates');
  }

  // Leave room (disabled - using Firebase instead)
  leaveRoom(roomId) {
    console.log('Socket.io room leave disabled - using Firebase for real-time updates');
  }

  // Request real-time bill updates (disabled - using Firebase instead)
  requestBillUpdates(userId) {
    console.log('Socket.io bill updates disabled - using Firebase for real-time updates');
  }

  // Unsubscribe from bill updates (disabled - using Firebase instead)
  unsubscribeBillUpdates(userId) {
    console.log('Socket.io bill unsubscribe disabled - using Firebase for real-time updates');
  }

  // Request OCR processing (disabled - using Firebase instead)
  requestOCRProcessing(fileData) {
    console.log('Socket.io OCR processing disabled - using Firebase for real-time updates');
  }

  // Get connection status
  getConnectionStatus() {
    return {
      isConnected: this.isConnected,
      socketId: null,
      reconnectAttempts: 0
    };
  }

  // Get notification icon based on type
  getNotificationIcon(type) {
    switch (type) {
      case 'success':
        return '✅';
      case 'error':
        return '❌';
      case 'warning':
        return '⚠️';
      case 'info':
        return 'ℹ️';
      default:
        return '📢';
    }
  }

  // Disconnect socket (disabled - using Firebase instead)
  disconnect() {
    console.log('Socket.io disconnect disabled - using Firebase for real-time updates');
    this.isConnected = false;
    this.listeners.clear();
  }

  // Reconnect socket (disabled - using Firebase instead)
  reconnect() {
    console.log('Socket.io reconnect disabled - using Firebase for real-time updates');
    this.isConnected = true;
  }

  // Clean up resources
  destroy() {
    this.disconnect();
    this.listeners.clear();
  }
}

// Create singleton instance
const socketService = new SocketService();

export default socketService;
