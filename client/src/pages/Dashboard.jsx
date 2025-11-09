import React, { useState, useEffect } from 'react';
import { 
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Button,
  IconButton,
  Chip,
  LinearProgress,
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
  Fab,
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
  CircularProgress
} from '@mui/material';
import {
  Add as AddIcon,
  Upload as UploadIcon,
  TrendingUp as TrendingUpIcon,
  Receipt as ReceiptIcon,
  AttachMoney as MoneyIcon,
  CheckCircle as CheckIcon,
  Schedule as ScheduleIcon,
  Warning as WarningIcon,
  Download as DownloadIcon,
  FilterList as FilterIcon,
  Refresh as RefreshIcon,
  CloudUpload as CloudUploadIcon,
  Assessment as AssessmentIcon,
  PieChart as PieChartIcon,
  BarChart as BarChartIcon,
  Business as BusinessIcon,
  Category as CategoryIcon,
  CalendarToday as CalendarIcon,
  Visibility as VisibilityIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  MoreVert as MoreVertIcon
} from '@mui/icons-material';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import firebaseService from '../services/firebaseService';
import CalendarWidget from '../components/CalendarWidget';

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState(null);
  const [recentBills, setRecentBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);

  // Real-time analytics subscription
  useEffect(() => {
    if (!user?.uid) return;

    console.log('Setting up comprehensive data fetching for user:', user.uid);
    
    // Subscribe to comprehensive bills data for analytics
    const unsubscribeBills = firebaseService.subscribeToBills(
      user.uid,
      (fetchedBills) => {
        console.log('Fetched bills for dashboard:', fetchedBills.length);
        
        // Calculate comprehensive analytics
        const analytics = firebaseService.calculateBillsAnalytics(fetchedBills);
        console.log('Calculated analytics:', analytics);
        setAnalytics(analytics);
        
        // Set recent bills
        setRecentBills(fetchedBills.slice(0, 5));
        
        setLoading(false);
      },
      {
        limit: 200, // Fetch more bills for comprehensive analytics
        orderByField: 'createdAt',
        orderDirection: 'desc'
      }
    );

    return () => {
      console.log('Cleaning up dashboard subscriptions');
      unsubscribeBills();
    };
  }, [user?.uid]);

  // Handle file upload
  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    setSelectedFile(file);
    setUploading(true);

    try {
      console.log('Processing file:', file.name);
      const result = await firebaseService.uploadAndProcessBill(user.uid, file);
      
      if (result.success) {
        toast.success('Bill uploaded and processed successfully!');
        console.log('OCR processing result:', result.ocrResult);
      } else {
        toast.error('Failed to process bill: ' + result.error);
      }
    } catch (error) {
      console.error('Upload error:', error);
      toast.error('Upload failed: ' + error.message);
    } finally {
      setUploading(false);
      setSelectedFile(null);
      setShowUploadDialog(false);
    }
  };

  // Format currency in Indian Rupees
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }).format(amount || 0);
  };

  // Format date
  const formatDate = (date) => {
    return new Date(date).toLocaleDateString();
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
      case 'paid': return <CheckIcon />;
      case 'pending': return <ScheduleIcon />;
      case 'overdue': return <WarningIcon />;
      default: return <ReceiptIcon />;
    }
  };

  if (loading) {
    return (
      <Box sx={{ p: 3 }}>
        <Typography variant="h4" gutterBottom>
          Dashboard
        </Typography>
        <Grid container spacing={3}>
          {[1, 2, 3, 4].map((i) => (
            <Grid item xs={12} sm={6} md={3} key={i}>
              <Card>
                <CardContent>
                  <Skeleton variant="text" width="60%" height={40} />
                  <Skeleton variant="text" width="40%" height={20} />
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
      {/* Header with Gradient Background */}
      <Box sx={{ 
        mb: 4,
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        borderRadius: 3,
        p: 4,
        boxShadow: '0 10px 40px rgba(0,0,0,0.1)',
        position: 'relative',
        overflow: 'hidden'
      }}>
        {/* Decorative Elements */}
        <Box sx={{
          position: 'absolute',
          top: -50,
          right: -50,
          width: 200,
          height: 200,
          background: 'radial-gradient(circle, rgba(255,255,255,0.1) 0%, transparent 70%)',
          borderRadius: '50%'
        }} />
        <Box sx={{
          position: 'absolute',
          bottom: -30,
          left: -30,
          width: 150,
          height: 150,
          background: 'radial-gradient(circle, rgba(255,255,255,0.1) 0%, transparent 70%)',
          borderRadius: '50%'
        }} />
        
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative', zIndex: 1, flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant="h3" component="h1" sx={{ 
              color: 'white', 
              fontWeight: 800,
              textShadow: '2px 2px 4px rgba(0,0,0,0.2)',
              mb: 1
            }}>
              👋 Welcome back, {user?.displayName || user?.email}!
            </Typography>
            <Typography variant="h6" sx={{ color: 'rgba(255,255,255,0.9)', fontWeight: 300 }}>
              Here's your bill management overview
            </Typography>
          </Box>
          <Button
            variant="contained"
            startIcon={<UploadIcon />}
            onClick={() => setShowUploadDialog(true)}
            sx={{ 
              background: 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)',
              color: 'white',
              fontWeight: 600,
              px: 4,
              py: 1.5,
              fontSize: '1rem',
              boxShadow: '0 6px 20px rgba(56,239,125,0.4)',
              '&:hover': {
                background: 'linear-gradient(135deg, #0d8a7e 0%, #2dd569 100%)',
                transform: 'translateY(-3px)',
                boxShadow: '0 8px 25px rgba(56,239,125,0.6)'
              },
              transition: 'all 0.3s ease'
            }}
          >
            📤 Upload Bill
          </Button>
        </Box>
      </Box>

      {/* Analytics Cards with Gradients */}
      {analytics && (
        <Grid container spacing={3} sx={{ mb: 4 }}>
          <Grid item xs={12} sm={6} md={3}>
            <Card sx={{ 
              height: '100%',
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              color: 'white',
              boxShadow: '0 8px 32px rgba(102,126,234,0.4)',
              borderRadius: 3,
              transition: 'all 0.3s ease',
              '&:hover': {
                transform: 'translateY(-5px)',
                boxShadow: '0 12px 40px rgba(102,126,234,0.6)'
              }
            }}>
              <CardContent>
                <Stack direction="row" alignItems="center" spacing={2}>
                  <Avatar sx={{ 
                    bgcolor: 'rgba(255,255,255,0.2)',
                    width: 60,
                    height: 60
                  }}>
                    <ReceiptIcon sx={{ fontSize: 32 }} />
                  </Avatar>
                  <Box>
                    <Typography variant="h3" component="div" sx={{ color: 'white', fontWeight: 'bold' }}>
                      {analytics.totalBills}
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
              height: '100%',
              background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
              color: 'white',
              boxShadow: '0 8px 32px rgba(245,87,108,0.4)',
              borderRadius: 3,
              transition: 'all 0.3s ease',
              '&:hover': {
                transform: 'translateY(-5px)',
                boxShadow: '0 12px 40px rgba(245,87,108,0.6)'
              }
            }}>
              <CardContent>
                <Stack direction="row" alignItems="center" spacing={2}>
                  <Avatar sx={{ 
                    bgcolor: 'rgba(255,255,255,0.2)',
                    width: 60,
                    height: 60
                  }}>
                    <MoneyIcon sx={{ fontSize: 32 }} />
                  </Avatar>
                  <Box>
                    <Typography variant="h4" component="div" sx={{ color: 'white', fontWeight: 'bold' }}>
                      {formatCurrency(analytics.totalAmount)}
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
              height: '100%',
              background: 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)',
              color: 'white',
              boxShadow: '0 8px 32px rgba(56,239,125,0.4)',
              borderRadius: 3,
              transition: 'all 0.3s ease',
              '&:hover': {
                transform: 'translateY(-5px)',
                boxShadow: '0 12px 40px rgba(56,239,125,0.6)'
              }
            }}>
              <CardContent>
                <Stack direction="row" alignItems="center" spacing={2}>
                  <Avatar sx={{ 
                    bgcolor: 'rgba(255,255,255,0.2)',
                    width: 60,
                    height: 60
                  }}>
                    <ScheduleIcon sx={{ fontSize: 32 }} />
                  </Avatar>
                  <Box>
                    <Typography variant="h3" component="div" sx={{ color: 'white', fontWeight: 'bold' }}>
                      {analytics.pendingBills}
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
              height: '100%',
              background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
              color: 'white',
              boxShadow: '0 8px 32px rgba(245,158,11,0.4)',
              borderRadius: 3,
              transition: 'all 0.3s ease',
              '&:hover': {
                transform: 'translateY(-5px)',
                boxShadow: '0 12px 40px rgba(245,158,11,0.6)'
              }
            }}>
              <CardContent>
                <Stack direction="row" alignItems="center" spacing={2}>
                  <Avatar sx={{ 
                    bgcolor: 'rgba(255,255,255,0.2)',
                    width: 60,
                    height: 60
                  }}>
                    <WarningIcon sx={{ fontSize: 32 }} />
                  </Avatar>
                  <Box>
                    <Typography variant="h3" component="div" sx={{ color: 'white', fontWeight: 'bold' }}>
                      {analytics.overdueBills}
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

      {/* Monthly Overview and Calendar Widget */}
      {analytics && (
        <Grid container spacing={3} sx={{ mb: 4 }}>
          <Grid item xs={12} md={4}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  This Month
                </Typography>
                <Stack spacing={2}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="body2">Bills Count</Typography>
                    <Typography variant="h6">{analytics.monthlyBills}</Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="body2">Total Amount</Typography>
                    <Typography variant="h6">{formatCurrency(analytics.monthlyAmount)}</Typography>
                  </Box>
                  <Divider />
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="body2">Paid Bills</Typography>
                    <Typography variant="h6" color="success.main">{analytics.paidBills}</Typography>
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
          
          <Grid item xs={12} md={4}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  OCR Processing Stats
                </Typography>
                <Stack spacing={2}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="body2">Processed Bills</Typography>
                    <Typography variant="h6">{analytics.ocrStats.processed}</Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="body2">Avg Confidence</Typography>
                    <Typography variant="h6">
                      {Math.round(analytics.ocrStats.averageConfidence || 0)}%
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="body2">High Confidence</Typography>
                    <Typography variant="h6" color="success.main">
                      {analytics.ocrStats.highConfidence}
                    </Typography>
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={4}>
            <CalendarWidget />
          </Grid>
        </Grid>
      )}

      {/* Category Breakdown */}
      {analytics && Object.keys(analytics.categoryBreakdown).length > 0 && (
        <Grid container spacing={3} sx={{ mb: 4 }}>
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Bills by Category
                </Typography>
                <Stack spacing={1}>
                  {Object.entries(analytics.categoryBreakdown).map(([category, count]) => (
                    <Box key={category} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Typography variant="body2" sx={{ textTransform: 'capitalize' }}>
                        {category}
                      </Typography>
                      <Chip label={count} size="small" color="primary" />
                    </Box>
                  ))}
                </Stack>
              </CardContent>
            </Card>
          </Grid>
          
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Top Vendors
                </Typography>
                <Stack spacing={1}>
                  {Object.entries(analytics.vendorBreakdown)
                    .sort(([,a], [,b]) => b - a)
                    .slice(0, 5)
                    .map(([vendor, count]) => (
                    <Box key={vendor} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Typography variant="body2" noWrap>
                        {vendor}
                      </Typography>
                      <Chip label={count} size="small" color="secondary" />
                    </Box>
                  ))}
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {/* Recent Bills */}
      <Card>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="h6">
              Recent Bills
            </Typography>
            <Button
              variant="outlined"
              onClick={() => navigate('/bills')}
              size="small"
            >
              View All
            </Button>
          </Box>
          
          {recentBills.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>
              <ReceiptIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 2 }} />
              <Typography variant="h6" color="text.secondary" gutterBottom>
                No bills yet
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Upload your first bill to get started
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
          ) : (
            <List>
              {recentBills.map((bill, index) => (
                <React.Fragment key={bill.id}>
                  <ListItem>
                    <ListItemIcon>
                      <Avatar sx={{ bgcolor: '#16a34a' }}>
                        {getStatusIcon(bill.status)}
                      </Avatar>
                    </ListItemIcon>
                    <ListItemText
                      primary={
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Typography variant="subtitle1">
                            {bill.vendor || 'Unknown Vendor'}
                          </Typography>
                          <Typography variant="h6">
                            {formatCurrency(bill.amount)}
                          </Typography>
                        </Box>
                      }
                      secondary={
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1 }}>
                          <Stack direction="row" spacing={1} alignItems="center">
                            <Chip
                              icon={getStatusIcon(bill.status)}
                              label={bill.status}
                              color={getStatusColor(bill.status)}
                              size="small"
                            />
                            {bill.category && (
                              <Chip
                                label={bill.category}
                                size="small"
                                variant="outlined"
                              />
                            )}
                            {bill.ocrProcessed && (
                              <Chip
                                label={`OCR: ${Math.round(bill.ocrConfidence || 0)}%`}
                                size="small"
                                color={bill.ocrConfidence > 80 ? 'success' : 'warning'}
                              />
                            )}
                          </Stack>
                          <Typography variant="caption" color="text.secondary">
                            {formatDate(bill.createdAt)}
                          </Typography>
                        </Box>
                      }
                    />
                    <ListItemSecondaryAction>
                      <IconButton
                        onClick={() => navigate('/bills')}
                        size="small"
                      >
                        <VisibilityIcon />
                      </IconButton>
                    </ListItemSecondaryAction>
                  </ListItem>
                  {index < recentBills.length - 1 && <Divider />}
                </React.Fragment>
              ))}
            </List>
          )}
        </CardContent>
      </Card>

      {/* Upload Dialog */}
      <Dialog
        open={showUploadDialog}
        onClose={() => setShowUploadDialog(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Upload Bill</DialogTitle>
        <DialogContent>
          <Box sx={{ textAlign: 'center', py: 4 }}>
            {uploading ? (
              <Box>
                <CircularProgress sx={{ mb: 2 }} />
                <Typography variant="h6" gutterBottom>
                  Processing with OCR...
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  This may take a few moments
                </Typography>
              </Box>
            ) : (
              <Box>
                <CloudUploadIcon sx={{ fontSize: 64, color: '#16a34a', mb: 2 }} />
                <Typography variant="h6" gutterBottom>
                  Upload Bill Image
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                  Drag and drop an image or click to select
                </Typography>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  style={{ display: 'none' }}
                  id="file-upload"
                />
                <label htmlFor="file-upload">
                  <Button
                    variant="contained"
                    component="span"
                    startIcon={<UploadIcon />}
                    sx={{ bgcolor: '#16a34a', '&:hover': { bgcolor: '#15803d' } }}
                  >
                    Choose File
                  </Button>
                </label>
                <Typography variant="caption" display="block" sx={{ mt: 2 }}>
                  Supports: JPG, PNG, GIF, BMP, WebP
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

      {/* Floating Action Button */}
      <Fab
        color="primary"
        aria-label="upload"
        sx={{
          position: 'fixed',
          bottom: 16,
          right: 16,
          bgcolor: '#16a34a',
          '&:hover': { bgcolor: '#15803d' }
        }}
        onClick={() => setShowUploadDialog(true)}
      >
        <UploadIcon />
      </Fab>
    </Box>
  );
};

export default Dashboard;