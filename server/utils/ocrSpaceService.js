const axios = require('axios');
const FormData = require('form-data');

class OCRSpaceService {
  constructor() {
    this.apiKey = 'K81968998488957';
    this.baseUrl = 'https://api.ocr.space/parse/image';
  }

  // Process image with OCR.space API
  async processImageWithOCRSpace(imageBuffer, fileName = 'bill.png') {
    try {
      console.log('Processing image with OCR.space API...');
      
      const formData = new FormData();
      formData.append('file', imageBuffer, {
        filename: fileName,
        contentType: 'image/png'
      });
      formData.append('apikey', this.apiKey);
      formData.append('language', 'eng');
      formData.append('isOverlayRequired', 'false');
      formData.append('OCREngine', '2'); // Use OCR Engine 2 for better accuracy
      formData.append('detectOrientation', 'true');
      formData.append('scale', 'true');
      formData.append('OCREngine', '2');
      formData.append('detectOrientation', 'true');
      formData.append('scale', 'true');
      formData.append('isTable', 'false');
      formData.append('isCreateSearchablePdf', 'false');
      formData.append('isSearchablePdfHideTextLayer', 'false');

      const response = await axios.post(this.baseUrl, formData, {
        headers: {
          ...formData.getHeaders(),
        },
        timeout: 30000 // 30 second timeout
      });

      if (response.data.IsErroredOnProcessing) {
        return { 
          success: false, 
          error: response.data.ErrorMessage,
          ocrEngine: 'ocrspace'
        };
      }

      const extractedText = response.data.ParsedResults?.[0]?.ParsedText || '';
      const confidence = response.data.ParsedResults?.[0]?.TextOverlay?.Lines?.[0]?.Words?.[0]?.Confidence || 0;

      console.log('OCR.space extraction completed');
      console.log('Extracted text length:', extractedText.length);
      console.log('Confidence:', confidence);

      return {
        success: true,
        text: extractedText,
        confidence: confidence,
        ocrEngine: 'ocrspace'
      };

    } catch (error) {
      console.error('OCR.space processing error:', error);
      return {
        success: false,
        error: error.message,
        ocrEngine: 'ocrspace'
      };
    }
  }

  // Process PDF with OCR.space API
  async processPDFWithOCRSpace(pdfBuffer, fileName = 'bill.pdf') {
    try {
      console.log('Processing PDF with OCR.space API...');
      
      const formData = new FormData();
      formData.append('file', pdfBuffer, {
        filename: fileName,
        contentType: 'application/pdf'
      });
      formData.append('apikey', this.apiKey);
      formData.append('language', 'eng');
      formData.append('isOverlayRequired', 'false');
      formData.append('OCREngine', '2'); // Use OCR Engine 2 for better accuracy
      formData.append('detectOrientation', 'true');
      formData.append('scale', 'true');
      formData.append('isTable', 'false');
      formData.append('isCreateSearchablePdf', 'false');
      formData.append('isSearchablePdfHideTextLayer', 'false');

      const response = await axios.post(this.baseUrl, formData, {
        headers: {
          ...formData.getHeaders(),
        },
        timeout: 60000 // 60 second timeout for PDFs
      });

      if (response.data.IsErroredOnProcessing) {
        return { 
          success: false, 
          error: response.data.ErrorMessage,
          ocrEngine: 'ocrspace'
        };
      }

      // Combine text from all pages
      let extractedText = '';
      let totalConfidence = 0;
      let pageCount = 0;

      if (response.data.ParsedResults) {
        response.data.ParsedResults.forEach((page, index) => {
          if (page.ParsedText) {
            extractedText += page.ParsedText + '\n';
            totalConfidence += page.TextOverlay?.Lines?.[0]?.Words?.[0]?.Confidence || 0;
            pageCount++;
          }
        });
      }

      const averageConfidence = pageCount > 0 ? totalConfidence / pageCount : 0;

      console.log('OCR.space PDF extraction completed');
      console.log('Pages processed:', pageCount);
      console.log('Extracted text length:', extractedText.length);
      console.log('Average confidence:', averageConfidence);

      return {
        success: true,
        text: extractedText,
        confidence: averageConfidence,
        ocrEngine: 'ocrspace',
        pagesProcessed: pageCount
      };

    } catch (error) {
      console.error('OCR.space PDF processing error:', error);
      return {
        success: false,
        error: error.message,
        ocrEngine: 'ocrspace'
      };
    }
  }

  // Get API usage information
  async getAPIUsage() {
    try {
      const response = await axios.get('https://api.ocr.space/parse/image', {
        params: {
          apikey: this.apiKey,
          url: 'https://example.com/test.jpg' // Test URL to check API status
        }
      });

      return {
        success: true,
        usage: response.data
      };
    } catch (error) {
      console.error('Error getting OCR.space usage:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }
}

module.exports = OCRSpaceService;
