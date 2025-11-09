import Tesseract from 'tesseract.js';
import { toast } from 'react-hot-toast';

class OCRService {
  constructor() {
    this.worker = null;
    this.isProcessing = false;
  }

  // Initialize Tesseract worker
  async initializeWorker() {
    if (!this.worker) {
      try {
        this.worker = await Tesseract.createWorker('eng', 1, {
          logger: (m) => {
            if (m.status === 'recognizing text') {
              console.log(`OCR Progress: ${Math.round(m.progress * 100)}%`);
            }
          }
        });
        await this.worker.load();
        await this.worker.loadLanguage('eng');
        await this.worker.initialize('eng');
      } catch (error) {
        console.error('Failed to initialize OCR worker:', error);
        throw new Error('Failed to initialize OCR service');
      }
    }
    return this.worker;
  }

  // Extract text from image
  async extractTextFromImage(imageFile, onProgress = null) {
    if (this.isProcessing) {
      throw new Error('OCR is already processing another image');
    }

    this.isProcessing = true;
    
    try {
      const worker = await this.initializeWorker();
      
      const { data } = await worker.recognize(imageFile, {
        logger: (m) => {
          if (onProgress && m.status === 'recognizing text') {
            onProgress(Math.round(m.progress * 100));
          }
        }
      });

      this.isProcessing = false;
      return {
        text: data.text,
        confidence: data.confidence,
        words: data.words,
        lines: data.lines
      };
    } catch (error) {
      this.isProcessing = false;
      console.error('OCR extraction failed:', error);
      throw new Error('Failed to extract text from image');
    }
  }

  // Parse bill data from extracted text
  parseBillData(ocrResult) {
    const { text, confidence, words } = ocrResult;
    
    // Focus on essential fields: Vendor Name, Date, Total Amount
    const patterns = {
      // Total amount patterns (prioritize "total", "amount due", etc.)
      amount: [
        /(?:total|amount\s+due|grand\s+total|net\s+amount|final\s+amount)[\s:]*[₹Rs]?\s?([\d,]+\.?\d*)/gi,
        /[₹Rs]\s?([\d,]+\.?\d*)/g,
        /([\d,]+\.?\d*)\s*(?:INR|₹|Rs)/gi
      ],
      // Date patterns (invoice date, bill date)
      date: [
        /(?:date|invoice\s+date|bill\s+date|issued\s+on)[\s:]*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/gi,
        /(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/g,
        /(\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{4})/gi
      ],
      // Vendor name patterns (company name at top)
      vendor: [
        /^([A-Z][A-Za-z\s&.,]+(?:Ltd|Limited|Pvt|Private|Corp|Corporation|Company|Co\.|Inc\.|LLC))/i,
        /^([A-Z][A-Za-z\s&.,]+)/,
        /(?:from|bill\s+from|vendor|company)[\s:]*([A-Z][A-Za-z\s&.,]+)/i
      ]
    };

    const extractedData = {
      vendor: this.extractField(text, patterns.vendor),
      amount: this.extractAmount(text, patterns.amount),
      date: this.extractDate(text, patterns.date),
      rawText: text,
      confidence: confidence
    };

    return extractedData;
  }

  // Extract specific field using patterns
  extractField(text, patterns) {
    for (const pattern of patterns) {
      const matches = text.match(pattern);
      if (matches && matches.length > 0) {
        // Clean up the extracted text
        let result = matches[0].replace(/^(?:total|amount|due|balance|sum|date|invoice|bill|from|vendor|company|merchant|no|number)[\s#:]*/gi, '').trim();
        result = result.replace(/[^\w\s\-.,&]/g, '').trim();
        if (result.length > 0) {
          return result;
        }
      }
    }
    return null;
  }

  // Extract amount with currency detection
  extractAmount(text, patterns) {
    let totalAmount = null;
    let maxAmount = 0;

    for (const pattern of patterns) {
      const matches = [...text.matchAll(pattern)];
      if (matches.length > 0) {
        for (const match of matches) {
          const amountText = match[0];
          const amountStr = match[1] || amountText;
          
          // Extract numeric value
          const numericMatch = amountStr.match(/[\d,]+\.?\d*/);
          if (numericMatch) {
            const amount = parseFloat(numericMatch[0].replace(/,/g, ''));
            
            // Prioritize amounts with "total" keywords
            const isTotalAmount = /total|amount\s+due|grand\s+total|net\s+amount|final\s+amount/i.test(amountText);
            
            if (isTotalAmount || amount > maxAmount) {
              maxAmount = amount;
              totalAmount = {
                value: amount,
                currency: 'INR',
                formatted: `₹${amount.toFixed(2)}`
              };
            }
          }
        }
      }
    }
    
    return totalAmount;
  }

  // Extract date and parse it
  extractDate(text, patterns) {
    for (const pattern of patterns) {
      const matches = text.match(pattern);
      if (matches && matches.length > 0) {
        const dateText = matches[0];
        
        // Try different date formats
        const dateFormats = [
          /(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/,
          /(\d{1,2})\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{4})/i,
          /(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2}),?\s+(\d{4})/i
        ];

        for (const format of dateFormats) {
          const match = dateText.match(format);
          if (match) {
            try {
              let date;
              if (format.source.includes('jan|feb')) {
                // Month name format
                const monthNames = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
                const monthIndex = monthNames.indexOf(match[1].toLowerCase());
                date = new Date(match[3], monthIndex, match[2]);
              } else {
                // Numeric format
                const [, day, month, year] = match;
                const fullYear = year.length === 2 ? (parseInt(year) > 50 ? 1900 + parseInt(year) : 2000 + parseInt(year)) : parseInt(year);
                date = new Date(fullYear, parseInt(month) - 1, parseInt(day));
              }
              
              if (!isNaN(date.getTime())) {
                return {
                  raw: dateText,
                  parsed: date.toISOString().split('T')[0],
                  formatted: date.toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                  })
                };
              }
            } catch (error) {
              console.error('Date parsing error:', error);
            }
          }
        }
      }
    }
    return null;
  }

  // Process file (image or PDF) and extract bill data
  async processBillFile(file, onProgress = null) {
    try {
      toast.loading('Processing file...', { id: 'ocr-processing' });
      
      let result;
      
      if (file.type === 'application/pdf') {
        // Handle PDF files
        result = await this.processPDFFile(file, onProgress);
      } else if (file.type.startsWith('image/')) {
        // Handle image files
        result = await this.processImageFile(file, onProgress);
      } else {
        throw new Error('Unsupported file type. Please upload an image or PDF file.');
      }
      
      toast.success('File processed successfully!', { id: 'ocr-processing' });
      
      return {
        success: true,
        data: result,
        fileType: file.type,
        fileName: file.name
      };
    } catch (error) {
      toast.error('Failed to process file: ' + error.message, { id: 'ocr-processing' });
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Process PDF file using server-side OCR
  async processPDFFile(file, onProgress = null) {
    try {
      // Convert file to base64
      const base64 = await this.fileToBase64(file);
      
      // Send to server for processing
      const response = await fetch('/api/ocr/process', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          fileData: base64,
          mimeType: file.type,
          fileName: file.name
        })
      });

      if (!response.ok) {
        throw new Error('Server processing failed');
      }

      const result = await response.json();
      return result.data;
    } catch (error) {
      console.error('PDF processing error:', error);
      throw error;
    }
  }

  // Process image file using client-side OCR
  async processImageFile(file, onProgress = null) {
    try {
      // Extract text using OCR
      const ocrResult = await this.extractTextFromImage(file, onProgress);
      
      // Parse bill data from extracted text
      const billData = this.parseBillData(ocrResult);
      
      return billData;
    } catch (error) {
      console.error('Image processing error:', error);
      throw error;
    }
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

  // Clean up worker
  async terminate() {
    if (this.worker) {
      await this.worker.terminate();
      this.worker = null;
    }
  }

  // Get processing status
  getProcessingStatus() {
    return {
      isProcessing: this.isProcessing,
      hasWorker: !!this.worker
    };
  }
}

// Create singleton instance
const ocrService = new OCRService();

export default ocrService;
