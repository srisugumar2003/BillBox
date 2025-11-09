import { 
  collection, 
  doc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  getDoc, 
  getDocs, 
  query, 
  where, 
  orderBy, 
  limit, 
  onSnapshot, 
  serverTimestamp,
  writeBatch,
  Timestamp
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { db, storage } from '../firebase/config';
import { ensureValidToken } from '../firebase/auth';
import apiCall from '../utils/apiCall';

class FirebaseService {
  constructor() {
    this.billsCollection = 'bills';
    this.usersCollection = 'users';
    this.categoriesCollection = 'categories';
    this.vendorsCollection = 'vendors';
    this.ocrResultsCollection = 'ocrResults';
  }

  // ==================== COMPREHENSIVE DATA STORAGE & FETCHING ====================

  // Subscribe to real-time bills updates with comprehensive data
  subscribeToBills(userId, callback, options = {}) {
    const {
      limit: limitCount = 100,
      orderByField = 'createdAt',
      orderDirection = 'desc',
      status = null,
      category = null,
      vendor = null,
      dateRange = null
    } = options;

    let q = query(
      collection(db, this.billsCollection),
      where('userId', '==', userId),
      orderBy(orderByField, orderDirection)
    );

    if (status) {
      q = query(q, where('status', '==', status));
    }

    if (category) {
      q = query(q, where('category', '==', category));
    }

    if (vendor) {
      q = query(q, where('vendor', '==', vendor));
    }

    if (limitCount) {
      q = query(q, limit(limitCount));
    }

    return onSnapshot(q, (snapshot) => {
      const bills = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        bills.push({
          id: doc.id,
          ...data,
          // Convert Firestore timestamps to JavaScript dates
          createdAt: data.createdAt?.toDate?.() || data.createdAt || new Date(),
          updatedAt: data.updatedAt?.toDate?.() || data.updatedAt || new Date(),
          // Convert date fields - handle both Firestore Timestamps and Date objects
          date: data.date?.toDate?.() || (data.date ? new Date(data.date) : null),
          dueDate: data.dueDate?.toDate?.() || (data.dueDate ? new Date(data.dueDate) : null),
          paidDate: data.paidDate?.toDate?.() || (data.paidDate ? new Date(data.paidDate) : null),
          // Ensure all required fields are present
          vendor: data.vendor || 'Unknown Vendor',
          amount: data.amount || 0,
          status: data.status || 'pending',
          category: data.category || 'other',
          ocrProcessed: data.ocrProcessed || false,
          ocrConfidence: data.ocrConfidence || 0,
          imageUrl: data.imageUrl || null,
          description: data.description || '',
          invoiceNumber: data.invoiceNumber || '',
          tags: data.tags || [],
          notes: data.notes || ''
        });
      });
      
      console.log(`Fetched ${bills.length} bills from database`);
      callback(bills);
    }, (error) => {
      console.error('Error fetching bills:', error);
      callback([]);
    });
  }

  // Subscribe to real-time bill by ID
  subscribeToBill(billId, callback) {
    const billRef = doc(db, this.billsCollection, billId);
    
    return onSnapshot(billRef, (doc) => {
      if (doc.exists()) {
        const data = doc.data();
        const billData = {
          id: doc.id,
          ...data,
          createdAt: data.createdAt?.toDate?.() || data.createdAt || new Date(),
          updatedAt: data.updatedAt?.toDate?.() || data.updatedAt || new Date(),
          date: data.date?.toDate?.() || (data.date ? new Date(data.date) : null),
          dueDate: data.dueDate?.toDate?.() || (data.dueDate ? new Date(data.dueDate) : null),
          paidDate: data.paidDate?.toDate?.() || (data.paidDate ? new Date(data.paidDate) : null),
        };
        callback(billData);
      } else {
        callback(null);
      }
    }, (error) => {
      console.error('Error fetching bill:', error);
      callback(null);
    });
  }

  // Create a new bill with comprehensive data storage
  async createBill(userId, billData) {
    try {
      console.log('Creating bill with data:', billData);
      
      const billRef = await addDoc(collection(db, this.billsCollection), {
        userId,
        // Essential fields
        vendor: billData.vendor || 'Unknown Vendor',
        amount: billData.amount || 0,
        date: billData.date || new Date(),
        dueDate: billData.dueDate || new Date(),
        status: billData.status || 'pending',
        category: billData.category || 'other',
        
        // Additional fields
        description: billData.description || '',
        invoiceNumber: billData.invoiceNumber || '',
        tags: billData.tags || [],
        notes: billData.notes || '',
        
        // OCR data
        ocrProcessed: billData.ocrProcessed || false,
        ocrConfidence: billData.ocrConfidence || 0,
        ocrData: billData.ocrData || null,
        
        // File data
        imageUrl: billData.imageUrl || null,
        imageName: billData.imageName || '',
        imageSize: billData.imageSize || 0,
        imageType: billData.imageType || '',
        
        // Metadata
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        
        // Analytics data
        views: 0,
        lastViewed: null,
        
        // Sync data
        synced: true,
        syncTimestamp: serverTimestamp()
      });

      console.log('Bill created successfully with ID:', billRef.id);
      
      return {
        success: true,
        billId: billRef.id,
        data: billData
      };
    } catch (error) {
      console.error('Error creating bill:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Update a bill
  async updateBill(billId, updateData) {
    try {
      const billRef = doc(db, this.billsCollection, billId);
      await updateDoc(billRef, {
        ...updateData,
        updatedAt: serverTimestamp()
      });

      return {
        success: true,
        billId
      };
    } catch (error) {
      console.error('Error updating bill:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Delete a bill
  async deleteBill(billId) {
    try {
      const billRef = doc(db, this.billsCollection, billId);
      await deleteDoc(billRef);

      return {
        success: true,
        billId
      };
    } catch (error) {
      console.error('Error deleting bill:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // ==================== OCR PROCESSING & STORAGE ====================

  // Process bill file (image or PDF) with Gemini 2.5 Flash - No Storage Upload
  async uploadAndProcessBill(userId, file, billData = {}) {
    try {
      console.log('Processing bill with Gemini 2.5 Flash:', file.name, 'with data:', billData);
      
      // Validate file before processing
      if (!file || !file.name) {
        throw new Error('Invalid file provided');
      }
      
      // Check file size (max 10MB)
      const maxSize = 10 * 1024 * 1024; // 10MB
      if (file.size > maxSize) {
        throw new Error('File size too large. Maximum size is 10MB.');
      }

      console.log('File size:', file.size, 'bytes');
      console.log('File type:', file.type);

      // Process with Gemini 2.5 Flash API for extraction
      let ocrResult;
      // Use Gemini for both PDF and image files
      ocrResult = await this.processWithGemini(file);
      console.log('Gemini 2.5 Flash extraction result:', ocrResult);
      
      // Log extracted dates for debugging
      if (ocrResult.success && ocrResult.data?.extractedData) {
        console.log('Extracted Dates:', {
          billDate: ocrResult.data.extractedData.date,
          dueDate: ocrResult.data.extractedData.dueDate,
          paidDate: ocrResult.data.extractedData.paidDate
        });
      }

      // Extract category using AI from OCR results (PRIORITY: Category extraction)
      let extractedCategory = 'other';
      if (ocrResult.success && ocrResult.data?.extractedData) {
        // First try: Use category directly from AI extraction
        if (ocrResult.data.extractedData.category) {
          extractedCategory = this.normalizeCategory(ocrResult.data.extractedData.category);
          console.log('Category extracted from AI:', extractedCategory);
        } else {
          // Fallback: Use AI-powered detection from text analysis
          console.log('Category not in AI response, using AI text analysis...');
          extractedCategory = this.detectCategoryWithAI(
            ocrResult.data.rawText || '',
            ocrResult.data.extractedData.vendor || '',
            ocrResult.data.extractedData.description || ''
          );
          extractedCategory = this.normalizeCategory(extractedCategory);
        }
      } else {
        console.log('OCR failed, category will default to "other"');
      }
      
      console.log('Final extracted category:', extractedCategory);

      // Helper function to normalize dates
      const normalizeDate = (dateValue) => {
        if (!dateValue) return null;
        if (dateValue instanceof Date) return dateValue;
        if (typeof dateValue === 'string') {
          const parsed = new Date(dateValue);
          return isNaN(parsed.getTime()) ? null : parsed;
        }
        return null;
      };

      // 3. Create comprehensive bill data with proper defaults
      const comprehensiveBillData = {
        userId,
        // Essential fields with proper defaults
        vendor: billData.vendor || (ocrResult.success ? ocrResult.data?.extractedData?.vendor : null) || 'Unknown Vendor',
        amount: billData.amount || (ocrResult.success ? ocrResult.data?.extractedData?.amount : null) || 0,
        // Bill/Invoice Date - prioritize extracted date from OCR, normalize to Date object
        date: normalizeDate(billData.date) || (ocrResult.success && ocrResult.data?.extractedData?.date ? normalizeDate(ocrResult.data.extractedData.date) : new Date()),
        // Due Date - from OCR or billData, normalize to Date object
        dueDate: normalizeDate(billData.dueDate) || (ocrResult.success && ocrResult.data?.extractedData?.dueDate ? normalizeDate(ocrResult.data.extractedData.dueDate) : null),
        // Paid Date - only if bill is paid and extracted from OCR or provided manually
        // For pending bills, paidDate should always be null
        paidDate: (billData.status === 'paid') 
          ? (normalizeDate(billData.paidDate) || (ocrResult.success && ocrResult.data?.extractedData?.paidDate ? normalizeDate(ocrResult.data.extractedData.paidDate) : null))
          : null,
        status: billData.status || 'pending',
        // Use manual category if provided, otherwise use AI-extracted category
        category: billData.category || extractedCategory,
        
        // Additional fields
        description: billData.description || (ocrResult.success ? ocrResult.data?.extractedData?.description : null) || '',
        invoiceNumber: billData.invoiceNumber || (ocrResult.success ? ocrResult.data?.extractedData?.invoiceNumber : null) || '',
        tags: billData.tags || [],
        notes: billData.notes || '',
        
        // OCR data from Gemini 2.5 Flash
        ocrProcessed: ocrResult.success,
        ocrConfidence: ocrResult.success ? (ocrResult.data?.confidence || 95) : 95,
        ocrEngine: ocrResult.success ? (ocrResult.data?.ocrEngine || 'gemini-2.5-flash') : 'gemini-2.5-flash',
        ocrData: ocrResult.success ? ocrResult.data : null,
        
        // File metadata (no actual file stored)
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type,
        
        // Metadata
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        
        // Analytics data
        views: 0,
        lastViewed: null,
        
        // Sync data
        synced: true,
        syncTimestamp: serverTimestamp()
      };

      console.log('Comprehensive bill data to store:', comprehensiveBillData);

      // 4. Create bill document with comprehensive data
      const billRef = await addDoc(collection(db, this.billsCollection), comprehensiveBillData);

      console.log('Bill created successfully with ID:', billRef.id);
      
      return {
        success: true,
        billId: billRef.id,
        ocrResult,
        extractedData: ocrResult.success ? ocrResult.data?.extractedData : null
      };
    } catch (error) {
      console.error('Error processing bill with Gemini 2.5 Flash:', error);
      
      // Provide more specific error messages
      let errorMessage = 'Failed to process bill';
      
      if (error.message && error.message.includes('File size too large')) {
        errorMessage = 'File size too large. Maximum size is 10MB.';
      } else if (error.message && error.message.includes('Invalid file provided')) {
        errorMessage = 'Invalid file provided. Please select a valid file.';
      } else if (error.message && error.message.includes('Gemini')) {
        errorMessage = 'Failed to extract data from file. Please try again or check file format.';
      } else {
        errorMessage = error.message || 'Unknown error occurred. Please try again.';
      }
      
      return {
        success: false,
        error: errorMessage,
        originalError: error.message,
        errorCode: error.code
      };
    }
  }

  // Process file with Gemini 2.5 Flash API
  async processWithGemini(file) {
    try {
      console.log('Starting Gemini processing for file:', file.name);
      
      // Convert file to base64
      const base64 = await this.fileToBase64(file);
      
      // Prepare the request to Gemini 2.5 Flash API
      const geminiApiKey = 'AIzaSyAbVNgxHIiCYCsh96ceidpLWjfGeN-bY_8';
      const geminiApiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey}`;
      
      // Prepare the request body
      const requestBody = {
        contents: [{
          parts: [
            {
              text: `You are an expert at analyzing bills and invoices. Extract ALL the following information from this bill/invoice image or PDF:

IMPORTANT - Category Detection (PRIORITY):
Carefully analyze the bill to determine its category. Look at:
- Vendor/business name (e.g., "BSNL", "Airtel" → telecommunications)
- Items/services listed (e.g., "electricity units" → utilities)
- Type of transaction (e.g., "fuel" → transportation)
- Business context (e.g., "pharmacy" → healthcare)

Categories (choose ONLY ONE that best fits):
1. utilities - Electricity, water, gas, power bills, meter readings, discom, energy supply
2. groceries - Food items, supermarket, provisions, vegetables, fruits, dairy, bakery, grocery store purchases
3. transportation - Fuel, petrol, diesel, taxi, uber, ola, bus tickets, train tickets, metro, parking, toll
4. healthcare - Hospital, clinic, medical center, pharmacy, medicine, doctor consultation, diagnostic tests, lab tests
5. entertainment - Restaurant, hotel, movie, cinema, theater, gym, sports club, cafe, bar, dining
6. telecommunications - Mobile recharge, phone bills, internet, broadband, telecom services (Airtel, Jio, Vi, BSNL, etc.)
7. banking - Bank transactions, ATM fees, transfers, deposits, withdrawals, loan EMI, account charges
8. insurance - Insurance premiums, policy payments, life insurance, health insurance, vehicle insurance
9. education - School fees, college fees, tuition, books, stationery, training courses, university fees
10. retail - Electronics, mobile phones, computers, furniture, clothing, fashion, jewelry, appliances, shopping
11. rent - House rent, office rent, property rental, lease payments
12. other - Anything that doesn't clearly fit the above categories

Extract and return this data in JSON format:
{
  "vendor": "company/vendor/merchant name",
  "amount": total amount as number (without currency symbol),
  "date": "YYYY-MM-DD format (BILL/INVOICE DATE - the date when the bill was issued/generated, look for 'Invoice Date', 'Bill Date', 'Date', 'Issued On', 'Generated On')",
  "dueDate": "YYYY-MM-DD format (payment due date if available, look for 'Due Date', 'Payment Due', 'Due On', 'Pay By', otherwise null)",
  "paidDate": "YYYY-MM-DD format (PAYMENT DATE - date when payment was made/received. ONLY extract if there are clear payment confirmations like 'Paid Date', 'Payment Date', 'Received Date', 'Paid On', 'Payment Received On', 'Payment Made On', 'Received On', or if bill shows 'PAID' status with a date next to it. If no payment confirmation is visible, set to null)",
  "invoiceNumber": "invoice/bill number if available, otherwise null",
  "description": "brief description or main items/services",
  "category": "ONE of the 12 categories listed above (utilities, groceries, transportation, healthcare, entertainment, telecommunications, banking, insurance, education, retail, rent, or other)"
}

CRITICAL DATE EXTRACTION RULES:
1. "date" = BILL/INVOICE DATE (when bill was created/issued):
   - Look for: "Invoice Date", "Bill Date", "Date", "Issued On", "Generated On", "Created On"
   - This is usually the oldest/earliest date on the bill
   - Format as YYYY-MM-DD

2. "dueDate" = PAYMENT DUE DATE (when payment should be made):
   - Look for: "Due Date", "Payment Due", "Due On", "Pay By", "Last Date", "Payment Due By"
   - Format as YYYY-MM-DD or null if not found

3. "paidDate" = PAYMENT DATE (when payment was actually made):
   - ONLY extract if bill clearly shows payment was made
   - Look for: "Paid Date", "Payment Date", "Received Date", "Paid On", "Payment Received On", "Payment Made On", "Received On"
   - Also check if bill shows "PAID" status with a date field
   - If bill is a receipt showing payment confirmation, extract the receipt date as paidDate
   - If no payment confirmation, set to null
   - Format as YYYY-MM-DD or null

IMPORTANT: 
- All three dates (date, dueDate, paidDate) are DIFFERENT and should be extracted separately
- "date" is mandatory (bill/invoice date)
- "dueDate" and "paidDate" can be null if not found
- The category field is MANDATORY. Always provide a category even if uncertain.`
            },
            {
              inline_data: {
                mime_type: file.type,
                data: base64.split(',')[1] // Remove data URL prefix
              }
            }
          ]
        }]
      };

      // Send the request to Gemini API
      const response = await fetch(geminiApiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Gemini API error:', errorText);
        throw new Error(`Gemini processing failed: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      console.log('Gemini API response:', result);

      // Parse the response
      const geminiText = result.candidates[0].content.parts[0].text;
      console.log('Extracted text from Gemini:', geminiText);

      // Try to extract JSON from the response
      const jsonMatch = geminiText.match(/\{[\s\S]*\}/);
      let extractedData = null;

      if (jsonMatch) {
        try {
          extractedData = JSON.parse(jsonMatch[0]);
          console.log('Parsed extracted data:', extractedData);
          
          // Validate and normalize category
          if (!extractedData.category || extractedData.category === 'null' || extractedData.category === null) {
            console.log('Category not found in JSON, extracting from text analysis...');
            extractedData.category = this.detectCategoryWithAI(
              geminiText,
              extractedData.vendor || '',
              extractedData.description || ''
            );
          } else {
            // Normalize category to lowercase and validate
            extractedData.category = this.normalizeCategory(extractedData.category);
          }
          
          // Validate and normalize dates
          if (extractedData.date && typeof extractedData.date === 'string') {
            try {
              extractedData.date = new Date(extractedData.date);
            } catch (e) {
              console.warn('Invalid date format:', extractedData.date);
              extractedData.date = null;
            }
          }
          
          if (extractedData.dueDate && typeof extractedData.dueDate === 'string') {
            try {
              extractedData.dueDate = new Date(extractedData.dueDate);
            } catch (e) {
              console.warn('Invalid dueDate format:', extractedData.dueDate);
              extractedData.dueDate = null;
            }
          }
          
          if (extractedData.paidDate && typeof extractedData.paidDate === 'string') {
            try {
              extractedData.paidDate = new Date(extractedData.paidDate);
            } catch (e) {
              console.warn('Invalid paidDate format:', extractedData.paidDate);
              extractedData.paidDate = null;
            }
          }
          
          console.log('Final extracted data with category and dates:', {
            vendor: extractedData.vendor,
            amount: extractedData.amount,
            date: extractedData.date,
            dueDate: extractedData.dueDate,
            paidDate: extractedData.paidDate,
            category: extractedData.category
          });
          
          // Log date extraction details
          if (extractedData.date) {
            console.log('✓ Bill/Invoice Date extracted:', extractedData.date);
          }
          if (extractedData.dueDate) {
            console.log('✓ Due Date extracted:', extractedData.dueDate);
          }
          if (extractedData.paidDate) {
            console.log('✓ Paid Date extracted:', extractedData.paidDate);
          } else {
            console.log('✗ Paid Date not found (bill may not show payment confirmation)');
          }
        } catch (e) {
          console.error('Error parsing JSON from Gemini response:', e);
          // Fall back to text-based extraction
          extractedData = this.extractBillDataFromText(geminiText);
        }
      } else {
        // If no JSON found, extract from text
        extractedData = this.extractBillDataFromText(geminiText);
      }
      
      // Ensure category is always present
      if (!extractedData.category) {
        console.log('Category missing, using AI detection as fallback...');
        extractedData.category = this.detectCategoryWithAI(
          geminiText,
          extractedData.vendor || '',
          extractedData.description || ''
        );
      }

      return {
        success: true,
        data: {
          rawText: geminiText,
          confidence: 95, // Gemini has high confidence
          ocrEngine: 'gemini-2.5-flash',
          extractedData: extractedData,
          processedAt: new Date().toISOString()
        }
      };

    } catch (error) {
      console.error('Gemini processing error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Extract bill data from text using patterns
  extractBillDataFromText(text) {
    console.log('Extracting data from text:', text);

    const extractedData = {
      vendor: null,
      amount: null,
      date: null,
      dueDate: null,
      paidDate: null,
      invoiceNumber: null,
      description: null,
      category: null
    };

    // Extract vendor name
    const vendorMatch = text.match(/(?:vendor|company|name|merchant)[\s:]*([A-Z][A-Za-z\s&.,]+)/i);
    if (vendorMatch && vendorMatch[1]) {
      extractedData.vendor = vendorMatch[1].trim();
    }

    // Extract amount
    const amountMatch = text.match(/(?:amount|total)[\s:]*[₹Rs$]?\s?([\d,]+\.?\d*)/i);
    if (amountMatch && amountMatch[1]) {
      const cleanAmount = amountMatch[1].replace(/,/g, '');
      extractedData.amount = parseFloat(cleanAmount);
    }

    // Extract bill/invoice date (priority patterns for bill date)
    const billDatePatterns = [
      /(?:invoice\s+date|bill\s+date|date|issued\s+on|generated\s+on|created\s+on)[\s:]*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i,
      /(?:invoice\s+date|bill\s+date)[\s:]*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i,
      /(?:date)[\s:]*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i
    ];
    
    for (const pattern of billDatePatterns) {
      const billDateMatch = text.match(pattern);
      if (billDateMatch && billDateMatch[1]) {
        try {
          extractedData.date = new Date(billDateMatch[1]);
          break;
        } catch (e) {
          // Invalid date, continue
        }
      }
    }
    
    // If no specific bill date found, try to get first date (usually bill date)
    if (!extractedData.date) {
    const dateMatch = text.match(/(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/);
    if (dateMatch && dateMatch[1]) {
        try {
      extractedData.date = new Date(dateMatch[1]);
        } catch (e) {
          // Invalid date
        }
      }
    }
    
    // Extract due date
    const dueDatePatterns = [
      /(?:due\s+date|payment\s+due|due\s+on|pay\s+by|last\s+date|payment\s+due\s+by)[\s:]*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i,
      /(?:due\s+date|due\s+on)[\s:]*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i
    ];
    
    for (const pattern of dueDatePatterns) {
      const dueDateMatch = text.match(pattern);
      if (dueDateMatch && dueDateMatch[1]) {
        try {
          extractedData.dueDate = new Date(dueDateMatch[1]);
          break;
        } catch (e) {
          // Invalid date, continue
        }
      }
    }

    // Extract paid date (only if payment confirmation is visible)
    const paidDatePatterns = [
      /(?:paid\s+date|payment\s+date|received\s+date|paid\s+on|payment\s+received\s+on|payment\s+made\s+on|received\s+on)[\s:]*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i,
      /(?:paid|payment\s+received|received)[\s:]+(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i,
      // Check if bill shows "PAID" status with date
      /(?:paid|payment\s+status)[\s:]*[\w\s]*[\s:]*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i
    ];
    
    for (const pattern of paidDatePatterns) {
      const paidDateMatch = text.match(pattern);
      if (paidDateMatch && paidDateMatch[1]) {
        try {
          extractedData.paidDate = new Date(paidDateMatch[1]);
          break;
        } catch (e) {
          // Invalid date, continue
        }
      }
    }
    
    // Additional check: If text contains payment confirmation words, look for nearby dates
    if ((/paid|payment\s+received|received/i.test(text)) && !extractedData.paidDate) {
      // Look for date patterns near payment keywords
      const paymentDatePattern = /(?:paid|payment|received)[\s\w]*?(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i;
      const paymentDateMatch = text.match(paymentDatePattern);
      if (paymentDateMatch && paymentDateMatch[1]) {
        try {
          extractedData.paidDate = new Date(paymentDateMatch[1]);
        } catch (e) {
          // Invalid date
        }
      }
    }

    // Extract invoice number
    const invoiceMatch = text.match(/(?:invoice\s*no|invoice\s*number|inv\s*no)[\s:]*([A-Za-z0-9\-]+)/i);
    if (invoiceMatch && invoiceMatch[1]) {
      extractedData.invoiceNumber = invoiceMatch[1].trim();
    }

    // Extract description (take first non-empty line after "description" or "items")
    const descMatch = text.match(/(?:description|items)[\s:]*([^\n]+)/i);
    if (descMatch && descMatch[1]) {
      extractedData.description = descMatch[1].trim();
    }

    // Extract category from AI response if present
    const categoryMatch = text.match(/(?:category|type)[\s:]*["']?([a-z\s]+)["']?/i);
    if (categoryMatch && categoryMatch[1]) {
      extractedData.category = this.normalizeCategory(categoryMatch[1].trim());
    } else {
      // Use AI-powered category detection
      const detectedCategory = this.detectCategoryWithAI(text, extractedData.vendor, extractedData.description);
      extractedData.category = this.normalizeCategory(detectedCategory);
    }

    return extractedData;
  }

  // Normalize and validate category
  normalizeCategory(category) {
    if (!category) return 'other';
    
    const categoryLower = category.toLowerCase().trim();
    const validCategories = {
      'utilities': 'utilities',
      'utility': 'utilities',
      'electricity': 'utilities',
      'water': 'utilities',
      'gas': 'utilities',
      'power': 'utilities',
      
      'groceries': 'groceries',
      'grocery': 'groceries',
      'food': 'groceries',
      'supermarket': 'groceries',
      
      'transportation': 'transportation',
      'transport': 'transportation',
      'fuel': 'transportation',
      'petrol': 'transportation',
      'diesel': 'transportation',
      'taxi': 'transportation',
      
      'healthcare': 'healthcare',
      'health': 'healthcare',
      'medical': 'healthcare',
      'hospital': 'healthcare',
      'pharmacy': 'healthcare',
      
      'entertainment': 'entertainment',
      'restaurant': 'entertainment',
      'hotel': 'entertainment',
      'movie': 'entertainment',
      'cinema': 'entertainment',
      'gym': 'entertainment',
      
      'telecommunications': 'telecommunications',
      'telecom': 'telecommunications',
      'mobile': 'telecommunications',
      'phone': 'telecommunications',
      'internet': 'telecommunications',
      'broadband': 'telecommunications',
      
      'banking': 'banking',
      'bank': 'banking',
      'finance': 'banking',
      
      'insurance': 'insurance',
      
      'education': 'education',
      'school': 'education',
      'college': 'education',
      'university': 'education',
      
      'retail': 'retail',
      'shopping': 'retail',
      'electronics': 'retail',
      
      'rent': 'rent',
      'rental': 'rent',
      'lease': 'rent',
      
      'other': 'other'
    };
    
    // Check for exact match
    if (validCategories[categoryLower]) {
      return validCategories[categoryLower];
    }
    
    // Check for partial match
    for (const [key, value] of Object.entries(validCategories)) {
      if (categoryLower.includes(key) || key.includes(categoryLower)) {
        return value;
      }
    }
    
    return 'other';
  }

  // AI-powered category detection using text analysis
  detectCategoryWithAI(text, vendor, description) {
    const textLower = (text || '').toLowerCase();
    const vendorLower = (vendor || '').toLowerCase();
    const descLower = (description || '').toLowerCase();
    const combinedText = `${textLower} ${vendorLower} ${descLower}`;

    // Enhanced category detection with AI-like analysis
    const categoryKeywords = {
      utilities: ['electricity', 'power', 'water', 'gas', 'utility', 'meter', 'discom', 'power distribution', 'electricity board', 'units', 'kwh', 'tariff', 'connection', 'supply'],
      groceries: ['grocery', 'food', 'supermarket', 'mart', 'store', 'provisions', 'vegetables', 'fruits', 'dairy', 'bakery', 'meat', 'fish', 'chicken', 'rice', 'wheat', 'flour', 'oil', 'spices', 'pulses', 'grains', 'food', 'grocery store'],
      transportation: ['fuel', 'petrol', 'diesel', 'taxi', 'uber', 'ola', 'transport', 'bus', 'train', 'metro', 'parking', 'toll', 'auto', 'cab', 'ride', 'fare', 'ticket', 'booking', 'travel', 'journey', 'railway'],
      healthcare: ['hospital', 'clinic', 'medical', 'pharmacy', 'doctor', 'health', 'medicine', 'prescription', 'lab', 'diagnostic', 'treatment', 'surgery', 'consultation', 'therapy', 'vaccination', 'checkup', 'scan', 'test', 'x-ray'],
      entertainment: ['movie', 'cinema', 'restaurant', 'hotel', 'entertainment', 'theater', 'show', 'concert', 'sports', 'gym', 'club', 'bar', 'cafe', 'dining', 'party', 'event', 'ticket', 'booking'],
      telecommunications: ['mobile', 'phone', 'internet', 'broadband', 'telecom', 'data', 'sms', 'calling', 'recharge', 'postpaid', 'prepaid', 'sim', 'network', 'airtel', 'jio', 'vi', 'bsnl', 'vodafone', 'reliance'],
      banking: ['bank', 'atm', 'transaction', 'transfer', 'deposit', 'withdrawal', 'credit', 'debit', 'loan', 'emi', 'account', 'balance', 'statement', 'cheque', 'card', 'payment', 'finance'],
      insurance: ['insurance', 'premium', 'policy', 'claim', 'coverage', 'life insurance', 'health insurance', 'vehicle insurance', 'motor insurance', 'term insurance', 'ulip', 'endowment'],
      education: ['school', 'college', 'university', 'tuition', 'fees', 'education', 'course', 'training', 'books', 'stationery', 'uniform', 'exam', 'admission', 'library', 'hostel'],
      retail: ['electronics', 'mobile', 'computer', 'laptop', 'phone', 'appliance', 'furniture', 'clothing', 'fashion', 'footwear', 'jewelry', 'watch', 'accessories', 'gadgets', 'device', 'shopping'],
      rent: ['rent', 'house rent', 'office rent', 'property rent', 'lease', 'rental', 'tenant']
    };

    // Calculate scores for each category
    let bestCategory = 'other';
    let maxScore = 0;

    for (const [category, keywords] of Object.entries(categoryKeywords)) {
      let score = 0;
      
      keywords.forEach(keyword => {
        const keywordRegex = new RegExp(`\\b${keyword}\\b`, 'i');
        
        // Check in combined text
        if (keywordRegex.test(combinedText)) {
          // Weight by keyword specificity
          if (keyword.length > 10) score += 5; // Very specific keywords
          else if (keyword.length > 7) score += 3; // Specific keywords
          else if (keyword.length > 5) score += 2; // Medium keywords
          else score += 1; // Short keywords
        }
      });

      // Bonus score if vendor name contains category-related words
      if (vendor) {
        const vendorCategoryWords = {
          utilities: ['power', 'electric', 'water', 'gas', 'utility', 'discom', 'board'],
          groceries: ['mart', 'supermarket', 'store', 'food', 'provisions'],
          transportation: ['fuel', 'petrol', 'taxi', 'transport', 'railway'],
          healthcare: ['hospital', 'clinic', 'pharmacy', 'medical', 'health'],
          entertainment: ['restaurant', 'hotel', 'cinema', 'gym'],
          telecommunications: ['telecom', 'mobile', 'phone', 'broadband', 'airtel', 'jio'],
          banking: ['bank', 'atm', 'finance'],
          insurance: ['insurance'],
          education: ['school', 'college', 'university'],
          retail: ['electronics', 'furniture', 'clothing', 'fashion'],
          rent: ['rent', 'property', 'lease']
        };

        if (vendorCategoryWords[category]) {
          vendorCategoryWords[category].forEach(word => {
            if (vendorLower.includes(word)) {
              score += 10; // High bonus for vendor name match
            }
          });
        }
      }

      if (score > maxScore) {
        maxScore = score;
        bestCategory = category;
      }
    }

    // Validate category is from our list
    const validCategories = ['utilities', 'groceries', 'transportation', 'healthcare', 'entertainment', 'telecommunications', 'banking', 'insurance', 'education', 'retail', 'rent', 'other'];
    if (!validCategories.includes(bestCategory)) {
      bestCategory = 'other';
    }

    return bestCategory;
  }

  // Transform server response to match expected format
  transformServerResponse(result) {
    return {
      success: true,
      data: {
        rawText: result.data.rawText,
        cleanedText: result.data.cleanedText,
        confidence: result.data.confidence || 85,
        ocrEngine: result.data.ocrEngine || 'ocrspace',
        extractedData: {
          vendor: result.data.companyName,
          amount: result.data.totalAmount,
          date: result.data.date,
          category: result.data.category
        },
        processedAt: new Date().toISOString()
      }
    };
  }

  // Convert file to base64
  fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result);
      reader.onerror = error => reject(error);
    });
  }

  // Old OCR methods removed - now using Gemini 2.5 Flash API for extraction

  // Update bill with OCR results
  async updateBillWithOCRResults(billId, ocrData) {
    try {
      const billRef = doc(db, this.billsCollection, billId);
      
      const updateData = {
        ocrProcessed: true,
        ocrConfidence: ocrData.confidence,
        ocrData: ocrData,
        status: 'pending',
        updatedAt: serverTimestamp()
      };

      // Update with extracted data if available
      if (ocrData.extractedData) {
        const extracted = ocrData.extractedData;
        if (extracted.vendor) updateData.vendor = extracted.vendor;
        if (extracted.amount) updateData.amount = extracted.amount;
        if (extracted.date) updateData.date = extracted.date;
        if (extracted.dueDate) updateData.dueDate = extracted.dueDate;
        if (extracted.invoiceNumber) updateData.invoiceNumber = extracted.invoiceNumber;
        if (extracted.description) updateData.description = extracted.description;
      }

      await updateDoc(billRef, updateData);

      // Store OCR result separately for analytics
      await this.storeOCRResult(billId, ocrData);

      return {
        success: true,
        billId
      };
    } catch (error) {
      console.error('Error updating bill with OCR results:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Store OCR result for analytics
  async storeOCRResult(billId, ocrData) {
    try {
      await addDoc(collection(db, this.ocrResultsCollection), {
        billId,
        confidence: ocrData.confidence,
        rawText: ocrData.rawText,
        extractedData: ocrData.extractedData,
        processedAt: serverTimestamp(),
        createdAt: serverTimestamp()
      });

      return { success: true };
    } catch (error) {
      console.error('Error storing OCR result:', error);
      return { success: false, error: error.message };
    }
  }

  // ==================== REAL-TIME ANALYTICS ====================

  // Subscribe to bills analytics
  subscribeToBillsAnalytics(userId, callback) {
    const q = query(
      collection(db, this.billsCollection),
      where('userId', '==', userId)
    );

    return onSnapshot(q, (snapshot) => {
      const bills = [];
      snapshot.forEach((doc) => {
        bills.push({
          id: doc.id,
          ...doc.data(),
          createdAt: doc.data().createdAt?.toDate?.() || new Date(),
          dueDate: doc.data().dueDate?.toDate?.() || new Date(),
        });
      });

      // Calculate analytics
      const analytics = this.calculateBillsAnalytics(bills);
      callback(analytics);
    }, (error) => {
      console.error('Error fetching bills analytics:', error);
      callback(null);
    });
  }

  // Calculate comprehensive bills analytics
  calculateBillsAnalytics(bills) {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const analytics = {
      totalBills: bills.length,
      totalAmount: 0,
      paidBills: 0,
      pendingBills: 0,
      overdueBills: 0,
      monthlyBills: 0,
      monthlyAmount: 0,
      categoryBreakdown: {},
      vendorBreakdown: {},
      ocrStats: {
        processed: 0,
        averageConfidence: 0,
        highConfidence: 0
      },
      // Additional analytics
      recentBills: 0,
      averageBillAmount: 0,
      topVendor: null,
      topCategory: null,
      statusDistribution: {},
      monthlyTrend: {},
      yearlyTrend: {}
    };

    bills.forEach(bill => {
      // Amount calculations - ensure amount is a valid number
      const billAmount = Number(bill.amount) || 0;
      if (billAmount && !isNaN(billAmount)) {
        analytics.totalAmount += billAmount;
        
        // Monthly calculations
        const billDate = bill.createdAt || bill.dueDate;
        if (billDate && typeof billDate.getMonth === 'function' && billDate.getMonth() === currentMonth && billDate.getFullYear() === currentYear) {
          analytics.monthlyBills++;
          analytics.monthlyAmount += billAmount;
        }

        // Recent bills (last 7 days)
        if (billDate) {
          const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          if (billDate > sevenDaysAgo) {
            analytics.recentBills++;
          }

          // Monthly trend
          const monthKey = `${billDate.getFullYear()}-${billDate.getMonth() + 1}`;
          analytics.monthlyTrend[monthKey] = (analytics.monthlyTrend[monthKey] || 0) + billAmount;
        }
      }

      // Status calculations
      if (bill.status === 'paid') {
        analytics.paidBills++;
      } else if (bill.status === 'pending') {
        analytics.pendingBills++;
        
        // Check if overdue - ensure dueDate is a valid date object
        if (bill.dueDate && typeof bill.dueDate.getTime === 'function' && new Date(bill.dueDate) < now) {
          analytics.overdueBills++;
        }
      }

      // Status distribution
      analytics.statusDistribution[bill.status] = (analytics.statusDistribution[bill.status] || 0) + 1;

      // Category breakdown
      if (bill.category) {
        analytics.categoryBreakdown[bill.category] = (analytics.categoryBreakdown[bill.category] || 0) + 1;
      }

      // Vendor breakdown
      if (bill.vendor) {
        analytics.vendorBreakdown[bill.vendor] = (analytics.vendorBreakdown[bill.vendor] || 0) + 1;
      }

      // OCR stats
      if (bill.ocrProcessed) {
        analytics.ocrStats.processed++;
        if (bill.ocrConfidence) {
          analytics.ocrStats.averageConfidence += bill.ocrConfidence;
          if (bill.ocrConfidence > 80) {
            analytics.ocrStats.highConfidence++;
          }
        }
      }
    });

    // Calculate averages and top items
    if (analytics.totalBills > 0) {
      analytics.averageBillAmount = analytics.totalAmount / analytics.totalBills;
    }

    if (analytics.ocrStats.processed > 0) {
      analytics.ocrStats.averageConfidence = analytics.ocrStats.averageConfidence / analytics.ocrStats.processed;
    }
    
    // Find top vendor and category
    analytics.topVendor = Object.keys(analytics.vendorBreakdown).reduce((a, b) => 
      analytics.vendorBreakdown[a] > analytics.vendorBreakdown[b] ? a : b, null);
    
    analytics.topCategory = Object.keys(analytics.categoryBreakdown).reduce((a, b) => 
      analytics.categoryBreakdown[a] > analytics.categoryBreakdown[b] ? a : b, null);

    return analytics;
  }

  // ==================== BATCH OPERATIONS ====================

  // Batch update multiple bills
  async batchUpdateBills(updates) {
    try {
      const batch = writeBatch(db);
      
      updates.forEach(update => {
        const billRef = doc(db, this.billsCollection, update.billId);
        batch.update(billRef, {
          ...update.data,
          updatedAt: serverTimestamp()
        });
      });

      await batch.commit();
      return { success: true };
    } catch (error) {
      console.error('Error batch updating bills:', error);
      return { success: false, error: error.message };
    }
  }

  // ==================== UTILITY METHODS ====================

  // Get user's bills with filters
  async getBills(userId, filters = {}) {
    try {
      let q = query(
        collection(db, this.billsCollection),
        where('userId', '==', userId),
        orderBy('createdAt', 'desc')
      );

      if (filters.status) {
        q = query(q, where('status', '==', filters.status));
      }

      if (filters.category) {
        q = query(q, where('category', '==', filters.category));
      }

      if (filters.limit) {
        q = query(q, limit(filters.limit));
      }

      const snapshot = await getDocs(q);
      const bills = [];
      
      snapshot.forEach((doc) => {
        bills.push({
          id: doc.id,
          ...doc.data(),
          createdAt: doc.data().createdAt?.toDate?.() || new Date(),
          updatedAt: doc.data().updatedAt?.toDate?.() || new Date(),
          dueDate: doc.data().dueDate?.toDate?.() || new Date(),
        });
      });

      return {
        success: true,
        data: bills
      };
    } catch (error) {
      console.error('Error getting bills:', error);
      return {
        success: false,
        error: error.message,
        data: []
      };
    }
  }

  // Search bills
  async searchBills(userId, searchTerm) {
    try {
      const q = query(
        collection(db, this.billsCollection),
        where('userId', '==', userId),
        orderBy('createdAt', 'desc')
      );

      const snapshot = await getDocs(q);
      const bills = [];
      
      snapshot.forEach((doc) => {
        const billData = {
          id: doc.id,
          ...doc.data(),
          createdAt: doc.data().createdAt?.toDate?.() || new Date(),
          updatedAt: doc.data().updatedAt?.toDate?.() || new Date(),
          dueDate: doc.data().dueDate?.toDate?.() || new Date(),
        };

        // Simple text search
        const searchableText = [
          billData.vendor,
          billData.description,
          billData.invoiceNumber,
          billData.category
        ].join(' ').toLowerCase();

        if (searchableText.includes(searchTerm.toLowerCase())) {
          bills.push(billData);
        }
      });

      return {
        success: true,
        data: bills
      };
    } catch (error) {
      console.error('Error searching bills:', error);
      return {
        success: false,
        error: error.message,
        data: []
      };
    }
  }
}

// Create singleton instance
const firebaseService = new FirebaseService();

export default firebaseService;
