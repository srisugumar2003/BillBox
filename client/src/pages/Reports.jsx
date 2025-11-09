import React, { useState, useEffect } from 'react';
import { 
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  Grid,
  Stack,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Paper,
  Chip,
  Alert,
  Skeleton
} from '@mui/material';
import {
  Download as DownloadIcon,
  Print as PrintIcon,
  Assessment as AssessmentIcon,
  PieChart as PieChartIcon,
  BarChart as BarChartIcon,
  TrendingUp as TrendingUpIcon,
  CalendarToday as CalendarIcon,
  FilterList as FilterIcon
} from '@mui/icons-material';
import { 
  LineChart, 
  Line, 
  AreaChart, 
  Area, 
  BarChart, 
  Bar, 
  PieChart, 
  Pie, 
  Cell, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip as RechartsTooltip, 
  ResponsiveContainer, 
  Legend 
} from 'recharts';
import { useAuth } from '../contexts/AuthContext';
import firebaseService from '../services/firebaseService';
import billService from '../services/billService';
import offlineService from '../services/offlineService';
import { toast } from 'react-hot-toast';

// Sample data for charts (defined before component)
const sampleMonthlyData = [
    { month: 'Jan', amount: 2400, bills: 12 },
    { month: 'Feb', amount: 1398, bills: 8 },
    { month: 'Mar', amount: 9800, bills: 15 },
    { month: 'Apr', amount: 3908, bills: 10 },
    { month: 'May', amount: 4800, bills: 14 },
    { month: 'Jun', amount: 3800, bills: 11 },
    { month: 'Jul', amount: 4300, bills: 13 },
    { month: 'Aug', amount: 2900, bills: 9 },
    { month: 'Sep', amount: 3200, bills: 10 },
    { month: 'Oct', amount: 4100, bills: 12 },
    { month: 'Nov', amount: 3600, bills: 11 },
    { month: 'Dec', amount: 2800, bills: 8 }
  ];

const sampleCategoryData = [
  { name: 'Food', value: 2500, color: '#FF6384' },
  { name: 'Transport', value: 1800, color: '#36A2EB' },
  { name: 'Utilities', value: 3200, color: '#4BC0C0' },
  { name: 'Shopping', value: 1500, color: '#9966FF' },
  { name: 'Healthcare', value: 800, color: '#FFCE56' },
  { name: 'Other', value: 1200, color: '#FF9F40' }
];

const sampleTrendData = [
  { month: 'Jan', paid: 2000, pending: 400 },
  { month: 'Feb', paid: 1200, pending: 198 },
  { month: 'Mar', paid: 8000, pending: 1800 },
  { month: 'Apr', paid: 3200, pending: 708 },
  { month: 'May', paid: 4000, pending: 800 },
  { month: 'Jun', paid: 3200, pending: 600 }
];

const Reports = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [bills, setBills] = useState([]);
  const [chartData, setChartData] = useState(sampleTrendData);
  const [categoryData, setCategoryData] = useState(sampleCategoryData);
  const [monthlyData, setMonthlyData] = useState(sampleMonthlyData);
  const [dateRange, setDateRange] = useState('6months');
  const [offlineStatus, setOfflineStatus] = useState(offlineService.getOfflineStatus());
  
  // Format date helper
  const formatDate = (date) => {
    if (!date) return '';
    return new Date(date).toLocaleDateString('en-IN', { 
      day: 'numeric', 
      month: 'short', 
      year: 'numeric' 
    });
  };

  useEffect(() => {
    let unsubscribeBills = null;
    let interval = null;
    
    const setupData = async () => {
      setLoading(true);
      
      // Monitor offline status
      interval = setInterval(() => {
        setOfflineStatus(offlineService.getOfflineStatus());
      }, 1000);
      
      if (offlineStatus.isOnline && user?.uid) {
        // Fetch comprehensive bills data for reports
        unsubscribeBills = firebaseService.subscribeToBills(
          user.uid,
          (fetchedBills) => {
            console.log('Fetched bills for reports:', fetchedBills.length);
            
            // Store bills for paid date calculations
            setBills(fetchedBills);
            
            // Calculate comprehensive analytics
            const analytics = firebaseService.calculateBillsAnalytics(fetchedBills);
            console.log('Calculated reports analytics:', analytics);
            setStats(analytics);
            
            // Generate chart data from real bills
            const chartData = generateChartDataFromBills(fetchedBills);
            const categoryData = generateCategoryDataFromBills(fetchedBills);
            const monthlyData = generateMonthlyDataFromBills(fetchedBills);
            
            console.log('Chart data generated:', { 
              chartData: chartData.length, 
              categoryData: categoryData.length, 
              monthlyData: monthlyData.length,
              monthlyDataSample: monthlyData
            });
            
            setChartData(chartData);
            setCategoryData(categoryData);
            setMonthlyData(monthlyData);
            
            setLoading(false);
          },
          {
            limit: 500,
            orderByField: 'createdAt',
            orderDirection: 'desc'
          }
        );
      } else if (!offlineStatus.isOnline) {
        // Load offline data
        const mockData = offlineService.getMockData();
        setStats(mockData.stats);
        setChartData(sampleTrendData);
        setCategoryData(sampleCategoryData);
        setMonthlyData(sampleMonthlyData);
        setLoading(false);
      }
    };
    
    setupData();
    
    return () => {
      if (interval) clearInterval(interval);
      if (unsubscribeBills && typeof unsubscribeBills === 'function') {
        unsubscribeBills();
      }
    };
  }, [user, dateRange, offlineStatus.isOnline]);

  // Data fetching is now handled in useEffect above

  // Generate chart data from real bills
  const generateChartDataFromBills = (bills) => {
    const last30Days = [];
    const now = new Date();
    
    for (let i = 29; i >= 0; i--) {
      const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const dayBills = bills.filter(bill => {
        const billDate = new Date(bill.createdAt || bill.date);
        return billDate.toDateString() === date.toDateString();
      });
      
      const paidBills = dayBills.filter(bill => bill.status === 'paid');
      const pendingBills = dayBills.filter(bill => bill.status === 'pending');
      
      const paidAmount = paidBills.reduce((sum, bill) => sum + (bill.amount || 0), 0);
      const pendingAmount = pendingBills.reduce((sum, bill) => sum + (bill.amount || 0), 0);
      
      last30Days.push({
        date: date.toISOString().split('T')[0],
        month: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        amount: paidAmount + pendingAmount,
        paid: paidAmount,
        pending: pendingAmount,
        bills: dayBills.length,
        paidCount: paidBills.length,
        pendingCount: pendingBills.length
      });
    }
    
    // If no bills, return sample data for demonstration
    if (bills.length === 0) {
      return last30Days.map(day => ({
        ...day,
        amount: Math.random() * 1000 + 100,
        paid: Math.random() * 500 + 50,
        pending: Math.random() * 500 + 50,
        bills: Math.floor(Math.random() * 5) + 1,
        paidCount: Math.floor(Math.random() * 3) + 1,
        pendingCount: Math.floor(Math.random() * 3) + 1
      }));
    }
    
    return last30Days;
  };

  // Generate category data from real bills
  const generateCategoryDataFromBills = (bills) => {
    const categoryMap = {};
    
    bills.forEach(bill => {
      const category = bill.category || 'other';
      const billAmount = Number(bill.amount) || 0;
      
      if (isNaN(billAmount)) return;
      
      if (!categoryMap[category]) {
        categoryMap[category] = { amount: 0, count: 0 };
      }
      categoryMap[category].amount += billAmount;
      categoryMap[category].count += 1;
    });
    
    // Assign unique vibrant colors to each category
    // Each category gets a distinct color from the palette
    const vibrantColors = ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF', '#FF9F40'];
    
    // Get sorted unique categories for consistent color assignment
    const uniqueCategories = Array.from(new Set(Object.keys(categoryMap))).sort();
    
    // Create color mapping: each unique category gets a unique color
    const categoryColorMap = new Map();
    uniqueCategories.forEach((category, index) => {
      categoryColorMap.set(category, vibrantColors[index % vibrantColors.length]);
    });
    
    const result = Object.entries(categoryMap).map(([category, data]) => {
      const categoryName = category.charAt(0).toUpperCase() + category.slice(1);
      return {
        name: categoryName,
        value: data.amount,
        amount: data.amount,
        count: data.count,
        color: categoryColorMap.get(category) || vibrantColors[0] // Unique color per category
      };
    });
    
    // Sort by amount descending for better visualization
    result.sort((a, b) => b.value - a.value);
    
    // If no bills or empty result, return sample data for demonstration
    if (bills.length === 0 || result.length === 0) {
      return [
        { name: 'Food', value: 2500, amount: 2500, count: 15, color: '#FF6384' },
        { name: 'Transport', value: 1800, amount: 1800, count: 12, color: '#36A2EB' },
        { name: 'Utilities', value: 3200, amount: 3200, count: 8, color: '#4BC0C0' },
        { name: 'Shopping', value: 1500, amount: 1500, count: 6, color: '#9966FF' },
        { name: 'Healthcare', value: 800, amount: 800, count: 3, color: '#FFCE56' },
        { name: 'Other', value: 1200, amount: 1200, count: 5, color: '#FF9F40' }
      ];
    }
    
    return result;
  };

  // Generate monthly data from real bills
  const generateMonthlyDataFromBills = (bills) => {
    const monthlyMap = {};
    
    bills.forEach(bill => {
      if (!bill.createdAt && !bill.date) return;
      
      const date = new Date(bill.createdAt || bill.date);
      const billAmount = Number(bill.amount) || 0;
      
      if (isNaN(date.getTime()) || isNaN(billAmount)) return;
      
      // Get last 12 months
      const now = new Date();
      const monthsAgo = (now.getFullYear() - date.getFullYear()) * 12 + (now.getMonth() - date.getMonth());
      
      if (monthsAgo >= 0 && monthsAgo < 12) {
        const monthKey = date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
        
        if (!monthlyMap[monthKey]) {
          monthlyMap[monthKey] = { amount: 0, count: 0 };
        }
        monthlyMap[monthKey].amount += billAmount;
        monthlyMap[monthKey].count += 1;
      }
    });
    
    // If no data, return sample data
    if (Object.keys(monthlyMap).length === 0) {
      return [
        { month: 'Jan', amount: 2400, bills: 12 },
        { month: 'Feb', amount: 1398, bills: 8 },
        { month: 'Mar', amount: 9800, bills: 15 },
        { month: 'Apr', amount: 3908, bills: 10 },
        { month: 'May', amount: 4800, bills: 14 },
        { month: 'Jun', amount: 3800, bills: 11 },
      ];
    }
    
    // Sort by date and return
    return Object.entries(monthlyMap)
      .map(([month, data]) => ({
        month,
        amount: data.amount,
        bills: data.count
      }))
      .sort((a, b) => new Date(a.month) - new Date(b.month));
  };

  // Modern vibrant color palette
  const vibrantColorPalette = ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF', '#FF9F40'];
  
  // Get category color - Modern vibrant colors with distinct mapping
  const getCategoryColor = (category) => {
    const categoryLower = category.toLowerCase();
    
    // Map categories to vibrant colors
    const colorMap = {
      'food': '#FF6384',           // Coral/Pink
      'groceries': '#FF6384',      // Coral/Pink
      'transport': '#36A2EB',      // Blue
      'transportation': '#36A2EB', // Blue
      'utilities': '#4BC0C0',      // Teal/Cyan
      'utility': '#4BC0C0',       // Teal/Cyan
      'shopping': '#9966FF',       // Purple
      'retail': '#9966FF',         // Purple
      'healthcare': '#4BC0C0',    // Teal/Cyan
      'health': '#4BC0C0',        // Teal/Cyan
      'medical': '#4BC0C0',       // Teal/Cyan
      'pharmacy': '#4BC0C0',      // Teal/Cyan
      'entertainment': '#FF6384',  // Coral/Pink
      'restaurant': '#FF6384',     // Coral/Pink
      'dining': '#FF6384',         // Coral/Pink
      'education': '#FFCE56',      // Yellow
      'school': '#FFCE56',         // Yellow
      'college': '#FFCE56',        // Yellow
      'university': '#FFCE56',     // Yellow
      'fuel': '#FF9F40',           // Orange
      'petrol': '#FF9F40',         // Orange
      'diesel': '#FF9F40',         // Orange
      'rent': '#36A2EB',           // Blue
      'telecommunications': '#9966FF', // Purple
      'telecom': '#9966FF',        // Purple
      'mobile': '#9966FF',         // Purple
      'phone': '#9966FF',          // Purple
      'internet': '#9966FF',       // Purple
      'broadband': '#9966FF',      // Purple
      'banking': '#36A2EB',        // Blue
      'bank': '#36A2EB',           // Blue
      'insurance': '#36A2EB',      // Blue
      'electricity': '#FFCE56',    // Yellow
      'water': '#4BC0C0',          // Teal/Cyan
      'gas': '#FF9F40',            // Orange
      'other': '#9966FF'           // Purple
    };
    
    // Return mapped color or cycle through palette
    return colorMap[categoryLower] || vibrantColorPalette[categoryLower.charCodeAt(0) % vibrantColorPalette.length];
  };

  const handleExport = async () => {
    try {
      const result = await billService.exportBillsToCSV(user.uid, {
        dateRange: dateRange
      });
      
      if (result.success) {
        // Create CSV download
        const csvContent = result.data.map(row => 
          Object.values(row).map(value => `"${value}"`).join(',')
        ).join('\n');
        
        const headers = Object.keys(result.data[0]).map(key => 
          `"${key}"`
        ).join(',');
        
        const csv = headers + '\n' + csvContent;
        
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
        link.href = url;
        link.download = `billbox-reports-${new Date().toISOString().split('T')[0]}.csv`;
      link.click();
        window.URL.revokeObjectURL(url);
        
        toast.success('Report exported successfully!');
      } else {
        toast.error('Failed to export report');
      }
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export report');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <Box>
        <Grid container spacing={3}>
          {[1, 2, 3, 4].map((item) => (
            <Grid item xs={12} sm={6} md={3} key={item}>
              <Skeleton variant="rectangular" height={120} />
            </Grid>
          ))}
        </Grid>
      </Box>
    );
  }

  return (
    <Box>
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
        
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ position: 'relative', zIndex: 1, flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant="h3" sx={{ 
              color: 'white', 
              fontWeight: 800,
              textShadow: '2px 2px 4px rgba(0,0,0,0.2)',
              mb: 1
            }}>
              📊 Reports & Analytics
            </Typography>
            <Typography variant="h6" sx={{ color: 'rgba(255,255,255,0.9)', fontWeight: 300 }}>
              Analyze your spending patterns and bill trends
            </Typography>
          </Box>
          <Stack direction="row" spacing={2} flexWrap="wrap">
            <FormControl size="small" sx={{ minWidth: 120 }}>
              <InputLabel sx={{ color: 'rgba(255,255,255,0.8)' }}>Date Range</InputLabel>
              <Select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value)}
                label="Date Range"
                sx={{
                  backgroundColor: 'rgba(255,255,255,0.2)',
                  color: 'white',
                  border: '1px solid rgba(255,255,255,0.3)',
                  '&:hover': {
                    backgroundColor: 'rgba(255,255,255,0.3)'
                  },
                  '& .MuiSelect-icon': {
                    color: 'white'
                  }
                }}
              >
                <MenuItem value="1month">Last Month</MenuItem>
                <MenuItem value="3months">Last 3 Months</MenuItem>
                <MenuItem value="6months">Last 6 Months</MenuItem>
                <MenuItem value="1year">Last Year</MenuItem>
              </Select>
            </FormControl>
            <Button
              variant="contained"
              startIcon={<DownloadIcon />}
              onClick={handleExport}
              sx={{
                background: 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)',
                color: 'white',
                fontWeight: 600,
                px: 3,
                boxShadow: '0 4px 15px rgba(56,239,125,0.4)',
                '&:hover': {
                  background: 'linear-gradient(135deg, #0d8a7e 0%, #2dd569 100%)',
                  transform: 'translateY(-2px)',
                  boxShadow: '0 6px 20px rgba(56,239,125,0.6)'
                },
                transition: 'all 0.3s ease'
              }}
            >
              Export CSV
            </Button>
            <Button
              variant="contained"
              startIcon={<PrintIcon />}
              onClick={handlePrint}
              sx={{
                background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
                color: 'white',
                fontWeight: 600,
                px: 3,
                boxShadow: '0 4px 15px rgba(245,87,108,0.4)',
                '&:hover': {
                  background: 'linear-gradient(135deg, #dc7be6 0%, #e03d55 100%)',
                  transform: 'translateY(-2px)',
                  boxShadow: '0 6px 20px rgba(245,87,108,0.6)'
                },
                transition: 'all 0.3s ease'
              }}
            >
              Print
            </Button>
          </Stack>
        </Stack>
      </Box>

      {/* Offline Status Alert */}
      {!offlineStatus.isOnline && (
        <Alert severity="warning" sx={{ mb: 3 }}>
          You are offline. Showing cached data. Some features may not be available.
        </Alert>
      )}

        {/* Summary Cards with Gradients */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{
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
              <Stack direction="row" alignItems="center" justifyContent="space-between">
                <Box>
                  <Typography variant="h3" fontWeight="bold" sx={{ color: 'white', mb: 0.5 }}>
                    {stats?.totalBills || 0}
                  </Typography>
                  <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.9)' }}>
                    Total Bills
                  </Typography>
                </Box>
                <AssessmentIcon sx={{ fontSize: 50, color: 'rgba(255,255,255,0.9)' }} />
              </Stack>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{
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
              <Stack direction="row" alignItems="center" justifyContent="space-between">
                <Box>
                  <Typography variant="h3" fontWeight="bold" sx={{ color: 'white', mb: 0.5 }}>
                    ₹{(Number(stats?.totalAmount) || 0).toFixed(2)}
                  </Typography>
                  <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.9)' }}>
                    Total Amount
                  </Typography>
                </Box>
                <TrendingUpIcon sx={{ fontSize: 50, color: 'rgba(255,255,255,0.9)' }} />
              </Stack>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{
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
              <Stack direction="row" alignItems="center" justifyContent="space-between">
                <Box>
                  <Typography variant="h3" fontWeight="bold" sx={{ color: 'white', mb: 0.5 }}>
                    {stats?.paidBills || 0}
                  </Typography>
                  <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.9)' }}>
                    Paid Bills
                  </Typography>
                  {(() => {
                    const paidBillsWithDate = bills.filter(b => b.status === 'paid' && b.paidDate);
                    if (paidBillsWithDate.length > 0) {
                      // Get most recent paid date
                      const paidDates = paidBillsWithDate
                        .map(b => new Date(b.paidDate))
                        .sort((a, b) => b - a);
                      const mostRecent = paidDates[0];
                      return (
                        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.8)', mt: 0.5, display: 'block' }}>
                          Latest: {formatDate(mostRecent)}
                        </Typography>
                      );
                    }
                    return null;
                  })()}
                </Box>
                <PieChartIcon sx={{ fontSize: 50, color: 'rgba(255,255,255,0.9)' }} />
              </Stack>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card sx={{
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
              <Stack direction="row" alignItems="center" justifyContent="space-between">
                <Box>
                  <Typography variant="h3" fontWeight="bold" sx={{ color: 'white', mb: 0.5 }}>
                    {stats?.pendingBills || 0}
                  </Typography>
                  <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.9)' }}>
                    Pending Bills
                  </Typography>
                </Box>
                <BarChartIcon sx={{ fontSize: 50, color: 'rgba(255,255,255,0.9)' }} />
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Charts */}
      <Grid container spacing={3}>
        {/* Monthly Trend */}
        <Grid item xs={12} lg={8}>
          <Card sx={{
            boxShadow: '0 8px 32px rgba(0,0,0,0.1)',
            borderRadius: 3,
            background: 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)',
            border: '1px solid rgba(102,126,234,0.1)'
          }}>
            <CardContent>
              <Stack direction="row" alignItems="center" sx={{ mb: 3 }}>
                <Box sx={{
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  borderRadius: 2,
                  p: 1.5,
                  mr: 2
                }}>
                  <TrendingUpIcon sx={{ color: 'white', fontSize: 28 }} />
                </Box>
                <Typography variant="h5" fontWeight="bold" sx={{ color: '#1F2937' }}>
                  📈 Monthly Spending Trend
                </Typography>
              </Stack>
              <Box sx={{ height: 300 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                    <defs>
                      <linearGradient id="monthlyGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3B82F6" stopOpacity={1}/>
                        <stop offset="50%" stopColor="#8B5CF6" stopOpacity={1}/>
                        <stop offset="100%" stopColor="#EC4899" stopOpacity={1}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis 
                      dataKey="month" 
                      stroke="#6B7280"
                      tick={{ fontSize: 12, fill: '#6B7280' }}
                    />
                    <YAxis 
                      stroke="#6B7280"
                      tick={{ fontSize: 12, fill: '#6B7280' }}
                      tickFormatter={(value) => `₹${value}`}
                    />
                    <RechartsTooltip 
                      formatter={(value) => [`₹${value}`, 'Amount']}
                      contentStyle={{ background: '#1F2937', border: 'none', borderRadius: '8px', color: '#F9FAFB' }}
                    />
                    <Legend />
                    <Bar 
                      dataKey="amount" 
                      fill="url(#monthlyGradient)" 
                      name="Monthly Spending"
                      radius={[10, 10, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Category Breakdown */}
        <Grid item xs={12} lg={4}>
          <Card sx={{
            boxShadow: '0 8px 32px rgba(0,0,0,0.1)',
            borderRadius: 3,
            background: 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)',
            border: '1px solid rgba(139,92,246,0.1)'
          }}>
            <CardContent>
              <Stack direction="row" alignItems="center" sx={{ mb: 3 }}>
                <Box sx={{
                  background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
                  borderRadius: 2,
                  p: 1.5,
                  mr: 2
                }}>
                  <PieChartIcon sx={{ color: 'white', fontSize: 28 }} />
                </Box>
                <Typography variant="h5" fontWeight="bold" sx={{ color: '#1F2937' }}>
                  🥧 Category Breakdown
                </Typography>
              </Stack>
              <Box sx={{ height: 300 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      cx="50%"
                      cy="50%"
                      innerRadius={0}
                      outerRadius={110}
                      paddingAngle={3}
                      dataKey="value"
                      nameKey="name"
                    >
                      {categoryData.map((entry, index) => {
                        // Each category uses the color assigned from generateCategoryDataFromBills
                        // This ensures each category slice has a unique vibrant color
                        const vibrantColors = ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF', '#FF9F40'];
                        // Priority: use assigned color from data, then cycle through palette
                        const color = entry.color || vibrantColors[index % vibrantColors.length];
                        return (
                          <Cell 
                            key={`cell-${index}`} 
                            fill={color}
                            stroke="#FFFFFF"
                            strokeWidth={2}
                          />
                        );
                      })}
                    </Pie>
                    <RechartsTooltip 
                      formatter={(value, name, props) => [
                        `₹${value.toFixed(2)}`, 
                        `${props.payload.name} (${props.payload.count} bills)`
                      ]}
                      contentStyle={{ background: '#1F2937', border: 'none', borderRadius: '8px', color: '#F9FAFB' }}
                    />
                    <Legend 
                      wrapperStyle={{ paddingTop: '20px' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Spending Trend Line Chart */}
        <Grid item xs={12}>
          <Card sx={{
            boxShadow: '0 8px 32px rgba(0,0,0,0.1)',
            borderRadius: 3,
            background: 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)',
            border: '1px solid rgba(16,185,129,0.1)'
          }}>
            <CardContent>
              <Stack direction="row" alignItems="center" sx={{ mb: 3 }}>
                <Box sx={{
                  background: 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)',
                  borderRadius: 2,
                  p: 1.5,
                  mr: 2
                }}>
                  <TrendingUpIcon sx={{ color: 'white', fontSize: 28 }} />
                </Box>
                <Typography variant="h5" fontWeight="bold" sx={{ color: '#1F2937' }}>
                  📊 Daily Spending Trend (Last 30 Days)
                </Typography>
              </Stack>
              <Box sx={{ height: 300 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis 
                      dataKey="month" 
                      tick={{ fontSize: 12, fill: '#6B7280' }}
                      angle={-45}
                      textAnchor="end"
                      height={60}
                      stroke="#6B7280"
                    />
                    <YAxis 
                      tick={{ fontSize: 12, fill: '#6B7280' }}
                      tickFormatter={(value) => `₹${value}`}
                      stroke="#6B7280"
                    />
                    <RechartsTooltip 
                      formatter={(value, name) => [
                        `₹${value.toFixed(2)}`, 
                        name === 'amount' ? 'Total Amount' : name === 'paid' ? 'Paid' : 'Pending'
                      ]}
                      labelFormatter={(label) => `Date: ${label}`}
                      contentStyle={{ background: '#1F2937', border: 'none', borderRadius: '8px', color: '#F9FAFB' }}
                    />
                    <Legend 
                      wrapperStyle={{ paddingTop: '10px' }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="paid" 
                      stroke="#10B981" 
                      strokeWidth={3}
                      dot={{ fill: '#10B981', strokeWidth: 2, r: 5 }}
                      activeDot={{ r: 7, stroke: '#10B981', strokeWidth: 3 }}
                      name="Paid Bills"
                    />
                    <Line 
                      type="monotone" 
                      dataKey="pending" 
                      stroke="#F59E0B" 
                      strokeWidth={3}
                      dot={{ fill: '#F59E0B', strokeWidth: 2, r: 5 }}
                      activeDot={{ r: 7, stroke: '#F59E0B', strokeWidth: 3 }}
                      name="Pending Bills"
                    />
                    <Line 
                      type="monotone" 
                      dataKey="amount" 
                      stroke="#3B82F6" 
                      strokeWidth={3}
                      dot={{ fill: '#3B82F6', strokeWidth: 2, r: 5 }}
                      activeDot={{ r: 7, stroke: '#3B82F6', strokeWidth: 3 }}
                      name="Total Spending"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Paid vs Pending Trend */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Stack direction="row" alignItems="center" sx={{ mb: 3 }}>
                <BarChartIcon color="primary" sx={{ mr: 1 }} />
                <Typography variant="h6" fontWeight="bold">
                  Paid vs Pending Bills Trend
                </Typography>
              </Stack>
              <Box sx={{ height: 300 }}>
            <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                    <defs>
                      <linearGradient id="paidGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10B981" stopOpacity={1}/>
                        <stop offset="100%" stopColor="#059669" stopOpacity={1}/>
                      </linearGradient>
                      <linearGradient id="pendingGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#F59E0B" stopOpacity={1}/>
                        <stop offset="100%" stopColor="#D97706" stopOpacity={1}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis 
                  dataKey="month" 
                      tick={{ fontSize: 12, fill: '#6B7280' }}
                      angle={-45}
                      textAnchor="end"
                      height={60}
                      stroke="#6B7280"
                />
                <YAxis 
                      tick={{ fontSize: 12, fill: '#6B7280' }}
                      tickFormatter={(value) => `₹${value}`}
                      stroke="#6B7280"
                    />
                    <RechartsTooltip 
                      formatter={(value, name) => [
                        `₹${value.toFixed(2)}`, 
                        name === 'paid' ? 'Paid Bills' : 'Pending Bills'
                      ]}
                      labelFormatter={(label) => `Date: ${label}`}
                      contentStyle={{ background: '#1F2937', border: 'none', borderRadius: '8px', color: '#F9FAFB' }}
                    />
                    <Legend 
                      wrapperStyle={{ paddingTop: '10px' }}
                    />
                    <Bar 
                      dataKey="paid" 
                      fill="url(#paidGradient)" 
                      name="Paid Bills"
                      radius={[8, 8, 0, 0]}
                />
                <Bar 
                      dataKey="pending" 
                      fill="url(#pendingGradient)" 
                      name="Pending Bills"
                      radius={[8, 8, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};

export default Reports;
