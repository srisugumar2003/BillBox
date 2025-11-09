import React, { useState, useEffect } from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  Typography,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Button,
  Box,
  Chip,
  CircularProgress,
  Alert,
  Avatar,
  Stack,
  Divider
} from '@mui/material';
import {
  CalendarToday as CalendarIcon,
  Event as EventIcon,
  Schedule as ScheduleIcon,
  LocationOn as LocationIcon,
  Google as GoogleIcon,
  Refresh as RefreshIcon
} from '@mui/icons-material';
import { format, parseISO, isToday, isTomorrow } from 'date-fns';
import googleCalendarService from '../services/googleCalendarService';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';

const CalendarWidget = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    initializeCalendar();
  }, [user]);

  const initializeCalendar = async () => {
    try {
      setLoading(true);
      
      // Always initialize for bill payments - no authentication needed
      const isAuth = await googleCalendarService.initialize();
      setIsAuthenticated(isAuth);
      
      if (isAuth) {
        await loadUpcomingEvents();
      }
    } catch (error) {
      console.error('Error initializing calendar widget:', error);
      setError('Failed to load bill payment schedule');
    } finally {
      setLoading(false);
    }
  };

  const loadUpcomingEvents = async () => {
    try {
      const todayEvents = await googleCalendarService.getTodayEvents();
      const weekEvents = await googleCalendarService.getWeekEvents();
      
      // Combine and deduplicate events
      const allEvents = [...todayEvents, ...weekEvents];
      const uniqueEvents = allEvents.filter((event, index, self) => 
        index === self.findIndex(e => e.id === event.id)
      );
      
      // Sort by start time and limit to 5 events
      const sortedEvents = uniqueEvents
        .sort((a, b) => {
          const aTime = a.start.dateTime ? parseISO(a.start.dateTime) : parseISO(a.start.date);
          const bTime = b.start.dateTime ? parseISO(b.start.dateTime) : parseISO(b.start.date);
          return aTime - bTime;
        })
        .slice(0, 5);
      
      setEvents(sortedEvents);
    } catch (error) {
      console.error('Error loading events:', error);
      setError('Failed to load events');
    }
  };

  const handleRequestPermissions = async () => {
    try {
      const success = await googleCalendarService.requestCalendarPermissions();
      if (success) {
        setIsAuthenticated(true);
        await loadUpcomingEvents();
      }
    } catch (error) {
      console.error('Error requesting permissions:', error);
    }
  };

  const handleRefresh = async () => {
    try {
      setLoading(true);
      await loadUpcomingEvents();
    } catch (error) {
      console.error('Error refreshing events:', error);
      setError('Failed to refresh events');
    } finally {
      setLoading(false);
    }
  };

  const handleConnectCalendar = () => {
    navigate('/calendar');
  };

  const formatEventTime = (event) => {
    if (event.start.dateTime) {
      const startTime = parseISO(event.start.dateTime);
      return format(startTime, 'h:mm a');
    } else if (event.start.date) {
      return 'All day';
    }
    return 'No time';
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
    
    if (isToday(eventDate)) {
      return { label: 'Today', color: 'primary' };
    } else if (isTomorrow(eventDate)) {
      return { label: 'Tomorrow', color: 'secondary' };
    } else {
      return { label: format(eventDate, 'MMM d'), color: 'default' };
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent sx={{ textAlign: 'center', py: 4 }}>
          <CircularProgress />
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            Loading calendar...
          </Typography>
        </CardContent>
      </Card>
    );
  }

  if (!isAuthenticated) {
    return (
      <Card>
        <CardHeader
          title="Upcoming Bill Payments"
          avatar={<CalendarIcon />}
        />
        <CardContent>
          <Box sx={{ textAlign: 'center', py: 2 }}>
            <CalendarIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 2 }} />
            <Typography variant="body2" color="text.secondary" gutterBottom>
              Loading bill payment schedule...
            </Typography>
            {user ? (
            <Button
              variant="outlined"
              startIcon={<GoogleIcon />}
              onClick={handleRequestPermissions}
              size="small"
            >
              Load Bill Payments
            </Button>
            ) : (
              <Button
                variant="outlined"
                startIcon={<GoogleIcon />}
                onClick={() => navigate('/login')}
                size="small"
              >
                Sign in with Google
              </Button>
            )}
          </Box>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent>
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={handleRefresh}
            size="small"
          >
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader
        title="Upcoming Bill Payments"
        avatar={<CalendarIcon />}
        action={
          <Button
            size="small"
            startIcon={<RefreshIcon />}
            onClick={handleRefresh}
          >
            Refresh
          </Button>
        }
      />
      <CardContent>
        {events.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 2 }}>
            <EventIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 2 }} />
            <Typography variant="body2" color="text.secondary" gutterBottom>
              No upcoming bill payments
            </Typography>
            <Button
              variant="outlined"
              onClick={() => navigate('/calendar')}
              size="small"
            >
              View Calendar
            </Button>
          </Box>
        ) : (
          <List sx={{ p: 0 }}>
            {events.map((event, index) => {
              const status = getEventStatus(event);
              return (
                <React.Fragment key={event.id}>
                  <ListItem sx={{ px: 0, py: 1 }}>
                    <ListItemIcon sx={{ minWidth: 40 }}>
                      <Avatar sx={{ bgcolor: 'primary.main', width: 32, height: 32 }}>
                        <EventIcon fontSize="small" />
                      </Avatar>
                    </ListItemIcon>
                    <ListItemText
                      primary={
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                          <Typography variant="subtitle2" noWrap>
                            {event.summary || 'No Title'}
                          </Typography>
                          <Chip
                            label={status.label}
                            color={status.color}
                            size="small"
                          />
                        </Box>
                      }
                      secondary={
                        <Stack spacing={0.5}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <ScheduleIcon fontSize="small" color="action" />
                            <Typography variant="caption">
                              {formatEventTime(event)}
                            </Typography>
                          </Box>
                          {event.location && (
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <LocationIcon fontSize="small" color="action" />
                              <Typography variant="caption" noWrap>
                                {event.location}
                              </Typography>
                            </Box>
                          )}
                        </Stack>
                      }
                    />
                  </ListItem>
                  {index < events.length - 1 && <Divider />}
                </React.Fragment>
              );
            })}
          </List>
        )}
        
        {events.length > 0 && (
          <Box sx={{ mt: 2, textAlign: 'center' }}>
            <Button
              variant="outlined"
              onClick={() => navigate('/calendar')}
              size="small"
            >
              View All Events
            </Button>
          </Box>
        )}
      </CardContent>
    </Card>
  );
};

export default CalendarWidget;
