const express = require('express');
const { authenticateToken } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { db, storage } = require('../utils/firebase');
const { extractBillData } = require('../utils/ocr');

const router = express.Router();

// Get all bills for user
router.get('/', authenticateToken, async (req, res) => {
  try {
    const billsSnapshot = await db
      .collection('bills')
      .where('userId', '==', req.user.uid)
      .orderBy('createdAt', 'desc')
      .get();

    const bills = billsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));

    res.json({ bills });
  } catch (error) {
    console.error('Error fetching bills:', error);
    res.status(500).json({ error: 'Failed to fetch bills' });
  }
});

// Get single bill
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const billDoc = await db.collection('bills').doc(req.params.id).get();
    
    if (!billDoc.exists) {
      return res.status(404).json({ error: 'Bill not found' });
    }

    const billData = billDoc.data();
    
    // Check if user owns this bill
    if (billData.userId !== req.user.uid) {
      return res.status(403).json({ error: 'Access denied' });
    }

    res.json({ bill: { id: billDoc.id, ...billData } });
  } catch (error) {
    console.error('Error fetching bill:', error);
    res.status(500).json({ error: 'Failed to fetch bill' });
  }
});

// Upload and process bill
router.post('/upload', authenticateToken, upload.single('bill'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Upload file to Firebase Storage with proper error handling
    const bucket = storage.bucket();
    const fileName = `bills/${req.user.uid}/${Date.now()}_${req.file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
    const file = bucket.file(fileName);

    console.log('Uploading file to Firebase Storage:', fileName);

    await file.save(req.file.buffer, {
      metadata: {
        contentType: req.file.mimetype,
        metadata: {
          userId: req.user.uid,
          originalName: req.file.originalname,
          uploadedAt: new Date().toISOString()
        }
      }
    });

    console.log('File uploaded successfully, making it public...');

    // Make file publicly accessible
    await file.makePublic();
    const publicUrl = `https://storage.googleapis.com/${bucket.name}/${fileName}`;
    
    console.log('File made public, URL:', publicUrl);

    // Extract data using OCR (now supports PDF)
    const extractedData = await extractBillData(req.file.buffer, req.file.mimetype, req.file.originalname);

    // Save bill data to Firestore
    const billData = {
      ...extractedData,
      userId: req.user.uid,
      imageUrl: publicUrl,
      fileName: req.file.originalname,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const docRef = await db.collection('bills').add(billData);

    res.json({ 
      message: 'Bill uploaded and processed successfully',
      billId: docRef.id,
      bill: { id: docRef.id, ...billData }
    });
  } catch (error) {
    console.error('Error uploading bill:', error);
    res.status(500).json({ error: 'Failed to upload and process bill' });
  }
});

// Update bill
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const billDoc = await db.collection('bills').doc(req.params.id).get();
    
    if (!billDoc.exists) {
      return res.status(404).json({ error: 'Bill not found' });
    }

    const billData = billDoc.data();
    
    // Check if user owns this bill
    if (billData.userId !== req.user.uid) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const updateData = {
      ...req.body,
      updatedAt: new Date()
    };

    await db.collection('bills').doc(req.params.id).update(updateData);

    res.json({ message: 'Bill updated successfully' });
  } catch (error) {
    console.error('Error updating bill:', error);
    res.status(500).json({ error: 'Failed to update bill' });
  }
});

// Delete bill
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const billDoc = await db.collection('bills').doc(req.params.id).get();
    
    if (!billDoc.exists) {
      return res.status(404).json({ error: 'Bill not found' });
    }

    const billData = billDoc.data();
    
    // Check if user owns this bill
    if (billData.userId !== req.user.uid) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Delete file from Storage
    if (billData.imageUrl) {
      const bucket = storage.bucket();
      const fileName = billData.imageUrl.split('/').pop();
      const file = bucket.file(`bills/${req.user.uid}/${fileName}`);
      
      try {
        await file.delete();
      } catch (storageError) {
        console.error('Error deleting file from storage:', storageError);
        // Continue with Firestore deletion even if storage deletion fails
      }
    }

    // Delete bill from Firestore
    await db.collection('bills').doc(req.params.id).delete();

    res.json({ message: 'Bill deleted successfully' });
  } catch (error) {
    console.error('Error deleting bill:', error);
    res.status(500).json({ error: 'Failed to delete bill' });
  }
});

module.exports = router;
