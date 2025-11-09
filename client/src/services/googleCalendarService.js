// Bill Payment Calendar Service - Shows bill payment entries instead of events

class BillPaymentCalendarService {
  constructor() {
    this.isAuthenticated = true; // Always authenticated for bill payments
    this.bills = []; // Store bills data
  }

  async initialize() {
    // Always return true - no authentication needed for bill payments
    this.isAuthenticated = true;
    await this.loadSampleBills();
    return true;
  }

  async requestCalendarPermissions() {
    // No permissions needed for bill payments
    this.isAuthenticated = true;
    await this.loadSampleBills();
    return true;
  }

  async loadSampleBills() {
    // Generate sample bill payment entries
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    const nextWeek = new Date(today);
    nextWeek.setDate(today.getDate() + 7);
    const nextMonth = new Date(today);
    nextMonth.setMonth(today.getMonth() + 1);

    this.bills = [
      {
        id: 'bill1',
        vendor: 'Electricity Company',
        amount: 1250.00,
        dueDate: today,
        status: 'paid',
        category: 'utilities',
        description: 'Monthly electricity bill payment',
        invoiceNumber: 'ELC-2024-001',
        paymentDate: today,
        createdAt: yesterday
      },
      {
        id: 'bill2',
        vendor: 'Internet Provider',
        amount: 899.00,
        dueDate: tomorrow,
        status: 'pending',
        category: 'utilities',
        description: 'Monthly internet subscription',
        invoiceNumber: 'INT-2024-002',
        paymentDate: null,
        createdAt: today
      },
      {
        id: 'bill3',
        vendor: 'Water Department',
        amount: 450.00,
        dueDate: nextWeek,
        status: 'pending',
        category: 'utilities',
        description: 'Quarterly water bill',
        invoiceNumber: 'WTR-2024-003',
        paymentDate: null,
        createdAt: today
      },
      {
        id: 'bill4',
        vendor: 'Credit Card Company',
        amount: 2500.00,
        dueDate: nextMonth,
        status: 'pending',
        category: 'financial',
        description: 'Monthly credit card payment',
        invoiceNumber: 'CC-2024-004',
        paymentDate: null,
        createdAt: today
      },
      {
        id: 'bill5',
        vendor: 'Insurance Company',
        amount: 1800.00,
        dueDate: yesterday,
        status: 'overdue',
        category: 'insurance',
        description: 'Annual health insurance premium',
        invoiceNumber: 'INS-2024-005',
        paymentDate: null,
        createdAt: new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000) // 7 days ago
      },
      {
        id: 'bill6',
        vendor: 'Mobile Network',
        amount: 299.00,
        dueDate: today,
        status: 'paid',
        category: 'utilities',
        description: 'Monthly mobile plan',
        invoiceNumber: 'MOB-2024-006',
        paymentDate: today,
        createdAt: yesterday
      },
      {
        id: 'bill7',
        vendor: 'Gas Company',
        amount: 650.00,
        dueDate: new Date(today.getTime() + 3 * 24 * 60 * 60 * 1000), // 3 days from now
        status: 'pending',
        category: 'utilities',
        description: 'Monthly gas bill',
        invoiceNumber: 'GAS-2024-007',
        paymentDate: null,
        createdAt: today
      },
      {
        id: 'bill8',
        vendor: 'Bank Loan',
        amount: 15000.00,
        dueDate: new Date(today.getTime() + 14 * 24 * 60 * 60 * 1000), // 2 weeks from now
        status: 'pending',
        category: 'financial',
        description: 'Monthly home loan EMI',
        invoiceNumber: 'LOAN-2024-008',
        paymentDate: null,
        createdAt: today
      }
    ];
  }

  async getCalendarList() {
    // Return bill categories as "calendars"
    return [
      { id: 'all', summary: 'All Bills', backgroundColor: '#1976d2' },
      { id: 'utilities', summary: 'Utilities', backgroundColor: '#388e3c' },
      { id: 'financial', summary: 'Financial', backgroundColor: '#f57c00' },
      { id: 'insurance', summary: 'Insurance', backgroundColor: '#d32f2f' },
      { id: 'other', summary: 'Other', backgroundColor: '#7b1fa2' }
    ];
  }

  async getEvents(calendarId = 'all', options = {}) {
    // Return bills as "events" based on calendar/category filter
    let filteredBills = this.bills;

    // Filter by category if not 'all'
    if (calendarId !== 'all') {
      filteredBills = this.bills.filter(bill => bill.category === calendarId);
    }

    // Filter by date range if provided
    if (options.timeMin || options.timeMax) {
      filteredBills = filteredBills.filter(bill => {
        const billDate = new Date(bill.dueDate);
        const timeMin = options.timeMin ? new Date(options.timeMin) : new Date(0);
        const timeMax = options.timeMax ? new Date(options.timeMax) : new Date(8640000000000000);
        return billDate >= timeMin && billDate <= timeMax;
      });
    }

    // Convert bills to "events" format for calendar display
    return filteredBills.map(bill => ({
      id: bill.id,
      summary: `${bill.vendor} - ₹${bill.amount.toLocaleString()}`,
      description: bill.description,
      location: bill.invoiceNumber,
      start: { dateTime: bill.dueDate.toISOString() },
      end: { dateTime: new Date(bill.dueDate.getTime() + 60 * 60 * 1000).toISOString() }, // 1 hour duration
      billData: bill // Include original bill data
    }));
  }

  async getTodayEvents(calendarId = 'all') {
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

    return this.getEvents(calendarId, {
      timeMin: startOfDay.toISOString(),
      timeMax: endOfDay.toISOString()
    });
  }

  async getWeekEvents(calendarId = 'all') {
    const today = new Date();
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - today.getDay());
    startOfWeek.setHours(0, 0, 0, 0);

    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 7);

    return this.getEvents(calendarId, {
      timeMin: startOfWeek.toISOString(),
      timeMax: endOfWeek.toISOString()
    });
  }

  async getMonthEvents(calendarId = 'all') {
    const today = new Date();
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1);

    return this.getEvents(calendarId, {
      timeMin: startOfMonth.toISOString(),
      timeMax: endOfMonth.toISOString()
    });
  }

  async createEvent(calendarId = 'all', event) {
    // Validate and parse the date
    let dueDate;
    if (event.start.dateTime) {
      dueDate = new Date(event.start.dateTime);
      if (isNaN(dueDate.getTime())) {
        // If invalid date, use current date
        dueDate = new Date();
      }
    } else {
      dueDate = new Date();
    }

    // Create a new bill payment entry
    const newBill = {
      id: Date.now().toString(),
      vendor: event.summary.split(' - ')[0] || 'New Bill',
      amount: parseFloat(event.summary.split('₹')[1]?.replace(/,/g, '')) || 0,
      dueDate: dueDate,
      status: 'pending',
      category: calendarId === 'all' ? 'other' : calendarId,
      description: event.description || '',
      invoiceNumber: event.location || `BILL-${Date.now()}`,
      paymentDate: null,
      createdAt: new Date()
    };

    this.bills.push(newBill);
    return {
      id: newBill.id,
      summary: `${newBill.vendor} - ₹${newBill.amount.toLocaleString()}`,
      description: newBill.description,
      location: newBill.invoiceNumber,
      start: { dateTime: newBill.dueDate.toISOString() },
      end: { dateTime: new Date(newBill.dueDate.getTime() + 60 * 60 * 1000).toISOString() },
      billData: newBill
    };
  }

  async updateEvent(calendarId = 'all', eventId, event) {
    const billIndex = this.bills.findIndex(bill => bill.id === eventId);
    if (billIndex !== -1) {
      const bill = this.bills[billIndex];
      
      // Validate and parse the date
      let dueDate;
      if (event.start.dateTime) {
        dueDate = new Date(event.start.dateTime);
        if (isNaN(dueDate.getTime())) {
          // If invalid date, keep the existing date
          dueDate = bill.dueDate;
        }
      } else {
        dueDate = bill.dueDate;
      }

      bill.vendor = event.summary.split(' - ')[0] || bill.vendor;
      bill.amount = parseFloat(event.summary.split('₹')[1]?.replace(/,/g, '')) || bill.amount;
      bill.dueDate = dueDate;
      bill.description = event.description || bill.description;
      bill.invoiceNumber = event.location || bill.invoiceNumber;

      return {
        id: bill.id,
        summary: `${bill.vendor} - ₹${bill.amount.toLocaleString()}`,
        description: bill.description,
        location: bill.invoiceNumber,
        start: { dateTime: bill.dueDate.toISOString() },
        end: { dateTime: new Date(bill.dueDate.getTime() + 60 * 60 * 1000).toISOString() },
        billData: bill
      };
    }
    throw new Error('Bill not found');
  }

  async deleteEvent(calendarId = 'all', eventId) {
    const billIndex = this.bills.findIndex(bill => bill.id === eventId);
    if (billIndex !== -1) {
      this.bills.splice(billIndex, 1);
      return true;
    }
    throw new Error('Bill not found');
  }

  signOut() {
    this.isAuthenticated = false;
  }

  getAuthStatus() {
    return {
      isAuthenticated: this.isAuthenticated,
      hasTokens: false
    };
  }
}

// Create singleton instance
const googleCalendarService = new BillPaymentCalendarService();

export default googleCalendarService;