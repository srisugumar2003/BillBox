// Service to fetch user expenditure data for email reminders
import firebaseService from './firebaseService';

class ExpenditureService {
  constructor() {
    this.firebaseService = firebaseService;
  }

  // Get user's total expenditure data
  async getUserExpenditureData(userId) {
    try {
      console.log('Fetching expenditure data for user:', userId);
      
      // Get all bills for the user
      const billsResult = await this.firebaseService.getBills(userId);
      
      // Handle the response structure from getBills
      let bills = [];
      if (billsResult.success && Array.isArray(billsResult.data)) {
        bills = billsResult.data;
      } else if (Array.isArray(billsResult)) {
        bills = billsResult; // Fallback for direct array
      } else {
        console.error('Invalid bills data structure:', billsResult);
        bills = [];
      }
      
      console.log('Bills data received:', bills);
      console.log('Bills result structure:', billsResult);
      
      if (!bills || bills.length === 0) {
        console.log('No bills found for user');
        return {
          totalAmount: 0,
          monthlyAmount: 0,
          totalBills: 0,
          pendingAmount: 0,
          paidAmount: 0,
          overdueAmount: 0,
          categoryBreakdown: {},
          topVendors: [],
          recentBills: [],
          bills: [] // Add empty bills array
        };
      }

      // Calculate totals
      const totalAmount = bills.reduce((sum, bill) => sum + (bill.amount || 0), 0);
      const paidAmount = bills
        .filter(bill => bill.status === 'paid')
        .reduce((sum, bill) => sum + (bill.amount || 0), 0);
      const pendingAmount = bills
        .filter(bill => bill.status === 'pending')
        .reduce((sum, bill) => sum + (bill.amount || 0), 0);
      const overdueAmount = bills
        .filter(bill => bill.status === 'overdue')
        .reduce((sum, bill) => sum + (bill.amount || 0), 0);

      console.log('Amount calculations from database:');
      console.log('- Total bills:', bills.length);
      console.log('- Total amount:', totalAmount);
      console.log('- Paid amount:', paidAmount);
      console.log('- Pending amount:', pendingAmount);
      console.log('- Overdue amount:', overdueAmount);
      console.log('- Sample bill amounts:', bills.slice(0, 3).map(bill => ({ 
        id: bill.id, 
        vendor: bill.vendor, 
        amount: bill.amount,
        status: bill.status,
        date: bill.date 
      })));
      console.log('- All bill amounts:', bills.map(bill => bill.amount));
      console.log('- Bill amount types:', bills.map(bill => typeof bill.amount));

      // Calculate monthly expenditure (current month)
      const currentMonth = new Date().getMonth();
      const currentYear = new Date().getFullYear();
      const monthlyAmount = bills
        .filter(bill => {
          const billDate = new Date(bill.date || bill.createdAt);
          return billDate.getMonth() === currentMonth && billDate.getFullYear() === currentYear;
        })
        .reduce((sum, bill) => sum + (bill.amount || 0), 0);

      // Category breakdown
      const categoryBreakdown = bills.reduce((acc, bill) => {
        const category = bill.category || 'other';
        acc[category] = (acc[category] || 0) + (bill.amount || 0);
        return acc;
      }, {});

      // Top vendors
      const vendorData = bills.reduce((acc, bill) => {
        const vendor = bill.vendor || 'Unknown';
        if (!acc[vendor]) {
          acc[vendor] = { amount: 0, count: 0 };
        }
        acc[vendor].amount += bill.amount || 0;
        acc[vendor].count += 1;
        return acc;
      }, {});

      const topVendors = Object.entries(vendorData)
        .map(([name, data]) => ({ name, ...data }))
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 10);

      // Recent bills (last 10)
      const recentBills = bills
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 10);

      return {
        totalAmount,
        monthlyAmount,
        totalBills: bills.length,
        pendingAmount,
        paidAmount,
        overdueAmount,
        categoryBreakdown,
        topVendors,
        recentBills,
        bills // Include all bills for detailed analysis
      };
    } catch (error) {
      console.error('Error fetching expenditure data:', error);
      throw error;
    }
  }

  // Get bills due soon (next 7 days)
  async getUpcomingBills(userId) {
    try {
      const billsResult = await this.firebaseService.getBills(userId);
      const bills = billsResult.success && Array.isArray(billsResult.data) ? billsResult.data : [];
      const today = new Date();
      const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);

      return bills.filter(bill => {
        const dueDate = new Date(bill.dueDate);
        return dueDate >= today && dueDate <= nextWeek && bill.status === 'pending';
      });
    } catch (error) {
      console.error('Error fetching upcoming bills:', error);
      throw error;
    }
  }

  // Get overdue bills
  async getOverdueBills(userId) {
    try {
      const billsResult = await this.firebaseService.getBills(userId);
      const bills = billsResult.success && Array.isArray(billsResult.data) ? billsResult.data : [];
      const today = new Date();

      return bills.filter(bill => {
        const dueDate = new Date(bill.dueDate);
        return dueDate < today && bill.status === 'pending';
      });
    } catch (error) {
      console.error('Error fetching overdue bills:', error);
      throw error;
    }
  }

  // Get monthly summary data
  async getMonthlySummary(userId, month, year) {
    try {
      const billsResult = await this.firebaseService.getBills(userId);
      const bills = billsResult.success && Array.isArray(billsResult.data) ? billsResult.data : [];
      
      const monthlyBills = bills.filter(bill => {
        const billDate = new Date(bill.date || bill.createdAt);
        return billDate.getMonth() === month && billDate.getFullYear() === year;
      });

      const totalAmount = monthlyBills.reduce((sum, bill) => sum + (bill.amount || 0), 0);
      const paidAmount = monthlyBills
        .filter(bill => bill.status === 'paid')
        .reduce((sum, bill) => sum + (bill.amount || 0), 0);
      const pendingAmount = monthlyBills
        .filter(bill => bill.status === 'pending')
        .reduce((sum, bill) => sum + (bill.amount || 0), 0);

      // Category breakdown for the month
      const categoryBreakdown = monthlyBills.reduce((acc, bill) => {
        const category = bill.category || 'other';
        acc[category] = (acc[category] || 0) + (bill.amount || 0);
        return acc;
      }, {});

      // Top vendors for the month
      const vendorData = monthlyBills.reduce((acc, bill) => {
        const vendor = bill.vendor || 'Unknown';
        if (!acc[vendor]) {
          acc[vendor] = { amount: 0, count: 0 };
        }
        acc[vendor].amount += bill.amount || 0;
        acc[vendor].count += 1;
        return acc;
      }, {});

      const topVendors = Object.entries(vendorData)
        .map(([name, data]) => ({ name, ...data }))
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 5);

      return {
        month: new Date(year, month).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
        totalBills: monthlyBills.length,
        totalAmount,
        paidAmount,
        pendingAmount,
        categoryBreakdown,
        topVendors
      };
    } catch (error) {
      console.error('Error fetching monthly summary:', error);
      throw error;
    }
  }

  // Get user statistics for email
  async getUserStatistics(userId) {
    try {
      const expenditureData = await this.getUserExpenditureData(userId);
      const upcomingBills = await this.getUpcomingBills(userId);
      const overdueBills = await this.getOverdueBills(userId);

      return {
        ...expenditureData,
        upcomingBills,
        overdueBills,
        upcomingCount: upcomingBills.length,
        overdueCount: overdueBills.length,
        upcomingAmount: upcomingBills.reduce((sum, bill) => sum + (bill.amount || 0), 0),
        overdueAmount: overdueBills.reduce((sum, bill) => sum + (bill.amount || 0), 0)
      };
    } catch (error) {
      console.error('Error fetching user statistics:', error);
      throw error;
    }
  }
}

// Create singleton instance
const expenditureService = new ExpenditureService();

export default expenditureService;
