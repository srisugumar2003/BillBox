import { toast } from 'react-hot-toast';

class OfflineService {
  constructor() {
    this.isOnline = navigator.onLine;
    this.pendingActions = [];
    this.syncInProgress = false;
    this.setupEventListeners();
    this.loadPendingActions();
  }

  // Setup online/offline event listeners
  setupEventListeners() {
    window.addEventListener('online', () => {
      this.isOnline = true;
      toast.success('Connection restored! Syncing data...');
      this.syncPendingActions();
    });

    window.addEventListener('offline', () => {
      this.isOnline = false;
      toast.warning('You are now offline. Changes will be synced when connection is restored.');
    });
  }

  // Load pending actions from localStorage
  loadPendingActions() {
    try {
      const stored = localStorage.getItem('billbox_pending_actions');
      if (stored) {
        this.pendingActions = JSON.parse(stored);
      }
    } catch (error) {
      console.error('Failed to load pending actions:', error);
      this.pendingActions = [];
    }
  }

  // Save pending actions to localStorage
  savePendingActions() {
    try {
      localStorage.setItem('billbox_pending_actions', JSON.stringify(this.pendingActions));
    } catch (error) {
      console.error('Failed to save pending actions:', error);
    }
  }

  // Add action to pending queue
  addPendingAction(action) {
    const pendingAction = {
      id: this.generateActionId(),
      timestamp: Date.now(),
      ...action
    };

    this.pendingActions.push(pendingAction);
    this.savePendingActions();

    return pendingAction.id;
  }

  // Remove action from pending queue
  removePendingAction(actionId) {
    this.pendingActions = this.pendingActions.filter(action => action.id !== actionId);
    this.savePendingActions();
  }

  // Generate unique action ID
  generateActionId() {
    return `action_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Execute action when online
  async executeAction(action) {
    try {
      switch (action.type) {
        case 'CREATE_BILL':
          return await this.executeCreateBill(action);
        case 'UPDATE_BILL':
          return await this.executeUpdateBill(action);
        case 'DELETE_BILL':
          return await this.executeDeleteBill(action);
        case 'MARK_PAID':
          return await this.executeMarkPaid(action);
        case 'UPLOAD_IMAGE':
          return await this.executeUploadImage(action);
        default:
          console.warn('Unknown action type:', action.type);
          return { success: false, error: 'Unknown action type' };
      }
    } catch (error) {
      console.error('Failed to execute action:', error);
      return { success: false, error: error.message };
    }
  }

  // Execute create bill action
  async executeCreateBill(action) {
    const { billService } = await import('./billService');
    const result = await billService.createBill(action.data.billData, action.data.userId);
    
    if (result.success) {
      // Update local storage with server ID
      this.updateLocalBillId(action.data.localId, result.id);
    }
    
    return result;
  }

  // Execute update bill action
  async executeUpdateBill(action) {
    const { billService } = await import('./billService');
    return await billService.updateBill(action.data.billId, action.data.updates, action.data.userId);
  }

  // Execute delete bill action
  async executeDeleteBill(action) {
    const { billService } = await import('./billService');
    return await billService.deleteBill(action.data.billId, action.data.userId);
  }

  // Execute mark paid action
  async executeMarkPaid(action) {
    const { billService } = await import('./billService');
    return await billService.markBillAsPaid(action.data.billId, action.data.userId, action.data.paymentData);
  }

  // Execute upload image action
  async executeUploadImage(action) {
    const { billService } = await import('./billService');
    return await billService.uploadBillImage(action.data.file, action.data.userId);
  }

  // Update local bill ID with server ID
  updateLocalBillId(localId, serverId) {
    try {
      const localBills = JSON.parse(localStorage.getItem('billbox_local_bills') || '{}');
      if (localBills[localId]) {
        localBills[localId].serverId = serverId;
        localBills[localId].synced = true;
        localStorage.setItem('billbox_local_bills', JSON.stringify(localBills));
      }
    } catch (error) {
      console.error('Failed to update local bill ID:', error);
    }
  }

  // Sync pending actions when online
  async syncPendingActions() {
    if (this.syncInProgress || !this.isOnline || this.pendingActions.length === 0) {
      return;
    }

    this.syncInProgress = true;
    const actionsToSync = [...this.pendingActions];
    
    try {
      toast.loading(`Syncing ${actionsToSync.length} pending actions...`, { id: 'sync-progress' });

      for (const action of actionsToSync) {
        try {
          const result = await this.executeAction(action);
          
          if (result.success) {
            this.removePendingAction(action.id);
            console.log(`Successfully synced action: ${action.type}`);
          } else {
            console.error(`Failed to sync action ${action.type}:`, result.error);
            
            // If action is too old, remove it
            if (Date.now() - action.timestamp > 24 * 60 * 60 * 1000) { // 24 hours
              this.removePendingAction(action.id);
            }
          }
        } catch (error) {
          console.error(`Error syncing action ${action.type}:`, error);
        }
      }

      toast.success('Sync completed!', { id: 'sync-progress' });
    } catch (error) {
      console.error('Sync failed:', error);
      toast.error('Sync failed. Will retry later.', { id: 'sync-progress' });
    } finally {
      this.syncInProgress = false;
    }
  }

  // Create bill offline
  async createBillOffline(billData, userId) {
    const localId = this.generateActionId();
    
    // Store in local storage
    const localBills = JSON.parse(localStorage.getItem('billbox_local_bills') || '{}');
    localBills[localId] = {
      ...billData,
      id: localId,
      userId: userId,
      createdAt: new Date().toISOString(),
      synced: false,
      offline: true
    };
    localStorage.setItem('billbox_local_bills', JSON.stringify(localBills));

    // Add to pending actions
    this.addPendingAction({
      type: 'CREATE_BILL',
      data: {
        billData: billData,
        userId: userId,
        localId: localId
      }
    });

    return {
      success: true,
      id: localId,
      offline: true
    };
  }

  // Update bill offline
  async updateBillOffline(billId, updates, userId) {
    // Update local storage
    const localBills = JSON.parse(localStorage.getItem('billbox_local_bills') || '{}');
    if (localBills[billId]) {
      localBills[billId] = {
        ...localBills[billId],
        ...updates,
        updatedAt: new Date().toISOString(),
        synced: false
      };
      localStorage.setItem('billbox_local_bills', JSON.stringify(localBills));
    }

    // Add to pending actions
    this.addPendingAction({
      type: 'UPDATE_BILL',
      data: {
        billId: billId,
        updates: updates,
        userId: userId
      }
    });

    return { success: true, offline: true };
  }

  // Delete bill offline
  async deleteBillOffline(billId, userId) {
    // Remove from local storage
    const localBills = JSON.parse(localStorage.getItem('billbox_local_bills') || '{}');
    delete localBills[billId];
    localStorage.setItem('billbox_local_bills', JSON.stringify(localBills));

    // Add to pending actions
    this.addPendingAction({
      type: 'DELETE_BILL',
      data: {
        billId: billId,
        userId: userId
      }
    });

    return { success: true, offline: true };
  }

  // Get bills (online + offline)
  async getBills(userId, options = {}) {
    const { billService } = await import('./billService');
    
    let onlineBills = [];
    let offlineBills = [];

    // Get online bills
    if (this.isOnline) {
      try {
        const result = await billService.getBills(userId, options);
        if (result.success) {
          onlineBills = result.data;
        }
      } catch (error) {
        console.error('Failed to fetch online bills:', error);
      }
    }

    // Get offline bills
    try {
      const localBills = JSON.parse(localStorage.getItem('billbox_local_bills') || '{}');
      offlineBills = Object.values(localBills)
        .filter(bill => bill.userId === userId)
        .map(bill => ({
          ...bill,
          offline: true
        }));
    } catch (error) {
      console.error('Failed to fetch offline bills:', error);
    }

    // Merge and deduplicate bills
    const allBills = [...onlineBills, ...offlineBills];
    const uniqueBills = this.deduplicateBills(allBills);

    return {
      success: true,
      data: uniqueBills,
      offline: !this.isOnline,
      pendingActions: this.pendingActions.length
    };
  }

  // Deduplicate bills (remove offline versions if online version exists)
  deduplicateBills(bills) {
    const billMap = new Map();
    
    bills.forEach(bill => {
      const key = bill.serverId || bill.id;
      if (!billMap.has(key) || !bill.offline) {
        billMap.set(key, bill);
      }
    });

    return Array.from(billMap.values());
  }

  // Get offline status
  getOfflineStatus() {
    return {
      isOnline: this.isOnline,
      pendingActions: this.pendingActions.length,
      syncInProgress: this.syncInProgress
    };
  }

  // Clear all offline data
  clearOfflineData() {
    this.pendingActions = [];
    localStorage.removeItem('billbox_pending_actions');
    localStorage.removeItem('billbox_local_bills');
  }

  // Force sync
  async forceSync() {
    if (this.isOnline) {
      await this.syncPendingActions();
    } else {
      toast.error('Cannot sync while offline');
    }
  }

  // Get mock data for offline mode
  getMockData() {
    return {
      bills: [
        {
          id: 'mock_1',
          vendor: 'Electricity Company',
          amount: { value: 120.50, currency: 'INR', formatted: '₹120.50' },
          dueDate: '2024-01-15',
          status: 'pending',
          category: 'Utilities',
          description: 'Monthly electricity bill',
          createdAt: new Date().toISOString(),
          offline: true
        },
        {
          id: 'mock_2',
          vendor: 'Water Department',
          amount: { value: 85.00, currency: 'INR', formatted: '₹85.00' },
          dueDate: '2024-01-20',
          status: 'paid',
          category: 'Utilities',
          description: 'Monthly water bill',
          createdAt: new Date().toISOString(),
          offline: true
        }
      ],
      stats: {
        total: 2,
        paid: 1,
        pending: 1,
        overdue: 0,
        totalAmount: 205.50,
        paidAmount: 85.00,
        pendingAmount: 120.50
      }
    };
  }
}

// Create singleton instance
const offlineService = new OfflineService();

export default offlineService;
