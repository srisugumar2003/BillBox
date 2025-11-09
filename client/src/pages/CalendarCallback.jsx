import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Box, CircularProgress, Typography, Alert } from '@mui/material';
import googleCalendarService from '../services/googleCalendarService';
import toast from 'react-hot-toast';

const CalendarCallback = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState('processing');

  useEffect(() => {
    const handleCallback = async () => {
      try {
        const code = searchParams.get('code');
        const error = searchParams.get('error');

        if (error) {
          console.error('OAuth error:', error);
          setStatus('error');
          toast.error('Failed to authenticate with Google Calendar');
          setTimeout(() => navigate('/calendar'), 2000);
          return;
        }

        if (!code) {
          console.error('No authorization code received');
          setStatus('error');
          toast.error('No authorization code received');
          setTimeout(() => navigate('/calendar'), 2000);
          return;
        }

        await googleCalendarService.handleCallback(code);
        setStatus('success');
        toast.success('Successfully connected to Google Calendar');
        setTimeout(() => navigate('/calendar'), 1500);
      } catch (error) {
        console.error('Error handling OAuth callback:', error);
        setStatus('error');
        toast.error('Failed to connect to Google Calendar');
        setTimeout(() => navigate('/calendar'), 2000);
      }
    };

    handleCallback();
  }, [searchParams, navigate]);

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        p: 3
      }}
    >
      {status === 'processing' && (
        <>
          <CircularProgress size={60} sx={{ mb: 3 }} />
          <Typography variant="h5" gutterBottom>
            Connecting to Google Calendar...
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Please wait while we authenticate your account
          </Typography>
        </>
      )}

      {status === 'success' && (
        <>
          <Typography variant="h5" gutterBottom color="success.main">
            ✓ Successfully Connected!
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Redirecting to Calendar...
          </Typography>
        </>
      )}

      {status === 'error' && (
        <>
          <Alert severity="error" sx={{ mb: 3, maxWidth: 400 }}>
            Failed to connect to Google Calendar. Please try again.
          </Alert>
          <Typography variant="body1" color="text.secondary">
            Redirecting to Calendar...
          </Typography>
        </>
      )}
    </Box>
  );
};

export default CalendarCallback;
