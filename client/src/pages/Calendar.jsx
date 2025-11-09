import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Typography,
  Button,
  Card,
  CardContent,
  CardHeader,
  Grid,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Chip,
  CircularProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  IconButton,
  Tooltip,
  Divider,
  Stack,
  Paper,
  Avatar
} from '@mui/material';
import {
  CalendarToday as CalendarIcon,
  Event as EventIcon,
  Add as AddIcon,
  Refresh as RefreshIcon,
  Settings as SettingsIcon,
  Today as TodayIcon,
  Schedule as ScheduleIcon,
  LocationOn as LocationIcon,
  Description as DescriptionIcon,
  Google as GoogleIcon,
  Logout as LogoutIcon,
  ChevronLeft as ChevronLeftIcon,
  ChevronRight as ChevronRightIcon,
  Receipt as ReceiptIcon,
  Email as EmailIcon,
  Warning as WarningIcon
} from '@mui/icons-material';
import { format, isToday as isTodayDate, isTomorrow, isThisWeek, isThisMonth, parseISO } from 'date-fns';
import googleCalendarService from '../services/googleCalendarService';
import emailService from '../services/emailService';
import expenditureService from '../services/expenditureService';
import firebaseService from '../services/firebaseService';
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';

const Calendar = () => {
  const { user } = useAuth();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [calendars, setCalendars] = useState([]);
  const [events, setEvents] = useState([]);
  const [bills, setBills] = useState([]);
  const [selectedCalendar, setSelectedCalendar] = useState('all');
  const [viewMode, setViewMode] = useState('calendar'); // calendar, today, week, month
  const [currentDate, setCurrentDate] = useState(new Date());
  const [createEventDialog, setCreateEventDialog] = useState(false);
  const [emailDialog, setEmailDialog] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [billDetailsDialog, setBillDetailsDialog] = useState(false);
  const [selectedDayBills, setSelectedDayBills] = useState([]);
  const [selectedDay, setSelectedDay] = useState(null);
  const [newEvent, setNewEvent] = useState({
    summary: '',
    description: '',
    location: '',
    start: { 
      dateTime: new Date().toISOString().slice(0, 16), // Default to current date/time in local format
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone 
    },
    end: { 
      dateTime: new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16), // Default to 1 hour later
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone 
    }
  });

  // Helper function to safely convert dates from Firestore
  const safeDateConversion = useCallback((dateValue) => {
    // Silent fallback for missing dates
    if (!dateValue) {
      return new Date();
    }
    
    try {
      // Handle Firestore Timestamp
      if (dateValue && typeof dateValue.toDate === 'function') {
        const convertedDate = dateValue.toDate();
        if (isNaN(convertedDate.getTime())) {
          return new Date();
        }
        return convertedDate;
      }
      
      // Handle regular Date object
      if (dateValue instanceof Date) {
        if (isNaN(dateValue.getTime())) {
          return new Date();
        }
        return dateValue;
      }
      
      // Handle string or number
      const date = new Date(dateValue);
      
      // Check if date is valid
      if (isNaN(date.getTime())) {
        return new Date();
      }
      
      // Check if date is in valid range (not too far in past or future)
      const now = new Date();
      const maxPast = new Date(now.getTime() - 100 * 365 * 24 * 60 * 60 * 1000); // 100 years ago
      const maxFuture = new Date(now.getTime() + 100 * 365 * 24 * 60 * 60 * 1000); // 100 years from now
      
      if (date < maxPast || date > maxFuture) {
        return new Date();
      }
      
      return date;
    } catch (e) {
      // Silent fallback
      return new Date();
    }
  }, []);

  // Initialize Google Calendar service
  useEffect(() => {
    initializeCalendar();
  }, [user]);

  // Fetch bills from Firebase and convert to calendar events
  useEffect(() => {
    if (!user?.uid) return;

    console.log('Fetching bills from Firebase for calendar...');
    
    const unsubscribe = firebaseService.subscribeToBills(
      user.uid,
      (fetchedBills) => {
        console.log('Fetched bills for calendar:', fetchedBills.length);
        setBills(fetchedBills);
      },
      {
        limit: 1000, // Fetch all bills
        orderByField: 'createdAt',
        orderDirection: 'desc'
      }
    );
    
    return () => unsubscribe();
  }, [user?.uid]);

  // Convert bills to calendar events whenever bills change
  useEffect(() => {
    if (!bills.length) return;

    // Convert bills to calendar events with silent error handling
    const validBills = bills.filter(bill => {
      // Quick check if bill has a date field at all
      return bill && (bill.date !== null && bill.date !== undefined);
    });

    const billEvents = validBills.map(bill => {
      try {
        const billDate = safeDateConversion(bill.date);
        const dueDate = bill.dueDate ? safeDateConversion(bill.dueDate) : billDate;
        
        // Silent validation - don't log warnings, just use fallback
        if (isNaN(billDate.getTime()) || isNaN(dueDate.getTime())) {
          // Use current date as fallback silently
          const fallbackDate = new Date();
          return {
            id: bill.id || `bill-${Date.now()}-${Math.random()}`,
            summary: bill.vendor || 'Unknown Vendor',
            description: `${bill.description || 'Bill'}\nAmount: ₹${bill.amount || 0}`,
            location: bill.invoiceNumber || '',
            start: {
              dateTime: fallbackDate.toISOString(),
              timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
            },
            end: {
              dateTime: fallbackDate.toISOString(),
              timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
            },
            billData: bill
          };
        }
        
        return {
          id: bill.id || `bill-${Date.now()}-${Math.random()}`,
          summary: bill.vendor || 'Unknown Vendor',
          description: `${bill.description || 'Bill'}\nAmount: ₹${bill.amount || 0}`,
          location: bill.invoiceNumber || '',
          start: {
            dateTime: billDate.toISOString(),
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
          },
          end: {
            dateTime: dueDate.toISOString(),
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
          },
          billData: bill // Store full bill data
        };
      } catch (error) {
        // Silently skip bills that can't be converted
        return null;
      }
    }).filter(event => event !== null);
    
    console.log(`Successfully converted ${billEvents.length} of ${bills.length} bills to calendar events`);
    
    // Update events with bill events
    setEvents(billEvents);
  }, [bills, safeDateConversion]);

  const initializeCalendar = async () => {
    try {
      setIsLoading(true);
      
      // Always initialize for bill payments - no authentication needed
      const isAuth = await googleCalendarService.initialize();
      setIsAuthenticated(isAuth);
      
      if (isAuth) {
        await loadCalendars();
        await loadEvents();
      }
    } catch (error) {
      console.error('Error initializing calendar:', error);
      toast.error('Failed to initialize Bill Payment Calendar');
    } finally {
      setIsLoading(false);
    }
  };

  const loadCalendars = async () => {
    try {
      const calendarList = await googleCalendarService.getCalendarList();
      setCalendars(calendarList);
    } catch (error) {
      console.error('Error loading calendars:', error);
      toast.error('Failed to load calendars');
    }
  };

  const loadEvents = async () => {
    try {
      let eventsData = [];
      
      switch (viewMode) {
        case 'today':
          eventsData = await googleCalendarService.getTodayEvents(selectedCalendar);
          break;
        case 'week':
          eventsData = await googleCalendarService.getWeekEvents(selectedCalendar);
          break;
        case 'month':
          eventsData = await googleCalendarService.getMonthEvents(selectedCalendar);
          break;
        default:
          eventsData = await googleCalendarService.getTodayEvents(selectedCalendar);
      }
      
      setEvents(eventsData);
    } catch (error) {
      console.error('Error loading events:', error);
      toast.error('Failed to load events');
    }
  };

  const handleRequestPermissions = async () => {
    try {
      const success = await googleCalendarService.requestCalendarPermissions();
      if (success) {
        setIsAuthenticated(true);
        await loadCalendars();
        await loadEvents();
        toast.success('Google Calendar access granted!');
      } else {
        toast.error('Failed to grant calendar permissions');
      }
    } catch (error) {
      console.error('Error requesting permissions:', error);
      toast.error('Failed to request calendar permissions');
    }
  };

  const handleRefresh = async () => {
    if (isAuthenticated) {
      await loadEvents();
      toast.success('Events refreshed');
    }
  };

  const handleCalendarChange = async (calendarId) => {
    setSelectedCalendar(calendarId);
    await loadEvents();
  };

  const handleViewModeChange = async (mode) => {
    setViewMode(mode);
    if (mode !== 'calendar') {
      await loadEvents();
    }
  };

  const handlePreviousMonth = () => {
    setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  const handleDayClick = (day) => {
    const dayBills = getBillsForDate(day);
    setSelectedDayBills(dayBills);
    setSelectedDay(day);
    setBillDetailsDialog(true);
  };

  const handleSendEmailReminder = async () => {
    try {
      setSendingEmail(true);
      
      // Initialize EmailJS
      emailService.initialize();
      
      // Get user expenditure data
      const expenditureData = await expenditureService.getUserStatistics(user.uid);
      
      // Ensure we have valid data
      if (!expenditureData || !Array.isArray(expenditureData.bills)) {
        console.log('No valid expenditure data found, using empty data');
        expenditureData.bills = [];
      }
      
      // Send detailed bill reminder email with total expenses
      const result = await emailService.sendDetailedBillReminder(
        user.uid,
        expenditureData
      );

      if (result.success) {
        toast.success('Bill reminder email sent successfully!');
        setEmailDialog(false);
      } else {
        toast.error(`Failed to send email: ${result.error}`);
      }
    } catch (error) {
      console.error('Error sending email reminder:', error);
      toast.error('Failed to send email reminder');
    } finally {
      setSendingEmail(false);
    }
  };

  const handleSendOverdueAlert = async () => {
    if (!user?.email) {
      toast.error('User email not available');
      return;
    }

    try {
      setSendingEmail(true);
      
      // Initialize EmailJS
      emailService.initialize();
      
      // Get overdue bills
      const overdueBills = await expenditureService.getOverdueBills(user.uid);
      
      if (overdueBills.length === 0) {
        toast.info('No overdue bills found');
        return;
      }

      // Send overdue alert
      const result = await emailService.sendOverdueAlert(
        user.email,
        user.displayName || 'User',
        overdueBills
      );

      if (result.success) {
        toast.success('Overdue alert email sent successfully!');
      } else {
        toast.error(`Failed to send overdue alert: ${result.error}`);
      }
    } catch (error) {
      console.error('Error sending overdue alert:', error);
      toast.error('Failed to send overdue alert');
    } finally {
      setSendingEmail(false);
    }
  };

  const handleTestEmail = async () => {
    try {
      setSendingEmail(true);
      
      console.log('Sending test email using database user details');
      
      // Initialize EmailJS
      emailService.initialize();
      
      // Send test email using database user details
      const result = await emailService.sendEmailWithUserDetails(
        user.uid,
        'This is a test email from BillBox to verify EmailJS integration is working correctly.'
      );

      if (result.success) {
        toast.success('Test email sent successfully! Check your inbox.');
      } else {
        toast.error(`Failed to send test email: ${result.error}`);
      }
    } catch (error) {
      console.error('Error sending test email:', error);
      toast.error('Failed to send test email');
    } finally {
      setSendingEmail(false);
    }
  };

  const generateCalendarDays = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startDate = new Date(firstDay);
    startDate.setDate(startDate.getDate() - firstDay.getDay());
    
    const days = [];
    const currentDay = new Date(startDate);
    
    for (let i = 0; i < 42; i++) { // 6 weeks * 7 days
      days.push(new Date(currentDay));
      currentDay.setDate(currentDay.getDate() + 1);
    }
    
    return days;
  };

  const getBillsForDate = (date) => {
    return events.filter(event => {
      if (!event.start || !event.start.dateTime) return false;
      
      try {
        const eventDate = new Date(event.start.dateTime);
        
        // Check if date is valid
        if (isNaN(eventDate.getTime())) {
          return false;
        }
        
        const targetDateStr = date.toDateString();
        const eventDateStr = eventDate.toDateString();
        
        // Also check the bill date if it exists
        if (event.billData) {
          try {
            const billDate = safeDateConversion(event.billData.date);
            if (billDate && !isNaN(billDate.getTime()) && billDate.toDateString() === targetDateStr) {
              return true;
            }
          } catch (e) {
            console.warn('Error getting bill date:', e);
          }
        }
        
        return eventDateStr === targetDateStr;
      } catch (error) {
        console.warn('Error filtering bills for date:', error);
        return false;
      }
    });
  };

  const handleCreateEvent = async () => {
    try {
      // Validate required fields
      if (!newEvent.summary.trim()) {
        toast.error('Please enter a bill title');
        return;
      }

      if (!newEvent.start.dateTime) {
        toast.error('Please select a due date');
        return;
      }

      // Validate date format
      const startDate = new Date(newEvent.start.dateTime);
      if (isNaN(startDate.getTime())) {
        toast.error('Please enter a valid due date');
        return;
      }

      await googleCalendarService.createEvent(selectedCalendar, newEvent);
      toast.success('Bill payment created successfully');
      setCreateEventDialog(false);
      setNewEvent({
        summary: '',
        description: '',
        location: '',
        start: { 
          dateTime: new Date().toISOString().slice(0, 16),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone 
        },
        end: { 
          dateTime: new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone 
        }
      });
      
      // Refresh events if not in calendar view
      if (viewMode !== 'calendar') {
        await loadEvents();
      }
    } catch (error) {
      console.error('Error creating event:', error);
      toast.error('Failed to create bill payment');
    }
  };

  const handleSignOut = async () => {
    try {
      googleCalendarService.signOut();
      setIsAuthenticated(false);
      setCalendars([]);
      setEvents([]);
      toast.success('Signed out from Google Calendar');
    } catch (error) {
      console.error('Error signing out:', error);
      toast.error('Failed to sign out');
    }
  };

  const formatEventTime = (event) => {
    if (event.start.dateTime) {
      const startTime = parseISO(event.start.dateTime);
      const endTime = parseISO(event.end.dateTime);
      return `${format(startTime, 'h:mm a')} - ${format(endTime, 'h:mm a')}`;
    } else if (event.start.date) {
      return 'All day';
    }
    return 'No time specified';
  };

  const getEventDate = (event) => {
    if (event.start.dateTime) {
      return parseISO(event.start.dateTime);
    } else if (event.start.date) {
      return parseISO(event.start.date);
    }
    return new Date();
  };

  const getEventStatus = (event) => {
    const eventDate = getEventDate(event);
    
    if (isTodayDate(eventDate)) {
      return { label: 'Today', color: 'primary' };
    } else if (isTomorrow(eventDate)) {
      return { label: 'Tomorrow', color: 'secondary' };
    } else if (isThisWeek(eventDate)) {
      return { label: 'This Week', color: 'info' };
    } else if (isThisMonth(eventDate)) {
      return { label: 'This Month', color: 'success' };
    } else {
      return { label: 'Upcoming', color: 'default' };
    }
  };

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  if (!isAuthenticated) {
    return (
      <Box>
        <Card>
          <CardContent sx={{ textAlign: 'center', py: 6 }}>
            <CalendarIcon sx={{ fontSize: 64, color: 'primary.main', mb: 2 }} />
            <Typography variant="h4" gutterBottom>
              Bill Payment Calendar
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
              Loading your bill payment schedule...
            </Typography>
            <CircularProgress />
          </CardContent>
        </Card>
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
        
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ position: 'relative', zIndex: 1 }}>
          <Box>
            <Typography variant="h3" gutterBottom sx={{ 
              color: 'white', 
              fontWeight: 800,
              textShadow: '2px 2px 4px rgba(0,0,0,0.2)'
            }}>
              📅 Bill Payment Calendar
            </Typography>
            <Typography variant="h6" sx={{ color: 'rgba(255,255,255,0.9)', fontWeight: 300 }}>
              Track your bill due dates and payment schedule
            </Typography>
          </Box>
          <Stack direction="row" spacing={2} flexWrap="wrap">
            <Button
              variant="contained"
              startIcon={<RefreshIcon />}
              onClick={handleRefresh}
              sx={{
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                color: 'white',
                fontWeight: 600,
                px: 3,
                boxShadow: '0 4px 15px rgba(102,126,234,0.4)',
                '&:hover': {
                  background: 'linear-gradient(135deg, #5568d3 0%, #6b3d91 100%)',
                  transform: 'translateY(-2px)',
                  boxShadow: '0 6px 20px rgba(102,126,234,0.6)'
                },
                transition: 'all 0.3s ease'
              }}
            >
              Refresh
            </Button>
            <Button
              variant="contained"
              startIcon={<EmailIcon />}
              onClick={() => setEmailDialog(true)}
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
              Send Reminder
            </Button>
            <Button
              variant="contained"
              startIcon={<WarningIcon />}
              onClick={handleSendOverdueAlert}
              disabled={sendingEmail}
              sx={{
                background: 'linear-gradient(135deg, #ff6b6b 0%, #ee5a6f 100%)',
                color: 'white',
                fontWeight: 600,
                px: 3,
                boxShadow: '0 4px 15px rgba(238,90,111,0.4)',
                '&:hover': {
                  background: 'linear-gradient(135deg, #ff5252 0%, #d04a5a 100%)',
                  transform: 'translateY(-2px)',
                  boxShadow: '0 6px 20px rgba(238,90,111,0.6)'
                },
                '&:disabled': {
                  background: 'rgba(238,90,111,0.5)',
                  boxShadow: 'none'
                },
                transition: 'all 0.3s ease'
              }}
            >
              Overdue Alert
            </Button>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => setCreateEventDialog(true)}
              sx={{
                background: 'linear-gradient(135deg, #11998e 0%, #38ef7d 100%)',
                color: 'white',
                fontWeight: 700,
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
              ✨ Add Bill Payment
            </Button>
            <Tooltip title="Sign out">
              <IconButton 
                onClick={handleSignOut}
                sx={{
                  backgroundColor: 'rgba(255,255,255,0.2)',
                  color: 'white',
                  border: '2px solid rgba(255,255,255,0.3)',
                  '&:hover': {
                    backgroundColor: 'rgba(255,255,255,0.3)',
                    border: '2px solid rgba(255,255,255,0.5)',
                    transform: 'rotate(15deg) scale(1.1)'
                  },
                  transition: 'all 0.3s ease'
                }}
              >
                <LogoutIcon />
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>
      </Box>

      {/* Controls with Gradient Background */}
      <Card sx={{ 
        mb: 3,
        background: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
        boxShadow: '0 4px 20px rgba(0,0,0,0.1)'
      }}>
        <CardContent>
          <Grid container spacing={3} alignItems="center">
            <Grid item xs={12} md={4}>
              <FormControl fullWidth>
                <InputLabel>Bill Category</InputLabel>
                <Select
                  value={selectedCalendar}
                  onChange={(e) => handleCalendarChange(e.target.value)}
                  label="Bill Category"
                >
                  {calendars.map((calendar) => (
                    <MenuItem key={calendar.id} value={calendar.id}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box
                          sx={{
                            width: 12,
                            height: 12,
                            backgroundColor: calendar.backgroundColor,
                            borderRadius: '50%'
                          }}
                        />
                        {calendar.summary}
                      </Box>
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={4}>
              <FormControl fullWidth>
                <InputLabel>View</InputLabel>
                <Select
                  value={viewMode}
                  onChange={(e) => handleViewModeChange(e.target.value)}
                  label="View"
                >
                  <MenuItem value="calendar">Calendar</MenuItem>
                  <MenuItem value="today">Today</MenuItem>
                  <MenuItem value="week">This Week</MenuItem>
                  <MenuItem value="month">This Month</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} md={4}>
              <Typography variant="body2" color="text.secondary">
                {events.length} bills found
              </Typography>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* Calendar Grid View */}
      {viewMode === 'calendar' ? (
        <Card sx={{
          boxShadow: '0 8px 32px rgba(0,0,0,0.1)',
          borderRadius: 3,
          overflow: 'hidden'
        }}>
          <CardHeader
            sx={{
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              color: 'white',
              py: 3
            }}
            title={
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Typography variant="h5" sx={{ fontWeight: 800, color: 'white' }}>
                  📅 {format(currentDate, 'MMMM yyyy')}
                </Typography>
                <Stack direction="row" spacing={1}>
                  <Button
                    size="small"
                    startIcon={<ChevronLeftIcon />}
                    onClick={handlePreviousMonth}
                    sx={{
                      backgroundColor: 'rgba(255,255,255,0.2)',
                      color: 'white',
                      border: '1px solid rgba(255,255,255,0.3)',
                      '&:hover': {
                        backgroundColor: 'rgba(255,255,255,0.3)',
                        transform: 'translateX(-2px)'
                      },
                      transition: 'all 0.2s ease'
                    }}
                  >
                    Previous
                  </Button>
                  <Button
                    size="small"
                    onClick={handleToday}
                    sx={{
                      backgroundColor: 'rgba(255,255,255,0.3)',
                      color: 'white',
                      border: '1px solid rgba(255,255,255,0.4)',
                      fontWeight: 700,
                      '&:hover': {
                        backgroundColor: 'rgba(255,255,255,0.4)',
                        transform: 'scale(1.05)'
                      },
                      transition: 'all 0.2s ease'
                    }}
                  >
                    Today
                  </Button>
                  <Button
                    size="small"
                    endIcon={<ChevronRightIcon />}
                    onClick={handleNextMonth}
                    sx={{
                      backgroundColor: 'rgba(255,255,255,0.2)',
                      color: 'white',
                      border: '1px solid rgba(255,255,255,0.3)',
                      '&:hover': {
                        backgroundColor: 'rgba(255,255,255,0.3)',
                        transform: 'translateX(2px)'
                      },
                      transition: 'all 0.2s ease'
                    }}
                  >
                    Next
                  </Button>
                </Stack>
              </Box>
            }
          />
          <CardContent>
            {/* Calendar Grid - Weekday Headers */}
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 1, mb: 2 }}>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day, index) => (
                <Box 
                  key={day} 
                  sx={{ 
                    textAlign: 'center', 
                    py: 2, 
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    borderRadius: 2,
                    boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
                  }}
                >
                  <Typography 
                    variant="subtitle1" 
                    sx={{ 
                      fontWeight: 800, 
                      color: 'white',
                      textShadow: '1px 1px 2px rgba(0,0,0,0.1)'
                    }}
                  >
                    {day}
                  </Typography>
                </Box>
              ))}
            </Box>
            
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 1 }}>
              {generateCalendarDays().map((day, index) => {
                const isCurrentMonth = day.getMonth() === currentDate.getMonth();
                const isToday = isCurrentMonth && isTodayDate(day);
                const dayBills = getBillsForDate(day);
                
                return (
                  <Paper
                    key={index}
                    elevation={isToday ? 5 : 2}
                    onClick={() => handleDayClick(day)}
                    sx={{
                      minHeight: 150,
                      p: 1.5,
                      background: isToday 
                        ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' 
                        : isCurrentMonth 
                          ? 'linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)'
                          : 'linear-gradient(135deg, #f5f5f5 0%, #e9ecef 100%)',
                      color: isToday ? 'white' : isCurrentMonth ? 'text.primary' : 'text.secondary',
                      cursor: 'pointer',
                      border: '2px solid',
                      borderColor: isToday ? 'rgba(255,255,255,0.3)' : 'transparent',
                      transition: 'all 0.3s ease',
                      position: 'relative',
                      overflow: 'hidden',
                      '&::before': {
                        content: '""',
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        height: '4px',
                        background: isToday ? 'linear-gradient(90deg, #f093fb 0%, #f5576c 50%, #4facfe 100%)' : 'transparent',
                        opacity: isToday ? 0.8 : 0,
                        transition: 'opacity 0.3s ease'
                      },
                      '&:hover': {
                        transform: 'scale(1.05) translateY(-5px)',
                        boxShadow: isToday 
                          ? '0 15px 40px rgba(102,126,234,0.5)' 
                          : '0 10px 30px rgba(0,0,0,0.15)',
                        zIndex: 10,
                        '&::before': {
                          opacity: 1,
                          height: '6px'
                        }
                      }
                    }}
                  >
                    <Typography variant="body2" sx={{ fontWeight: isToday ? 'bold' : 'normal' }}>
                      {day.getDate()}
                    </Typography>
                    
                    {/* Bill indicators with vibrant colors and details */}
                    <Box sx={{ mt: 0.5 }}>
                      {dayBills.slice(0, 3).map((bill, billIndex) => {
                        // Get vibrant color based on status
                        let bgColor, textColor;
                        if (bill.billData?.status === 'paid') {
                          bgColor = '#10B981'; // Green
                          textColor = '#FFFFFF';
                        } else if (bill.billData?.status === 'overdue') {
                          bgColor = '#EF4444'; // Red
                          textColor = '#FFFFFF';
                        } else {
                          bgColor = '#F59E0B'; // Amber/Orange
                          textColor = '#FFFFFF';
                        }

                        const extractedData = bill.billData?.ocrData?.extractedData || {};
                        const description = bill.billData?.description || extractedData?.description || '';
                        const category = bill.billData?.category || '';
                        const status = bill.billData?.status || '';
                        
                        // Truncate long descriptions
                        const truncatedDesc = description.length > 20 
                          ? description.substring(0, 20) + '...' 
                          : description;

                        return (
                          <Box
                            key={billIndex}
                            sx={{
                              background: status === 'paid'
                                ? 'linear-gradient(135deg, #10B981 0%, #059669 100%)'
                                : status === 'overdue'
                                  ? 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)'
                                  : 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
                              color: textColor,
                              borderRadius: 2,
                              px: 1,
                              py: 0.75,
                              mb: 0.5,
                              boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                              border: '1px solid rgba(255,255,255,0.2)',
                              transition: 'all 0.3s ease',
                              position: 'relative',
                              overflow: 'hidden',
                              '&::before': {
                                content: '""',
                                position: 'absolute',
                                top: 0,
                                left: '-100%',
                                width: '100%',
                                height: '100%',
                                background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.2), transparent)',
                                transition: 'left 0.5s ease'
                              },
                              '&:hover::before': {
                                left: '100%'
                              },
                              '&:hover': {
                                transform: 'translateX(3px) scale(1.02)',
                                boxShadow: '0 6px 18px rgba(0,0,0,0.25)'
                              }
                            }}
                          >
                            {/* Vendor Name */}
                            <Box sx={{ 
                              fontSize: '0.7rem', 
                              fontWeight: 700, 
                              overflow: 'hidden', 
                              textOverflow: 'ellipsis', 
                              whiteSpace: 'nowrap',
                              mb: 0.5
                            }}>
                              {bill.summary}
                            </Box>
                            
                            {/* Amount */}
                            {bill.billData?.amount && (
                              <Box sx={{ fontSize: '0.75rem', fontWeight: 800, mb: 0.5 }}>
                                ₹{bill.billData.amount}
                              </Box>
                            )}
                            
                            {/* Description */}
                            {truncatedDesc && (
                              <Box sx={{ 
                                fontSize: '0.6rem', 
                                opacity: 0.95, 
                                overflow: 'hidden', 
                                textOverflow: 'ellipsis', 
                                whiteSpace: 'nowrap',
                                fontStyle: 'italic',
                                mb: 0.5
                              }}>
                                {truncatedDesc}
                              </Box>
                            )}
                            
                            {/* Category and Status Row */}
                            <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center', flexWrap: 'wrap' }}>
                              {category && (
                                <Box sx={{ 
                                  fontSize: '0.55rem', 
                                  fontWeight: 700,
                                  background: 'linear-gradient(135deg, rgba(255,255,255,0.25) 0%, rgba(255,255,255,0.15) 100%)',
                                  color: 'white',
                                  px: 0.75,
                                  py: 0.25,
                                  borderRadius: 1,
                                  border: '1px solid rgba(255,255,255,0.3)',
                                  boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                                  textTransform: 'uppercase',
                                  letterSpacing: '0.5px'
                                }}>
                                  {category}
                                </Box>
                              )}
                              {status && (
                                <Box sx={{ 
                                  fontSize: '0.5rem',
                                  fontWeight: 600,
                                  opacity: 0.95,
                                  textTransform: 'capitalize'
                                }}>
                                  ● {status}
                                </Box>
                              )}
                            </Box>
                          </Box>
                        );
                      })}
                      {dayBills.length > 3 && (
                        <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 'bold' }}>
                          +{dayBills.length - 3} more
                        </Typography>
                      )}
                    </Box>
                  </Paper>
                );
              })}
            </Box>
          </CardContent>
        </Card>
      ) : (
        /* Events List View */
        <Card>
          <CardHeader
            title={`Bill Payments - ${viewMode.charAt(0).toUpperCase() + viewMode.slice(1)}`}
            avatar={<CalendarIcon />}
          />
          <CardContent>
            {events.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 4 }}>
                <EventIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
                <Typography variant="h6" color="text.secondary">
                  No bills found
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Try selecting a different bill category or time period
                </Typography>
              </Box>
            ) : (
              <List>
                {events.map((event, index) => {
                  const status = getEventStatus(event);
                  const billData = event.billData;
                  
                  // Get vibrant color based on bill status
                  let avatarColor = '#6366F1'; // Default purple
                  if (billData) {
                    if (billData.status === 'paid') {
                      avatarColor = '#10B981'; // Green
                    } else if (billData.status === 'overdue') {
                      avatarColor = '#EF4444'; // Red
                    } else if (billData.status === 'pending') {
                      avatarColor = '#F59E0B'; // Amber/Orange
                    }
                  }
                  
                  return (
                    <React.Fragment key={event.id}>
                      <ListItem sx={{ py: 2 }}>
                        <ListItemIcon>
                          <Avatar sx={{ bgcolor: avatarColor }}>
                            <ReceiptIcon />
                          </Avatar>
                        </ListItemIcon>
                        <ListItemText
                          primary={
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                              <Typography variant="h6">
                                {event.summary || 'No Title'}
                              </Typography>
                              <Chip
                                label={status.label}
                                color={status.color}
                                size="small"
                              />
                              {billData && (
                                <Chip
                                  label={`₹${billData.amount || 0}`}
                                  color="secondary"
                                  size="small"
                                  sx={{ fontWeight: 'bold' }}
                                />
                              )}
                            </Box>
                          }
                          secondary={
                            <Box>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                                <ScheduleIcon fontSize="small" color="action" />
                                <Typography variant="body2">
                                  {formatEventTime(event)}
                                </Typography>
                              </Box>
                              {event.location && (
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                                  <LocationIcon fontSize="small" color="action" />
                                  <Typography variant="body2">Invoice: {event.location}</Typography>
                                </Box>
                              )}
                              {billData && billData.category && (
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                                  <Chip
                                    label={billData.category}
                                    size="small"
                                    sx={{
                                      backgroundColor: '#E0E7FF',
                                      color: '#6366F1',
                                      fontWeight: 600
                                    }}
                                  />
                                </Box>
                              )}
                              {event.description && (
                                <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                                  <DescriptionIcon fontSize="small" color="action" sx={{ mt: 0.2 }} />
                                  <Typography variant="body2" color="text.secondary">
                                    {event.description}
                                  </Typography>
                                </Box>
                              )}
                            </Box>
                          }
                        />
                      </ListItem>
                      {index < events.length - 1 && <Divider />}
                    </React.Fragment>
                  );
                })}
              </List>
            )}
          </CardContent>
        </Card>
      )}

      {/* Create Event Dialog */}
      <Dialog
        open={createEventDialog}
        onClose={() => setCreateEventDialog(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Create New Bill Payment</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 2 }}>
            <TextField
              fullWidth
              label="Bill Title"
              value={newEvent.summary}
              onChange={(e) => setNewEvent({ ...newEvent, summary: e.target.value })}
              sx={{ mb: 2 }}
            />
            <TextField
              fullWidth
              label="Description"
              multiline
              rows={3}
              value={newEvent.description}
              onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
              sx={{ mb: 2 }}
            />
            <TextField
              fullWidth
              label="Invoice Number"
              value={newEvent.location}
              onChange={(e) => setNewEvent({ ...newEvent, location: e.target.value })}
              sx={{ mb: 2 }}
            />
            <Grid container spacing={2}>
              <Grid item xs={6}>
                <TextField
                  fullWidth
                  label="Due Date"
                  type="datetime-local"
                  value={newEvent.start.dateTime}
                  onChange={(e) => setNewEvent({ 
                    ...newEvent, 
                    start: { ...newEvent.start, dateTime: e.target.value }
                  })}
                />
              </Grid>
              <Grid item xs={6}>
                <TextField
                  fullWidth
                  label="Payment Date"
                  type="datetime-local"
                  value={newEvent.end.dateTime}
                  onChange={(e) => setNewEvent({ 
                    ...newEvent, 
                    end: { ...newEvent.end, dateTime: e.target.value }
                  })}
                />
              </Grid>
            </Grid>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateEventDialog(false)}>
            Cancel
          </Button>
          <Button onClick={handleCreateEvent} variant="contained">
            Create Bill Payment
          </Button>
        </DialogActions>
      </Dialog>

      {/* Email Reminder Dialog */}
      <Dialog
        open={emailDialog}
        onClose={() => setEmailDialog(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Send Bill Reminder Email</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 2 }}>
            <Typography variant="body1" gutterBottom>
              Send a reminder email with your bill payment summary and total expenditure to:
            </Typography>
            <Typography variant="h6" color="primary" sx={{ mb: 2 }}>
              {user?.email || 'No email available'}
            </Typography>
                     <Typography variant="body2" color="text.secondary">
                       The email will include:
                     </Typography>
                     <List dense>
                       <ListItem>
                         <ListItemText primary="• Total expense amount (₹)" />
                       </ListItem>
                       <ListItem>
                         <ListItemText primary="• Monthly expense breakdown" />
                       </ListItem>
                       <ListItem>
                         <ListItemText primary="• Bill status summary (pending/overdue/paid)" />
                       </ListItem>
                       <ListItem>
                         <ListItemText primary="• Total number of bills" />
                       </ListItem>
                     </List>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEmailDialog(false)}>
            Cancel
          </Button>
          <Button 
            onClick={handleSendEmailReminder} 
            variant="contained"
            disabled={sendingEmail}
            startIcon={sendingEmail ? <CircularProgress size={20} /> : <EmailIcon />}
          >
            {sendingEmail ? 'Sending...' : 'Send Email'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Bill Details Dialog */}
      <Dialog
        open={billDetailsDialog}
        onClose={() => setBillDetailsDialog(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <CalendarIcon color="primary" />
            <Box>
              <Typography variant="h6">
                Bills for {selectedDay ? format(selectedDay, 'MMMM dd, yyyy') : ''}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {selectedDayBills.length} bill{selectedDayBills.length !== 1 ? 's' : ''}
              </Typography>
            </Box>
          </Box>
        </DialogTitle>
        <DialogContent>
          {selectedDayBills.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>
              <ReceiptIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
              <Typography variant="h6" color="text.secondary">
                No bills on this date
              </Typography>
            </Box>
          ) : (
            <List>
              {selectedDayBills.map((event, index) => {
                const billData = event.billData;
                
                let avatarColor = '#6366F1';
                let statusLabel = '';
                if (billData) {
                  if (billData.status === 'paid') {
                    avatarColor = '#10B981';
                    statusLabel = 'Paid';
                  } else if (billData.status === 'overdue') {
                    avatarColor = '#EF4444';
                    statusLabel = 'Overdue';
                  } else if (billData.status === 'pending') {
                    avatarColor = '#F59E0B';
                    statusLabel = 'Pending';
                  }
                }

                return (
                  <React.Fragment key={event.id || index}>
                    <ListItem sx={{ py: 2, flexDirection: 'column', alignItems: 'stretch' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                        <Avatar sx={{ bgcolor: avatarColor, width: 48, height: 48 }}>
                          <ReceiptIcon />
                        </Avatar>
                        <Box sx={{ flex: 1 }}>
                          <Typography variant="h6" sx={{ fontWeight: 'bold' }}>
                            {billData?.vendor || event.summary || 'Unknown Vendor'}
                          </Typography>
                          <Box sx={{ display: 'flex', gap: 1, mt: 0.5, flexWrap: 'wrap' }}>
                            <Chip
                              label={statusLabel}
                              size="small"
                              sx={{
                                backgroundColor: avatarColor,
                                color: '#FFFFFF',
                                fontWeight: 'bold'
                              }}
                            />
                            {billData?.category && (
                              <Chip
                                label={billData.category}
                                size="small"
                                sx={{
                                  backgroundColor: '#E0E7FF',
                                  color: '#6366F1',
                                  fontWeight: 600
                                }}
                              />
                            )}
                          </Box>
                        </Box>
                        <Typography variant="h5" sx={{ fontWeight: 'bold', color: 'primary.main' }}>
                          ₹{billData?.amount || 0}
                        </Typography>
                      </Box>

                      <Grid container spacing={2} sx={{ mt: 1 }}>
                        {billData?.description && (
                          <Grid item xs={12}>
                            <Typography variant="body2" color="text.secondary">
                              <strong>Description:</strong> {billData.description}
                            </Typography>
                          </Grid>
                        )}
                        {billData?.invoiceNumber && (
                          <Grid item xs={12} sm={6}>
                            <Typography variant="body2" color="text.secondary">
                              <strong>Invoice #:</strong> {billData.invoiceNumber}
                            </Typography>
                          </Grid>
                        )}
                        {billData?.date && (
                          <Grid item xs={12} sm={6}>
                            <Typography variant="body2" color="text.secondary">
                              <strong>Bill Date:</strong> {format(safeDateConversion(billData.date), 'MMM dd, yyyy')}
                            </Typography>
                          </Grid>
                        )}
                        {billData?.dueDate && (
                          <Grid item xs={12} sm={6}>
                            <Typography variant="body2" color="text.secondary">
                              <strong>Due Date:</strong> {format(safeDateConversion(billData.dueDate), 'MMM dd, yyyy')}
                            </Typography>
                          </Grid>
                        )}
                        {billData?.ocrData?.extractedData && (
                          <>
                            <Grid item xs={12}>
                              <Divider sx={{ my: 1 }} />
                              <Typography variant="caption" color="primary" sx={{ fontWeight: 'bold' }}>
                                EXTRACTED CONTENT (OCR):
                              </Typography>
                            </Grid>
                            {billData.ocrData.extractedData.vendor && (
                              <Grid item xs={12} sm={6}>
                                <Typography variant="body2" color="text.secondary">
                                  <strong>Vendor:</strong> {billData.ocrData.extractedData.vendor}
                                </Typography>
                              </Grid>
                            )}
                            {billData.ocrData.extractedData.amount && (
                              <Grid item xs={12} sm={6}>
                                <Typography variant="body2" color="text.secondary">
                                  <strong>Amount:</strong> ₹{billData.ocrData.extractedData.amount}
                                </Typography>
                              </Grid>
                            )}
                            {billData.ocrData.extractedData.date && (
                              <Grid item xs={12} sm={6}>
                                <Typography variant="body2" color="text.secondary">
                                  <strong>Date:</strong> {billData.ocrData.extractedData.date}
                                </Typography>
                              </Grid>
                            )}
                            {billData.ocrData.extractedData.invoiceNumber && (
                              <Grid item xs={12} sm={6}>
                                <Typography variant="body2" color="text.secondary">
                                  <strong>Invoice #:</strong> {billData.ocrData.extractedData.invoiceNumber}
                                </Typography>
                              </Grid>
                            )}
                            {billData.ocrData.extractedData.description && (
                              <Grid item xs={12}>
                                <Typography variant="body2" color="text.secondary">
                                  <strong>Description:</strong> {billData.ocrData.extractedData.description}
                                </Typography>
                              </Grid>
                            )}
                            {billData.ocrData?.confidence && (
                              <Grid item xs={12}>
                                <Typography variant="body2" color="success.main">
                                  <strong>OCR Confidence:</strong> {billData.ocrData.confidence}%
                                </Typography>
                              </Grid>
                            )}
                          </>
                        )}
                      </Grid>
                    </ListItem>
                    {index < selectedDayBills.length - 1 && <Divider />}
                  </React.Fragment>
                );
              })}
            </List>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBillDetailsDialog(false)} variant="contained">
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Calendar;
