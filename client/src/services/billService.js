import { 
  collection, 
  doc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  getDocs, 
  getDoc, 
  query, 
  where, 
  orderBy, 
  limit, 
  startAfter,
  serverTimestamp,
  onSnapshot,
  writeBatch
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { db, storage } from '../firebase/config';
import { toast } from 'react-hot-toast';
import axios from 'axios';

class BillService {
  constructor() {
    this.billsCollection = 'bills';
    this.categoriesCollection = 'categories';
    this.storageRef = 'bill-images';
  }

  // Upload image to Firebase Storage
  async uploadBillImage(file, userId) {
    try {
      const fileName = `${userId}/${Date.now()}_${file.name}`;
      const imageRef = ref(storage, `${this.storageRef}/${fileName}`);
      
      const snapshot = await uploadBytes(imageRef, file);
      const downloadURL = await getDownloadURL(snapshot.ref);
      
      return {
        success: true,
        url: downloadURL,
        fileName: fileName,
        path: snapshot.ref.fullPath
      };
    } catch (error) {
      console.error('Image upload failed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Delete image from Firebase Storage
  async deleteBillImage(imagePath) {
    try {
      const imageRef = ref(storage, imagePath);
      await deleteObject(imageRef);
      return { success: true };
    } catch (error) {
      console.error('Image deletion failed:', error);
      return { success: false, error: error.message };
    }
  }

  // Create a new bill
  async createBill(billData, userId) {
    try {
      const billDoc = {
        ...billData,
        userId: userId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        status: billData.status || 'pending',
        category: billData.category || 'uncategorized',
        tags: billData.tags || [],
        isRecurring: billData.isRecurring || false,
        recurringFrequency: billData.recurringFrequency || null,
        nextDueDate: billData.nextDueDate || null,
        paymentMethod: billData.paymentMethod || null,
        notes: billData.notes || '',
        ocrConfidence: billData.ocrConfidence || null,
        ocrProcessed: billData.ocrProcessed || false
      };

      const docRef = await addDoc(collection(db, this.billsCollection), billDoc);
      
      toast.success('Bill created successfully!');
      
      return {
        success: true,
        id: docRef.id,
        data: billDoc
      };
    } catch (error) {
      console.error('Create bill failed:', error);
      toast.error('Failed to create bill');
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Update an existing bill
  async updateBill(billId, updates, userId) {
    try {
      const billRef = doc(db, this.billsCollection, billId);
      
      // Verify ownership
      const billDoc = await getDoc(billRef);
      if (!billDoc.exists() || billDoc.data().userId !== userId) {
        throw new Error('Bill not found or access denied');
      }

      const updateData = {
        ...updates,
        updatedAt: serverTimestamp()
      };

      await updateDoc(billRef, updateData);
      
      toast.success('Bill updated successfully!');
      
      return {
        success: true,
        data: updateData
      };
    } catch (error) {
      console.error('Update bill failed:', error);
      toast.error('Failed to update bill');
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Delete a bill
  async deleteBill(billId, userId) {
    try {
      const billRef = doc(db, this.billsCollection, billId);
      
      // Verify ownership and get bill data
      const billDoc = await getDoc(billRef);
      if (!billDoc.exists() || billDoc.data().userId !== userId) {
        throw new Error('Bill not found or access denied');
      }

      const billData = billDoc.data();
      
      // Delete image if exists
      if (billData.imagePath) {
        await this.deleteBillImage(billData.imagePath);
      }

      // Delete bill document
      await deleteDoc(billRef);
      
      toast.success('Bill deleted successfully!');
      
      return { success: true };
    } catch (error) {
      console.error('Delete bill failed:', error);
      toast.error('Failed to delete bill');
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Get bills with pagination and filtering
  async getBills(userId, options = {}) {
    try {
      const {
        limit: limitCount = 20,
        startAfterDoc = null,
        category = null,
        status = null,
        dateFrom = null,
        dateTo = null,
        searchTerm = null,
        sortBy = 'createdAt',
        sortOrder = 'desc'
      } = options;

      let q = query(
        collection(db, this.billsCollection),
        where('userId', '==', userId),
        orderBy(sortBy, sortOrder)
      );

      // Apply filters
      if (category) {
        q = query(q, where('category', '==', category));
      }
      
      if (status) {
        q = query(q, where('status', '==', status));
      }

      if (dateFrom) {
        q = query(q, where('dueDate', '>=', dateFrom));
      }

      if (dateTo) {
        q = query(q, where('dueDate', '<=', dateTo));
      }

      if (limitCount) {
        q = query(q, limit(limitCount));
      }

      if (startAfterDoc) {
        q = query(q, startAfter(startAfterDoc));
      }

      const snapshot = await getDocs(q);
      const bills = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      // Apply search filter if provided
      let filteredBills = bills;
      if (searchTerm) {
        const searchLower = searchTerm.toLowerCase();
        filteredBills = bills.filter(bill => 
          bill.vendor?.toLowerCase().includes(searchLower) ||
          bill.description?.toLowerCase().includes(searchLower) ||
          bill.invoiceNumber?.toLowerCase().includes(searchLower) ||
          bill.notes?.toLowerCase().includes(searchLower)
        );
      }

      return {
        success: true,
        data: filteredBills,
        lastDoc: snapshot.docs[snapshot.docs.length - 1] || null,
        hasMore: snapshot.docs.length === limitCount
      };
    } catch (error) {
      console.error('Get bills failed:', error);
      return {
        success: false,
        error: error.message,
        data: []
      };
    }
  }

  // Get a single bill by ID
  async getBillById(billId, userId) {
    try {
      const billRef = doc(db, this.billsCollection, billId);
      const billDoc = await getDoc(billRef);
      
      if (!billDoc.exists()) {
        throw new Error('Bill not found');
      }

      const billData = billDoc.data();
      
      if (billData.userId !== userId) {
        throw new Error('Access denied');
      }

      return {
        success: true,
        data: {
          id: billDoc.id,
          ...billData
        }
      };
    } catch (error) {
      console.error('Get bill failed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Get bills statistics
  async getBillStats(userId) {
    try {
      const billsSnapshot = await getDocs(
        query(
          collection(db, this.billsCollection),
          where('userId', '==', userId)
        )
      );

      const bills = billsSnapshot.docs.map(doc => doc.data());
      
      const stats = {
        total: bills.length,
        paid: bills.filter(bill => bill.status === 'paid').length,
        pending: bills.filter(bill => bill.status === 'pending').length,
        overdue: bills.filter(bill => {
          if (bill.status === 'paid') return false;
          return new Date(bill.dueDate) < new Date();
        }).length,
        totalAmount: bills.reduce((sum, bill) => sum + (bill.amount?.value || 0), 0),
        paidAmount: bills
          .filter(bill => bill.status === 'paid')
          .reduce((sum, bill) => sum + (bill.amount?.value || 0), 0),
        pendingAmount: bills
          .filter(bill => bill.status === 'pending')
          .reduce((sum, bill) => sum + (bill.amount?.value || 0), 0),
        categories: {},
        monthlyTrend: {}
      };

      // Calculate category breakdown
      bills.forEach(bill => {
        const category = bill.category || 'uncategorized';
        if (!stats.categories[category]) {
          stats.categories[category] = {
            count: 0,
            amount: 0
          };
        }
        stats.categories[category].count++;
        stats.categories[category].amount += bill.amount?.value || 0;
      });

      // Calculate monthly trend
      bills.forEach(bill => {
        const month = new Date(bill.createdAt?.toDate() || bill.createdAt).toISOString().substring(0, 7);
        if (!stats.monthlyTrend[month]) {
          stats.monthlyTrend[month] = {
            count: 0,
            amount: 0
          };
        }
        stats.monthlyTrend[month].count++;
        stats.monthlyTrend[month].amount += bill.amount?.value || 0;
      });

      return {
        success: true,
        data: stats
      };
    } catch (error) {
      console.error('Get bill stats failed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Mark bill as paid
  async markBillAsPaid(billId, userId, paymentData = {}) {
    try {
      const updates = {
        status: 'paid',
        paidAt: serverTimestamp(),
        paymentMethod: paymentData.paymentMethod || null,
        paymentNotes: paymentData.notes || null,
        updatedAt: serverTimestamp()
      };

      return await this.updateBill(billId, updates, userId);
    } catch (error) {
      console.error('Mark bill as paid failed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Bulk operations
  async bulkUpdateBills(billIds, updates, userId) {
    try {
      const batch = writeBatch(db);
      
      for (const billId of billIds) {
        const billRef = doc(db, this.billsCollection, billId);
        batch.update(billRef, {
          ...updates,
          updatedAt: serverTimestamp()
        });
      }

      await batch.commit();
      
      toast.success(`${billIds.length} bills updated successfully!`);
      
      return { success: true };
    } catch (error) {
      console.error('Bulk update failed:', error);
      toast.error('Failed to update bills');
      return {
        success: false,
        error: error.message
      };
    }
  }

  async bulkDeleteBills(billIds, userId) {
    try {
      const batch = writeBatch(db);
      
      for (const billId of billIds) {
        const billRef = doc(db, this.billsCollection, billId);
        batch.delete(billRef);
      }

      await batch.commit();
      
      toast.success(`${billIds.length} bills deleted successfully!`);
      
      return { success: true };
    } catch (error) {
      console.error('Bulk delete failed:', error);
      toast.error('Failed to delete bills');
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Real-time listener for bills
  subscribeToBills(userId, callback, options = {}) {
    const {
      category = null,
      status = null,
      limit: limitCount = 50
    } = options;

    let q = query(
      collection(db, this.billsCollection),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc'),
      limit(limitCount)
    );

    if (category) {
      q = query(q, where('category', '==', category));
    }

    if (status) {
      q = query(q, where('status', '==', status));
    }

    return onSnapshot(q, (snapshot) => {
      const bills = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      callback(bills);
    });
  }

  // Export bills to CSV
  async exportBillsToCSV(userId, options = {}) {
    try {
      const result = await this.getBills(userId, { ...options, limit: 1000 });
      
      if (!result.success) {
        throw new Error(result.error);
      }

      const csvData = result.data.map(bill => ({
        'Vendor': bill.vendor || '',
        'Amount': bill.amount?.formatted || '',
        'Due Date': bill.dueDate || '',
        'Status': bill.status || '',
        'Category': bill.category || '',
        'Invoice Number': bill.invoiceNumber || '',
        'Description': bill.description || '',
        'Notes': bill.notes || '',
        'Created At': bill.createdAt?.toDate?.()?.toLocaleDateString() || ''
      }));

      return {
        success: true,
        data: csvData
      };
    } catch (error) {
      console.error('Export bills failed:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }
}

// Create singleton instance
const billService = new BillService();

export default billService;
