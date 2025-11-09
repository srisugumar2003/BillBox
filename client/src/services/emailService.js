// EmailJS service for sending bill reminder emails
import emailjs from '@emailjs/browser';
import { getFirestore, doc, getDoc } from 'firebase/firestore';

// EmailJS configuration
const EMAILJS_SERVICE_ID = 'service_899tetg';
const EMAILJS_TEMPLATE_ID = 'template_q1tvtw7'; // Your bill reminder template
const EMAILJS_PUBLIC_KEY = 'te0gJK6XhETPxCoVy'; // Your EmailJS public key

class EmailService {
  constructor() {
    this.serviceId = EMAILJS_SERVICE_ID;
    this.templateId = EMAILJS_TEMPLATE_ID;
    this.publicKey = EMAILJS_PUBLIC_KEY;
  }

  // Initialize EmailJS
  initialize() {
    try {
      emailjs.init(this.publicKey);
      console.log('EmailJS initialized successfully');
      return true;
    } catch (error) {
      console.error('Error initializing EmailJS:', error);
      return false;
    }
  }

  // Send bill reminder email
  async sendBillReminder(userEmail, userName, billData, totalExpenditure) {
    try {
      // Ensure we have a valid email address
      if (!userEmail || userEmail.trim() === '') {
        throw new Error('Recipient email address is required');
      }

      // Ensure billData is an array
      const bills = Array.isArray(billData) ? billData : [];
      
      const templateParams = {
        to_email: userEmail.trim(),
        to_name: userName || 'User',
        user_name: userName || 'User',
        bill_count: bills.length,
        total_amount: totalExpenditure?.totalAmount || 0,
        pending_bills: bills.filter(bill => bill.status === 'pending').length,
        overdue_bills: bills.filter(bill => bill.status === 'overdue').length,
        paid_bills: bills.filter(bill => bill.status === 'paid').length,
        upcoming_bills: this.getUpcomingBills(bills),
        monthly_expenditure: totalExpenditure?.monthlyAmount || 0,
        bill_details: this.formatBillDetails(bills),
        current_date: new Date().toLocaleDateString(),
        app_name: 'BillBox'
      };

      console.log('Sending bill reminder with params:', templateParams);
      console.log('Recipient email:', userEmail);

      const response = await emailjs.send(
        this.serviceId,
        this.templateId,
        templateParams
      );

      console.log('Email sent successfully:', response);
      return {
        success: true,
        messageId: response.text
      };
    } catch (error) {
      console.error('Error sending email:', error);
      console.error('Error details:', {
        status: error.status,
        text: error.text,
        message: error.message
      });
      
      return {
        success: false,
        error: error.text || error.message || 'Unknown error occurred'
      };
    }
  }

  // Send overdue bill alert
  async sendOverdueAlert(userEmail, userName, overdueBills) {
    try {
      const templateParams = {
        to_email: userEmail,
        to_name: userName,
        user_name: userName,
        overdue_count: overdueBills.length,
        overdue_amount: overdueBills.reduce((sum, bill) => sum + bill.amount, 0),
        overdue_bills: this.formatBillDetails(overdueBills),
        current_date: new Date().toLocaleDateString(),
        app_name: 'BillBox'
      };

      const response = await emailjs.send(
        this.serviceId,
        this.templateId, // Using the same template for overdue alerts
        templateParams
      );

      return {
        success: true,
        messageId: response.text
      };
    } catch (error) {
      console.error('Error sending overdue alert:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Send monthly summary
  async sendMonthlySummary(userEmail, userName, monthlyData) {
    try {
      const templateParams = {
        to_email: userEmail,
        to_name: userName,
        user_name: userName,
        month: monthlyData.month,
        total_bills: monthlyData.totalBills,
        total_amount: monthlyData.totalAmount,
        paid_amount: monthlyData.paidAmount,
        pending_amount: monthlyData.pendingAmount,
        category_breakdown: this.formatCategoryBreakdown(monthlyData.categoryBreakdown),
        top_vendors: this.formatTopVendors(monthlyData.topVendors),
        current_date: new Date().toLocaleDateString(),
        app_name: 'BillBox'
      };

      const response = await emailjs.send(
        this.serviceId,
        this.templateId, // Using the same template for monthly summaries
        templateParams
      );

      return {
        success: true,
        messageId: response.text
      };
    } catch (error) {
      console.error('Error sending monthly summary:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Helper methods
  getUpcomingBills(bills) {
    const today = new Date();
    const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
    
    return bills.filter(bill => {
      const dueDate = new Date(bill.dueDate);
      return dueDate >= today && dueDate <= nextWeek && bill.status === 'pending';
    });
  }

  formatBillDetails(bills) {
    return bills.map(bill => ({
      vendor: bill.vendor,
      amount: bill.amount,
      dueDate: new Date(bill.dueDate).toLocaleDateString(),
      status: bill.status,
      category: bill.category
    }));
  }

  formatCategoryBreakdown(categoryData) {
    return Object.entries(categoryData).map(([category, amount]) => ({
      category: category.charAt(0).toUpperCase() + category.slice(1),
      amount: amount
    }));
  }

  formatTopVendors(vendorData) {
    return vendorData.slice(0, 5).map(vendor => ({
      name: vendor.name,
      amount: vendor.amount,
      count: vendor.count
    }));
  }

  // Simple email with minimal parameters to avoid 422 errors
  async sendSimpleEmail(userEmail, userName, subject, message) {
    try {
      // Ensure we have a valid email address
      if (!userEmail || userEmail.trim() === '') {
        throw new Error('Recipient email address is required');
      }

      // Additional validation - check if email looks valid
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(userEmail.trim())) {
        throw new Error('Invalid email address format');
      }

      const templateParams = {
        to_email: userEmail.trim(),
        to_name: userName || 'User',
        user_name: userName || 'User',
        message: message || 'This is a test email from BillBox.',
        subject: subject || 'BillBox Notification',
        current_date: new Date().toLocaleDateString(),
        app_name: 'BillBox'
      };

      console.log('Sending simple email with params:', templateParams);
      console.log('Recipient email:', userEmail);
      console.log('Recipient name:', userName);

      // Double-check that to_email is not empty
      if (!templateParams.to_email || templateParams.to_email.trim() === '') {
        throw new Error('Email address is empty in template parameters');
      }

      const response = await emailjs.send(
        this.serviceId,
        this.templateId,
        templateParams
      );

      return {
        success: true,
        messageId: response.text
      };
    } catch (error) {
      console.error('Error sending simple email:', error);
      console.error('User email provided:', userEmail);
      console.error('User name provided:', userName);
      return {
        success: false,
        error: error.text || error.message || 'Unknown error occurred'
      };
    }
  }

  // Send email with user details from database
  async sendEmailWithUserDetails(userId, message) {
    try {
      console.log('Fetching user details from database for userId:', userId);
      
      // Get user details from Firestore
      const db = getFirestore();
      const userDoc = await getDoc(doc(db, 'users', userId));
      
      let userEmail = 'your-email@gmail.com'; // Fallback
      let userName = 'User'; // Fallback
      
      if (userDoc.exists()) {
        const userData = userDoc.data();
        userEmail = userData.email || userEmail;
        userName = userData.displayName || userData.name || userName;
        console.log('User data from database:', userData);
      } else {
        console.log('User document not found, using fallback email');
      }
      
      // Template parameters matching your EmailJS template format
      const templateParams = {
        email: userEmail,
        name: userName,
        message: message || 'Email from BillBox'
      };

      console.log('Email with user details params:', templateParams);
      console.log('Sending to user email:', userEmail);

      const response = await emailjs.send(
        this.serviceId,
        this.templateId,
        templateParams
      );

      console.log('Email with user details success:', response);
      return {
        success: true,
        messageId: response.text
      };
    } catch (error) {
      console.error('Email with user details error:', error);
      console.error('Error details:', {
        status: error.status,
        text: error.text,
        message: error.message
      });
      return {
        success: false,
        error: error.text || error.message || 'Unknown error occurred'
      };
    }
  }

  // Send detailed bill reminder email with total expenses
  async sendDetailedBillReminder(userId, expenditureData) {
    try {
      console.log('Sending detailed bill reminder with expenditure data');
      
      // Get user details from Firestore
      const db = getFirestore();
      const userDoc = await getDoc(doc(db, 'users', userId));
      
      let userEmail = 'your-email@gmail.com'; // Fallback
      let userName = 'User'; // Fallback
      
      if (userDoc.exists()) {
        const userData = userDoc.data();
        userEmail = userData.email || userEmail;
        userName = userData.displayName || userData.name || userName;
        console.log('User data from database:', userData);
      } else {
        console.log('User document not found, using fallback email');
      }
      
      // Prepare detailed message with comprehensive amount breakdown
      const bills = expenditureData.bills || [];
      const totalAmount = expenditureData.totalAmount || 0;
      const monthlyAmount = expenditureData.monthlyAmount || 0;
      const pendingBills = bills.filter(bill => bill.status === 'pending');
      const overdueBills = bills.filter(bill => bill.status === 'overdue');
      const paidBills = bills.filter(bill => bill.status === 'paid');
      
      // Calculate amounts by status
      const pendingAmount = pendingBills.reduce((sum, bill) => sum + (bill.amount || 0), 0);
      const overdueAmount = overdueBills.reduce((sum, bill) => sum + (bill.amount || 0), 0);
      const paidAmount = paidBills.reduce((sum, bill) => sum + (bill.amount || 0), 0);
      
      // Calculate additional insights
      const averageBillAmount = bills.length > 0 ? Math.round(totalAmount / bills.length) : 0;
      const highestBill = bills.reduce((max, bill) => (bill.amount || 0) > (max.amount || 0) ? bill : max, { amount: 0 });
      const lowestBill = bills.reduce((min, bill) => (bill.amount || 0) < (min.amount || 0) ? bill : min, { amount: Infinity });
      
      // Create detailed bill list with amounts
      const billDetails = bills.map((bill, index) => {
        const dueDate = bill.dueDate ? new Date(bill.dueDate).toLocaleDateString() : 'N/A';
        const status = bill.status || 'pending';
        const amount = bill.amount || 0;
        const vendor = bill.vendor || 'Unknown Vendor';
        
        return `${index + 1}. ${vendor} - ₹${amount.toLocaleString()} (Due: ${dueDate}) [${status.toUpperCase()}]`;
      }).join('\n');

      const detailedMessage = `
Hello ${userName},

Here's your comprehensive BillBox expense summary:

💰 AMOUNT BREAKDOWN:
📊 TOTAL EXPENSE: ₹${totalAmount.toLocaleString()}
📅 Monthly Expense: ₹${monthlyAmount.toLocaleString()}
📋 Total Bills: ${bills.length}

💵 DETAILED AMOUNTS:
• Pending Bills Amount: ₹${pendingAmount.toLocaleString()} (${pendingBills.length} bills)
• Overdue Bills Amount: ₹${overdueAmount.toLocaleString()} (${overdueBills.length} bills)
• Paid Bills Amount: ₹${paidAmount.toLocaleString()} (${paidBills.length} bills)

📈 Bill Status Summary:
• Pending Bills: ${pendingBills.length} bills (₹${pendingAmount.toLocaleString()})
• Overdue Bills: ${overdueBills.length} bills (₹${overdueAmount.toLocaleString()})
• Paid Bills: ${paidBills.length} bills (₹${paidAmount.toLocaleString()})

📋 YOUR BILLS WITH AMOUNTS:
${billDetails}

💡 FINANCIAL INSIGHTS:
• Average Bill Amount: ₹${averageBillAmount.toLocaleString()}
• Highest Bill: ₹${highestBill.amount?.toLocaleString() || '0'} (${highestBill.vendor || 'N/A'})
• Lowest Bill: ₹${lowestBill.amount?.toLocaleString() || '0'} (${lowestBill.vendor || 'N/A'})
• Total Pending Amount: ₹${pendingAmount.toLocaleString()}
• Total Overdue Amount: ₹${overdueAmount.toLocaleString()}

⚠️ ACTION REQUIRED:
${overdueBills.length > 0 ? `• ${overdueBills.length} overdue bill${overdueBills.length > 1 ? 's' : ''} need${overdueBills.length > 1 ? '' : 's'} immediate attention (₹${overdueAmount.toLocaleString()})` : '• No overdue bills'}
${pendingBills.length > 0 ? `• ${pendingBills.length} pending bill${pendingBills.length > 1 ? 's' : ''} due soon (₹${pendingAmount.toLocaleString()})` : '• No pending bills'}

This is a reminder to stay on top of your bill payments and manage your expenses effectively.

Best regards,
BillBox Team
      `.trim();
      
      // Template parameters matching your EmailJS template format
      const templateParams = {
        email: userEmail,
        name: userName,
        message: detailedMessage
      };

      console.log('Detailed bill reminder params:', templateParams);
      console.log('Sending to user email:', userEmail);
      console.log('Total expense amount:', totalAmount);
      console.log('Bills being processed:', bills.length);
      console.log('Sample bills:', bills.slice(0, 3));
      console.log('Bill details for email:', billDetails);

      const response = await emailjs.send(
        this.serviceId,
        this.templateId,
        templateParams
      );

      console.log('Detailed bill reminder success:', response);
      return {
        success: true,
        messageId: response.text
      };
    } catch (error) {
      console.error('Detailed bill reminder error:', error);
      console.error('Error details:', {
        status: error.status,
        text: error.text,
        message: error.message
      });
      return {
        success: false,
        error: error.text || error.message || 'Unknown error occurred'
      };
    }
  }

  // Test email functionality
  async sendTestEmail(userEmail, userName) {
    try {
      // Ensure we have a valid email address
      if (!userEmail || userEmail.trim() === '') {
        throw new Error('Recipient email address is required');
      }

      // Simple template parameters that should work with most templates
      const templateParams = {
        to_email: userEmail.trim(),
        to_name: userName || 'User',
        user_name: userName || 'User',
        message: 'This is a test email from BillBox to verify EmailJS integration.',
        current_date: new Date().toLocaleDateString(),
        app_name: 'BillBox',
        // Add some basic bill data for testing
        total_amount: 0,
        bill_count: 0,
        pending_bills: 0,
        overdue_bills: 0,
        paid_bills: 0
      };

      console.log('Sending test email with params:', templateParams);
      console.log('Recipient email:', userEmail);

      const response = await emailjs.send(
        this.serviceId,
        this.templateId,
        templateParams
      );

      console.log('EmailJS response:', response);

      return {
        success: true,
        messageId: response.text
      };
    } catch (error) {
      console.error('Error sending test email:', error);
      console.error('Error details:', {
        status: error.status,
        text: error.text,
        message: error.message
      });
      
      return {
        success: false,
        error: error.text || error.message || 'Unknown error occurred'
      };
    }
  }
}

// Create singleton instance
const emailService = new EmailService();

export default emailService;
