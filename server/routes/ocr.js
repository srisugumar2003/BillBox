const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const { extractBillData } = require('../utils/ocr');
const OCRSpaceService = require('../utils/ocrSpaceService');

const router = express.Router();

// Process OCR for uploaded file (supports both images and PDFs)
router.post('/process', authenticateToken, async (req, res) => {
  try {
    const { fileData, mimeType, fileName = '' } = req.body;
    
    console.log('OCR processing request received:', {
      fileName,
      mimeType,
      hasFileData: !!fileData,
      fileDataLength: fileData ? fileData.length : 0
    });
    
    if (!fileData) {
      return res.status(400).json({ 
        error: 'File data is required',
        message: 'Please upload a valid image or PDF file'
      });
    }

    // Validate file type
    if (!mimeType || (!mimeType.startsWith('image/') && mimeType !== 'application/pdf')) {
      return res.status(400).json({ 
        error: 'Unsupported file type',
        message: 'Please upload an image (JPEG, PNG) or PDF file'
      });
    }

    // Convert base64 to buffer
    let buffer;
    try {
      const base64Data = fileData.split(',')[1];
      if (!base64Data) {
        throw new Error('Invalid base64 data format');
      }
      buffer = Buffer.from(base64Data, 'base64');
      
      if (buffer.length === 0) {
        throw new Error('Empty file buffer');
      }
    } catch (error) {
      return res.status(400).json({ 
        error: 'Invalid file data',
        message: 'The uploaded file data is corrupted or invalid'
      });
    }
    
    console.log('Processing file with OCR...');
    
    // Extract data using OCR (now supports PDF)
    const extractedData = await extractBillData(buffer, mimeType, fileName);

    console.log('OCR processing completed successfully');

    res.json({ 
      message: 'OCR processing completed',
      data: extractedData 
    });
  } catch (error) {
    console.error('Error processing OCR:', error);
    
    // Provide more specific error messages
    let errorMessage = 'Failed to process OCR';
    let userMessage = 'Unable to process the bill. Please try again with a clearer image.';
    
    if (error.message.includes('Unsupported file type')) {
      errorMessage = 'Unsupported file type';
      userMessage = 'Please upload an image (JPEG, PNG) or PDF file';
    } else if (error.message.includes('No text could be extracted')) {
      errorMessage = 'No text extracted';
      userMessage = 'No readable text found in the uploaded file. Please ensure the image is clear and contains text.';
    } else if (error.message.includes('Failed to process file with OCR')) {
      errorMessage = 'OCR processing failed';
      userMessage = 'Unable to process the file. Please try with a different image or PDF.';
    }
    
    res.status(500).json({ 
      error: errorMessage,
      message: userMessage,
      details: process.env.NODE_ENV === 'development' ? error.message : undefined,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

// Check OCR.space API usage and status
router.get('/ocrspace/usage', authenticateToken, async (req, res) => {
  try {
    const ocrSpaceService = new OCRSpaceService();
    const usageResult = await ocrSpaceService.getAPIUsage();
    
    if (usageResult.success) {
      res.json({
        message: 'OCR.space API usage retrieved',
        usage: usageResult.usage
      });
    } else {
      res.status(500).json({ 
        error: 'Failed to get OCR.space usage',
        details: usageResult.error 
      });
    }
  } catch (error) {
    console.error('Error getting OCR.space usage:', error);
    res.status(500).json({ error: 'Failed to get OCR.space usage' });
  }
});

module.exports = router;
