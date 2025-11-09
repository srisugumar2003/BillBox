import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Button,
  IconButton,
  Chip,
  Avatar,
  Stack,
  Paper,
  Divider,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  ListItemSecondaryAction,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Alert,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Checkbox,
  Menu,
  Fab,
  LinearProgress,
  Tabs,
  Tab,
  InputAdornment,
  Badge,
  CircularProgress
} from '@mui/material';
import {
  Add as AddIcon,
  Upload as UploadIcon,
  Search as SearchIcon,
  FilterList as FilterIcon,
  MoreVert as MoreVertIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Visibility as ViewIcon,
  Receipt as ReceiptIcon,
  AttachMoney as MoneyIcon,
  CalendarToday as CalendarIcon,
  Business as BusinessIcon,
  Category as CategoryIcon,
  CheckCircle as PaidIcon,
  Schedule as PendingIcon,
  Warning as OverdueIcon,
  CloudUpload as CloudUploadIcon,
  Image as ImageIcon,
  Refresh as RefreshIcon,
  Download as DownloadIcon,
  Share as ShareIcon,
  Print as PrintIcon
} from '@mui/icons-material';
import { useAuth } from '../contexts/AuthContext';
import { useDropzone } from 'react-dropzone';
import { toast } from 'react-hot-toast';
import firebaseService from '../services/firebaseService';

const Bills = () => {
  const { user } = useAuth();
  const [bills, setBills] = useState([]);
  const [filteredBills, setFilteredBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedBills, setSelectedBills] = useState([]);
  const [currentTab, setCurrentTab] = useState(0);
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [showBillDialog, setShowBillDialog] = useState(false);
  const [selectedBill, setSelectedBill] = useState(null);
  const [anchorEl, setAnchorEl] = useState(null);
  const [analytics, setAnalytics] = useState(null);

  // Real-time subscription
  useEffect(() => {
    if (!user?.uid) return;

    console.log('Setting up comprehensive bills data fetching for user:', user.uid);
    
    // Subscribe to comprehensive bills data
    const unsubscribe = firebaseService.subscribeToBills(
      user.uid, 
      (fetchedBills) => {
        console.log('Fetched bills for bills page:', fetchedBills.length);
        setBills(fetchedBills);
        
        // Calculate analytics from fetched bills
        const analytics = firebaseService.calculateBillsAnalytics(fetchedBills);
        console.log('Calculated bills analytics:', analytics);
        setAnalytics(analytics);
        
        setLoading(false);
      },
      {
        limit: 1000, // Fetch all bills for comprehensive view
        orderByField: 'createdAt',
        orderDirection: 'desc'
      }
    );

    return () => {
      console.log('Cleaning up bills subscriptions');
      unsubscribe();
    };
  }, [user?.uid]);

  // Filter bills based on search and filters
  useEffect(() => {
    let filtered = bills;

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(bill =>
        bill.vendor?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        bill.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        bill.invoiceNumber?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(bill => bill.status === statusFilter);
    }

    // Category filter
    if (categoryFilter !== 'all') {
      filtered = filtered.filter(bill => bill.category === categoryFilter);
    }

    setFilteredBills(filtered);
  }, [bills, searchTerm, statusFilter, categoryFilter]);

  // Handle file upload with OCR processing
  const onDrop = async (acceptedFiles) => {
    if (!acceptedFiles.length) return;

    setUploading(true);
    setProcessing(true);

    try {
      const file = acceptedFiles[0];
      console.log('Processing file:', file.name);

      // Upload and process with OCR
      const result = await firebaseService.uploadAndProcessBill(user.uid, file);
      
      if (result.success) {
        toast.success('Bill uploaded and processed successfully!');
        console.log('OCR processing result:', result.ocrResult);
        
        // Show the processed bill for review
        if (result.ocrResult?.success) {
          setSelectedBill({
            id: result.billId,
            imageUrl: result.imageUrl,
            ocrData: result.ocrResult.data,
            ...result.ocrResult.data.extractedData
          });
          setShowBillDialog(true);
        }
      } else {
        toast.error('Failed to process bill: ' + result.error);
      }
    } catch (error) {
      console.error('Upload error:', error);
      toast.error('Upload failed: ' + error.message);
    } finally {
      setUploading(false);
      setProcessing(false);
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.jpeg', '.jpg', '.png', '.gif', '.bmp', '.webp'],
      'application/pdf': ['.pdf']
    },
    multiple: false
  });

  // Handle bill status update
  const handleStatusUpdate = async (billId, newStatus) => {
    try {
      const updateData = { status: newStatus };
      
      // If marking as paid and no paidDate exists, set it to current date
      if (newStatus === 'paid') {
        const bill = bills.find(b => b.id === billId);
        if (!bill?.paidDate) {
          updateData.paidDate = new Date();
        }
      } else if (newStatus === 'pending' || newStatus === 'overdue') {
        // Clear paidDate if changing back to pending/overdue
        updateData.paidDate = null;
      }
      
      const result = await firebaseService.updateBill(billId, updateData);
      if (result.success) {
        toast.success(`Bill marked as ${newStatus}`);
      } else {
        toast.error('Failed to update bill status');
      }
    } catch (error) {
      console.error('Status update error:', error);
      toast.error('Failed to update bill status');
    }
  };

  // Handle bill deletion
  const handleDeleteBill = async (billId) => {
    try {
      const result = await firebaseService.deleteBill(billId);
      if (result.success) {
        toast.success('Bill deleted successfully');
      } else {
        toast.error('Failed to delete bill');
      }
    } catch (error) {
      console.error('Delete error:', error);
      toast.error('Failed to delete bill');
    }
  };

  // Get status color
  const getStatusColor = (status) => {
    switch (status) {
      case 'paid': return 'success';
      case 'pending': return 'warning';
      case 'overdue': return 'error';
      default: return 'default';
    }
  };

  // Get status icon
  const getStatusIcon = (status) => {
    switch (status) {
      case 'paid': return <PaidIcon />;
      case 'pending': return <PendingIcon />;
      case 'overdue': return <OverdueIcon />;
      default: return <ReceiptIcon />;
    }
  };

  // Safe value extractor to handle objects and primitives
  const safeValue = (value, fallback = '') => {
    if (value === null || value === undefined) return fallback;
    if (typeof value === 'string' || typeof value === 'number') return value;
    if (typeof value === 'object') {
      // Try common object structures
      if ('value' in value) return value.value;
      if ('amount' in value) return value.amount;
      if ('name' in value) return value.name;
      if ('item' in value) return value.item;
    }
    return fallback;
  };

  // Format currency in Indian Rupees
  const formatCurrency = (amount) => {
    // Extract actual numeric value if amount is an object
    const actualAmount = typeof amount === 'object' 
      ? (amount?.amount || amount?.value || 0) 
      : amount;
    
    const numAmount = Number(actualAmount) || 0;
    if (isNaN(numAmount)) return '₹0';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }).format(numAmount);
  };

  // Format date
  const formatDate = (date) => {
    return new Date(date).toLocaleDateString();
  };

  if (loading) {
    return (
      <Box sx={{ p: 3 }}>
        <Typography variant="h4" gutterBottom>
          Bills Management
        </Typography>
        <Grid container spacing={3}>
          {[1, 2, 3, 4].map((i) => (
            <Grid item xs={12} sm={6} md={4} key={i}>
              <Card>
                <CardContent>
                  <Skeleton variant="text" width="60%" height={40} />
                  <Skeleton variant="text" width="40%" height={20} />
                  <Skeleton variant="rectangular" height={100} sx={{ mt: 2 }} />
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      {/* Header with Vibrant Gradient */}
      <Box sx={{ 
        mb: 4,
        background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 50%, #4facfe 100%)',
        borderRadius: 3,
        p: 4,
        boxShadow: '0 10px 40px rgba(245,87,108,0.3)',
        position: 'relative',
        overflow: 'hidden'
      }}>
        {/* Animated Decorative Elements */}
        <Box sx={{
          position: 'absolute',
          top: -30,
          right: -30,
          width: 120,
          height: 120,
          background: 'radial-gradient(circle, rgba(255,255,255,0.2) 0%, transparent 70%)',
          borderRadius: '50%',
          animation: 'pulse 3s ease-in-out infinite',
          '@keyframes pulse': {
            '0%, 100%': { transform: 'scale(1)', opacity: 0.5 },
            '50%': { transform: 'scale(1.2)', opacity: 0.8 }
          }
        }} />
        <Box sx={{
          position: 'absolute',
          bottom: -20,
          left: -20,
          width: 100,
          height: 100,
          background: 'radial-gradient(circle, rgba(74,172,254,0.3) 0%, transparent 70%)',
          borderRadius: '50%',
          animation: 'float 4s ease-in-out infinite',
          '@keyframes float': {
            '0%, 100%': { transform: 'translateY(0px)' },
            '50%': { transform: 'translateY(-20px)' }
          }
        }} />
        
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative', zIndex: 1, flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant="h2" component="h1" sx={{ 
              color: 'white', 
              fontWeight: 900,
              textShadow: '2px 2px 8px rgba(0,0,0,0.3)',
              mb: 1,
              fontSize: { xs: '1.8rem', md: '2.5rem' }
            }}>
              📄 Bills Management
            </Typography>
            <Typography variant="h6" sx={{ color: 'rgba(255,255,255,0.95)', fontWeight: 300 }}>
              Upload, organize, and track all your bills
            </Typography>
          </Box>
          <Button
            variant="contained"
            startIcon={<UploadIcon />}
            onClick={() => setShowUploadDialog(true)}
            sx={{ 
              background: 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)',
              color: 'white',
              fontWeight: 700,
              px: 4,
              py: 1.5,
              fontSize: '1.1rem',
              boxShadow: '0 8px 25px rgba(56,239,125,0.5)',
              border: '2px solid rgba(255,255,255,0.3)',
              '&:hover': {
                background: 'linear-gradient(135deg, #0d8a7e 0%, #2dd569 100%)',
                transform: 'translateY(-4px) scale(1.05)',
                boxShadow: '0 12px 35px rgba(56,239,125,0.7)',
                border: '2px solid rgba(255,255,255,0.5)'
              },
              transition: 'all 0.4s cubic-bezier(0.68, -0.55, 0.265, 1.55)'
            }}
          >
            ⚡ Upload Bill
          </Button>
        </Box>
      </Box>

      {/* Analytics Cards with Rainbow Gradients */}
      {analytics && (
        <Grid container spacing={3} sx={{ mb: 3 }}>
          <Grid item xs={12} sm={6} md={3}>
            <Card sx={{
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              color: 'white',
              boxShadow: '0 10px 35px rgba(102,126,234,0.5)',
              borderRadius: 4,
              transition: 'all 0.4s cubic-bezier(0.68, -0.55, 0.265, 1.55)',
              '&:hover': {
                transform: 'translateY(-8px) rotate(1deg)',
                boxShadow: '0 15px 50px rgba(102,126,234,0.7)'
              }
            }}>
              <CardContent>
                <Stack direction="row" alignItems="center" spacing={2}>
                  <Avatar sx={{ 
                    bgcolor: 'rgba(255,255,255,0.25)',
                    width: 60,
                    height: 60,
                    border: '2px solid rgba(255,255,255,0.3)'
                  }}>
                    <ReceiptIcon sx={{ fontSize: 32, color: 'white' }} />
                  </Avatar>
                  <Box>
                    <Typography variant="h3" sx={{ color: 'white', fontWeight: 'bold' }}>
                      {typeof analytics.totalBills === 'number' ? analytics.totalBills : 0}
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.9)' }}>
                      Total Bills
                    </Typography>
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card sx={{
              background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
              color: 'white',
              boxShadow: '0 10px 35px rgba(245,87,108,0.5)',
              borderRadius: 4,
              transition: 'all 0.4s cubic-bezier(0.68, -0.55, 0.265, 1.55)',
              '&:hover': {
                transform: 'translateY(-8px) rotate(-1deg)',
                boxShadow: '0 15px 50px rgba(245,87,108,0.7)'
              }
            }}>
              <CardContent>
                <Stack direction="row" alignItems="center" spacing={2}>
                  <Avatar sx={{ 
                    bgcolor: 'rgba(255,255,255,0.25)',
                    width: 60,
                    height: 60,
                    border: '2px solid rgba(255,255,255,0.3)'
                  }}>
                    <MoneyIcon sx={{ fontSize: 32, color: 'white' }} />
                  </Avatar>
                  <Box>
                    <Typography variant="h5" sx={{ color: 'white', fontWeight: 'bold' }}>
                      {(() => {
                        const totalAmount = typeof analytics.totalAmount === 'number' 
                          ? analytics.totalAmount 
                          : (typeof analytics.totalAmount === 'object' && analytics.totalAmount?.amount 
                            ? analytics.totalAmount.amount 
                            : 0);
                        return formatCurrency(totalAmount);
                      })()}
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.9)' }}>
                      Total Amount
                    </Typography>
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card sx={{
              background: 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)',
              color: 'white',
              boxShadow: '0 10px 35px rgba(56,239,125,0.5)',
              borderRadius: 4,
              transition: 'all 0.4s cubic-bezier(0.68, -0.55, 0.265, 1.55)',
              '&:hover': {
                transform: 'translateY(-8px) rotate(1deg)',
                boxShadow: '0 15px 50px rgba(56,239,125,0.7)'
              }
            }}>
              <CardContent>
                <Stack direction="row" alignItems="center" spacing={2}>
                  <Avatar sx={{ 
                    bgcolor: 'rgba(255,255,255,0.25)',
                    width: 60,
                    height: 60,
                    border: '2px solid rgba(255,255,255,0.3)'
                  }}>
                    <PendingIcon sx={{ fontSize: 32, color: 'white' }} />
                  </Avatar>
                  <Box>
                    <Typography variant="h3" sx={{ color: 'white', fontWeight: 'bold' }}>
                      {typeof analytics.pendingBills === 'number' ? analytics.pendingBills : 0}
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.9)' }}>
                      Pending Bills
                    </Typography>
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Card sx={{
              background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
              color: 'white',
              boxShadow: '0 10px 35px rgba(245,158,11,0.5)',
              borderRadius: 4,
              transition: 'all 0.4s cubic-bezier(0.68, -0.55, 0.265, 1.55)',
              '&:hover': {
                transform: 'translateY(-8px) rotate(-1deg)',
                boxShadow: '0 15px 50px rgba(245,158,11,0.7)'
              }
            }}>
              <CardContent>
                <Stack direction="row" alignItems="center" spacing={2}>
                  <Avatar sx={{ 
                    bgcolor: 'rgba(255,255,255,0.25)',
                    width: 60,
                    height: 60,
                    border: '2px solid rgba(255,255,255,0.3)'
                  }}>
                    <OverdueIcon sx={{ fontSize: 32, color: 'white' }} />
                  </Avatar>
                  <Box>
                    <Typography variant="h3" sx={{ color: 'white', fontWeight: 'bold' }}>
                      {typeof analytics.overdueBills === 'number' ? analytics.overdueBills : 0}
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.9)' }}>
                      Overdue Bills
                    </Typography>
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {/* Filters */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} md={4}>
            <TextField
              fullWidth
              placeholder="Search bills..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon />
                  </InputAdornment>
                ),
              }}
            />
          </Grid>
          <Grid item xs={12} md={3}>
            <FormControl fullWidth>
              <InputLabel>Status</InputLabel>
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                label="Status"
              >
                <MenuItem value="all">All Status</MenuItem>
                <MenuItem value="pending">Pending</MenuItem>
                <MenuItem value="paid">Paid</MenuItem>
                <MenuItem value="overdue">Overdue</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} md={3}>
            <FormControl fullWidth>
              <InputLabel>Category</InputLabel>
              <Select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                label="Category"
              >
                <MenuItem value="all">All Categories</MenuItem>
                <MenuItem value="utilities">Utilities</MenuItem>
                <MenuItem value="rent">Rent</MenuItem>
                <MenuItem value="insurance">Insurance</MenuItem>
                <MenuItem value="medical">Medical</MenuItem>
                <MenuItem value="other">Other</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} md={2}>
            <Button
              fullWidth
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('all');
                setCategoryFilter('all');
              }}
            >
              Clear
            </Button>
          </Grid>
        </Grid>
      </Paper>

      {/* Bills List */}
      <Grid container spacing={3}>
        {filteredBills.map((bill) => (
          <Grid item xs={12} sm={6} md={4} key={bill.id}>
            <Card sx={{ height: '100%', position: 'relative' }}>
              <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                  <Typography variant="h6" component="div" noWrap>
                    {safeValue(bill.vendor, 'Unknown Vendor')}
                  </Typography>
                  <Chip
                    icon={getStatusIcon(bill.status)}
                    label={safeValue(bill.status, 'pending')}
                    color={getStatusColor(bill.status)}
                    size="small"
                  />
                </Box>

                <Stack spacing={1} sx={{ mb: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <MoneyIcon fontSize="small" color="primary" />
                    <Typography variant="body2">
                      {formatCurrency(bill.amount)}
                    </Typography>
                  </Box>
                  {bill.date && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <CalendarIcon fontSize="small" color="action" />
                      <Typography variant="body2">
                        Billed: {formatDate(bill.date)}
                      </Typography>
                    </Box>
                  )}
                  {bill.dueDate && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <CalendarIcon fontSize="small" color="warning" />
                      <Typography variant="body2">
                        Due: {formatDate(bill.dueDate)}
                      </Typography>
                    </Box>
                  )}
                  {bill.status === 'paid' && bill.paidDate && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <PaidIcon fontSize="small" color="success" />
                      <Typography variant="body2" color="success.main" fontWeight={500}>
                        Paid: {formatDate(bill.paidDate)}
                      </Typography>
                    </Box>
                  )}
                  {bill.category && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <CategoryIcon fontSize="small" color="action" />
                      <Typography variant="body2">
                        {safeValue(bill.category, 'Other')}
                      </Typography>
                    </Box>
                  )}
                </Stack>

                {bill.description && (
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    {safeValue(bill.description, 'No description')}
                  </Typography>
                )}

                {/* OCR Status */}
                {bill.ocrProcessed && (
                  <Box sx={{ mb: 2 }}>
                    <Chip
                      label={`OCR: ${bill.ocrEngine || 'tesseract'} (${Math.round(bill.ocrConfidence || 0)}%)`}
                      size="small"
                      color={bill.ocrConfidence > 80 ? 'success' : bill.ocrConfidence > 60 ? 'warning' : 'error'}
                    />
                  </Box>
                )}

                {/* Actions */}
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Stack direction="row" spacing={1}>
                    <Tooltip title="View Details">
                      <IconButton
                        size="small"
                        onClick={() => {
                          setSelectedBill(bill);
                          setShowBillDialog(true);
                        }}
                      >
                        <ViewIcon />
                      </IconButton>
                    </Tooltip>
                    {bill.status === 'pending' && (
                      <Tooltip title="Mark as Paid">
                        <IconButton
                          size="small"
                          onClick={() => handleStatusUpdate(bill.id, 'paid')}
                        >
                          <PaidIcon />
                        </IconButton>
                      </Tooltip>
                    )}
                  </Stack>
                  <IconButton
                    size="small"
                    onClick={(e) => {
                      setAnchorEl(e.currentTarget);
                      setSelectedBill(bill);
                    }}
                  >
                    <MoreVertIcon />
                  </IconButton>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Empty State */}
      {filteredBills.length === 0 && !loading && (
        <Box sx={{ textAlign: 'center', py: 8 }}>
          <ReceiptIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
          <Typography variant="h6" color="text.secondary" gutterBottom>
            No bills found
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            {searchTerm || statusFilter !== 'all' || categoryFilter !== 'all'
              ? 'Try adjusting your filters'
              : 'Upload your first bill to get started'
            }
          </Typography>
          <Button
            variant="contained"
            startIcon={<UploadIcon />}
            onClick={() => setShowUploadDialog(true)}
            sx={{ bgcolor: '#16a34a', '&:hover': { bgcolor: '#15803d' } }}
          >
            Upload Bill
          </Button>
        </Box>
      )}

      {/* Upload Dialog */}
      <Dialog
        open={showUploadDialog}
        onClose={() => setShowUploadDialog(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Upload Bill</DialogTitle>
        <DialogContent>
          <Box
            {...getRootProps()}
            sx={{
              border: '2px dashed #16a34a',
              borderRadius: 2,
              p: 4,
              textAlign: 'center',
              cursor: 'pointer',
              bgcolor: isDragActive ? 'rgba(22, 163, 74, 0.1)' : 'transparent',
              transition: 'background-color 0.2s'
            }}
          >
            <input {...getInputProps()} />
            {uploading ? (
              <Box>
                <CircularProgress sx={{ mb: 2 }} />
                <Typography variant="h6" gutterBottom>
                  {processing ? 'Processing with OCR...' : 'Uploading...'}
                </Typography>
                {processing && (
                  <LinearProgress sx={{ mt: 2 }} />
                )}
              </Box>
            ) : (
              <Box>
                <CloudUploadIcon sx={{ fontSize: 48, color: '#16a34a', mb: 2 }} />
                <Typography variant="h6" gutterBottom>
                  {isDragActive ? 'Drop the file here' : 'Drag & drop a bill image or PDF'}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  or click to select a file
                </Typography>
                <Typography variant="caption" display="block" sx={{ mt: 1 }}>
                  Supports: JPG, PNG, GIF, BMP, WebP, PDF
                </Typography>
              </Box>
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowUploadDialog(false)}>
            Cancel
          </Button>
        </DialogActions>
      </Dialog>

      {/* Bill Details Dialog */}
      <Dialog
        open={showBillDialog}
        onClose={() => setShowBillDialog(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          Bill Details
          {selectedBill?.ocrProcessed && (
            <Chip
              label={`OCR: ${selectedBill.ocrEngine || 'tesseract'} (${Math.round(selectedBill.ocrConfidence || 0)}%)`}
              color={selectedBill.ocrConfidence > 80 ? 'success' : 'warning'}
              size="small"
              sx={{ ml: 2 }}
            />
          )}
        </DialogTitle>
        <DialogContent>
          {selectedBill && (
            <Grid container spacing={3}>
              {selectedBill.imageUrl && (
                <Grid item xs={12} md={6}>
                  <Typography variant="h6" gutterBottom>
                    Bill Image
                  </Typography>
                  <Box
                    component="img"
                    src={selectedBill.imageUrl}
                    alt="Bill"
                    sx={{
                      width: '100%',
                      height: 'auto',
                      borderRadius: 1,
                      border: '1px solid #e0e0e0'
                    }}
                  />
                </Grid>
              )}
              <Grid item xs={12} md={6}>
                <Stack spacing={2}>
                  <TextField
                    label="Vendor Name"
                    value={safeValue(selectedBill.vendor, '')}
                    fullWidth
                    InputProps={{ readOnly: true }}
                    helperText="Company/Vendor name extracted from bill"
                  />
                  <TextField
                    label="Total Amount"
                    value={formatCurrency(selectedBill.amount)}
                    fullWidth
                    InputProps={{ readOnly: true }}
                    helperText="Total amount extracted from bill"
                  />
                  <TextField
                    label="Bill Date"
                    value={selectedBill.date ? formatDate(selectedBill.date) : (selectedBill.dueDate ? formatDate(selectedBill.dueDate) : 'Not available')}
                    fullWidth
                    InputProps={{ readOnly: true }}
                    helperText="Date when bill/invoice was issued"
                  />
                  {selectedBill.dueDate && (
                    <TextField
                      label="Due Date"
                      value={formatDate(selectedBill.dueDate)}
                      fullWidth
                      InputProps={{ readOnly: true }}
                      helperText="Payment due date"
                    />
                  )}
                  {selectedBill.status === 'paid' && selectedBill.paidDate && (
                    <TextField
                      label="Paid Date"
                      value={formatDate(selectedBill.paidDate)}
                      fullWidth
                      InputProps={{ readOnly: true }}
                      helperText="Date when payment was made (extracted from receipt)"
                      sx={{ 
                        '& .MuiInputBase-input': { 
                          color: 'success.main',
                          fontWeight: 500 
                        } 
                      }}
                    />
                  )}
                  {selectedBill.status === 'paid' && !selectedBill.paidDate && (
                    <TextField
                      label="Paid Date"
                      value="Not extracted"
                      fullWidth
                      InputProps={{ readOnly: true }}
                      helperText="Paid date was not found on the receipt"
                      sx={{ 
                        '& .MuiInputBase-input': { 
                          color: 'text.secondary',
                          fontStyle: 'italic'
                        } 
                      }}
                    />
                  )}
                </Stack>
              </Grid>
            </Grid>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowBillDialog(false)}>
            Close
          </Button>
          {selectedBill?.status === 'pending' && (
            <Button
              variant="contained"
              onClick={() => {
                handleStatusUpdate(selectedBill.id, 'paid');
                setShowBillDialog(false);
              }}
              sx={{ bgcolor: '#16a34a', '&:hover': { bgcolor: '#15803d' } }}
            >
              Mark as Paid
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* Context Menu */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={() => setAnchorEl(null)}
      >
        <MenuItem
          onClick={() => {
            setSelectedBill(selectedBill);
            setShowBillDialog(true);
            setAnchorEl(null);
          }}
        >
          <ListItemIcon>
            <ViewIcon fontSize="small" />
          </ListItemIcon>
          View Details
        </MenuItem>
        <MenuItem
          onClick={() => {
            handleStatusUpdate(selectedBill?.id, 'paid');
            setAnchorEl(null);
          }}
        >
          <ListItemIcon>
            <PaidIcon fontSize="small" />
          </ListItemIcon>
          Mark as Paid
        </MenuItem>
        <MenuItem
          onClick={() => {
            handleDeleteBill(selectedBill?.id);
            setAnchorEl(null);
          }}
          sx={{ color: 'error.main' }}
        >
          <ListItemIcon>
            <DeleteIcon fontSize="small" color="error" />
          </ListItemIcon>
          Delete
        </MenuItem>
      </Menu>
    </Box>
  );
};

export default Bills;
