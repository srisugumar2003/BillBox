import React, { useState, useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Box,
  Drawer,
  AppBar,
  Toolbar,
  Typography,
  IconButton,
  Badge,
  Avatar,
  Menu,
  MenuItem,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Divider,
  Chip,
  useTheme,
  useMediaQuery,
  alpha,
  Stack,
  Button,
  Tooltip
} from '@mui/material';
import {
  Menu as MenuIcon,
  Dashboard as DashboardIcon,
  Receipt as ReceiptIcon,
  Assessment as AssessmentIcon,
  Person as PersonIcon,
  CalendarToday as CalendarIcon,
  Notifications as NotificationsIcon,
  Settings as SettingsIcon,
  Logout as LogoutIcon,
  Upload as UploadIcon,
  Add as AddIcon,
  Search as SearchIcon,
  FilterList as FilterIcon,
  CloudOff as OfflineIcon,
  CloudDone as OnlineIcon
} from '@mui/icons-material';
import { useAuth } from '../contexts/AuthContext';
import { useTheme as useCustomTheme } from '../contexts/ThemeContext';
import notificationService from '../services/notificationService';
import offlineService from '../services/offlineService';
import firebaseService from '../services/firebaseService';
import { toast } from 'react-hot-toast';

const drawerWidth = 280;

const Layout = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('lg'));
  const { user, signOut } = useAuth();
  const { isDark, toggleTheme } = useCustomTheme();
  const location = useLocation();
  const navigate = useNavigate();
  
  const [mobileOpen, setMobileOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState(null);
  const [notificationAnchor, setNotificationAnchor] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [notificationCount, setNotificationCount] = useState(0);
  const [offlineStatus, setOfflineStatus] = useState(offlineService.getOfflineStatus());
  const [uploading, setUploading] = useState(false);

  // Navigation items
  const navigationItems = [
    {
      name: 'Dashboard',
      icon: DashboardIcon,
      path: '/dashboard',
      color: 'primary'
    },
    {
      name: 'Bills',
      icon: ReceiptIcon,
      path: '/bills',
      color: 'secondary'
    },
    {
      name: 'Reports',
      icon: AssessmentIcon,
      path: '/reports',
      color: 'success'
    },
    {
      name: 'Calendar',
      icon: CalendarIcon,
      path: '/calendar',
      color: 'warning'
    },
    {
      name: 'Profile',
      icon: PersonIcon,
      path: '/profile',
      color: 'info'
    }
  ];

  // Get active page
  const getActivePage = () => {
    const path = location.pathname;
    return navigationItems.find(item => item.path === path)?.name || 'Dashboard';
  };

  // Handle drawer toggle
  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  // Handle user menu
  const handleUserMenuOpen = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleUserMenuClose = () => {
    setAnchorEl(null);
  };

  // Handle notification menu
  const handleNotificationMenuOpen = (event) => {
    setNotificationAnchor(event.currentTarget);
  };

  const handleNotificationMenuClose = () => {
    setNotificationAnchor(null);
  };

  // Handle sign out
  const handleSignOut = async () => {
    try {
      await signOut();
      handleUserMenuClose();
    } catch (error) {
      console.error('Sign out error:', error);
    }
  };

  // Handle navigation
  const handleNavigation = (path) => {
    navigate(path);
    if (isMobile) {
      setMobileOpen(false);
    }
  };

  // Handle file upload
  const handleUploadClick = () => {
    document.getElementById('file-input').click();
  };

  // Handle file selection and upload
  const handleFileChange = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    // Validate file type
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];
    if (!validTypes.includes(file.type)) {
      toast.error('Please select a valid image (JPG, PNG, WebP) or PDF file');
      return;
    }

    // Check file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File size must be less than 10MB');
      return;
    }

    try {
      setUploading(true);
      toast.loading('Processing with Gemini 2.5 Flash...', { id: 'upload' });

      // Process with Gemini API and store in Firebase
      const result = await firebaseService.uploadAndProcessBill(user.uid, file);

      if (result.success) {
        toast.success('Bill processed and saved successfully!', { id: 'upload' });
        
        // Navigate to bills page to see the new bill
        navigate('/bills');
        if (isMobile) {
          setMobileOpen(false);
        }
      } else {
        toast.error(result.error || 'Failed to process bill', { id: 'upload' });
      }
    } catch (error) {
      console.error('Upload error:', error);
      toast.error(error.message || 'Failed to upload bill', { id: 'upload' });
    } finally {
      setUploading(false);
      // Reset file input
      event.target.value = '';
    }
  };

  // Handle Add Bill button
  const handleAddBill = () => {
    navigate('/bills');
    if (isMobile) {
      setMobileOpen(false);
    }
  };

  // Setup notification subscription
  useEffect(() => {
    if (!user) return;

    const unsubscribeNotifications = notificationService.subscribeToNotifications(
      user.uid,
      (notifications) => {
        setNotifications(notifications);
      },
      { limit: 10 }
    );

    const unsubscribeCount = notificationService.subscribeToNotificationCount(
      user.uid,
      (count) => {
        setNotificationCount(count);
      }
    );

    return () => {
      unsubscribeNotifications();
      unsubscribeCount();
    };
  }, [user]);

  // Setup offline status monitoring
  useEffect(() => {
    const interval = setInterval(() => {
      setOfflineStatus(offlineService.getOfflineStatus());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  // Real-time event listeners disabled - using Firebase instead
  useEffect(() => {
    if (!user) return;
    console.log('Real-time event listeners disabled - using Firebase for real-time updates');
  }, [user]);

  // Drawer content
  const drawerContent = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Logo */}
      <Box sx={{ p: 3, borderBottom: 1, borderColor: 'divider' }}>
        <Stack direction="row" alignItems="center" spacing={2}>
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: 2,
              background: 'linear-gradient(135deg, #16a34a 0%, #059669 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'white',
              fontWeight: 'bold',
              fontSize: '1.2rem'
            }}
          >
            B
          </Box>
          <Box>
            <Typography variant="h6" fontWeight="bold" color="text.primary">
              BillBox
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Smart Bill Management
            </Typography>
          </Box>
        </Stack>
      </Box>

      {/* Navigation */}
      <List sx={{ flex: 1, px: 2, py: 1 }}>
        {navigationItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          
          return (
            <ListItem key={item.name} disablePadding sx={{ mb: 0.5 }}>
              <ListItemButton
                selected={isActive}
                onClick={() => handleNavigation(item.path)}
                sx={{
                  borderRadius: 2,
                  '&.Mui-selected': {
                    backgroundColor: alpha(theme.palette[item.color].main, 0.1),
                    color: theme.palette[item.color].main,
                    '&:hover': {
                      backgroundColor: alpha(theme.palette[item.color].main, 0.15),
                    },
                  },
                }}
              >
                <ListItemIcon
                  sx={{
                    color: isActive ? theme.palette[item.color].main : 'text.secondary',
                    minWidth: 40,
                  }}
                >
                  <Icon />
                </ListItemIcon>
                <ListItemText
                  primary={item.name}
                  primaryTypographyProps={{
                    fontWeight: isActive ? 600 : 400,
                  }}
                />
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>

      {/* Quick Actions */}
      <Box sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
        <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>
          Quick Actions
        </Typography>
        <Stack spacing={1}>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            fullWidth
            onClick={handleAddBill}
            sx={{ borderRadius: 2 }}
          >
            Add Bill
          </Button>
          <Button
            variant="outlined"
            startIcon={<UploadIcon />}
            fullWidth
            onClick={handleUploadClick}
            disabled={uploading}
            sx={{ borderRadius: 2 }}
          >
            {uploading ? 'Processing...' : 'Upload Receipt'}
          </Button>
        </Stack>
      </Box>

      {/* User Info */}
      <Box sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
        <Stack direction="row" alignItems="center" spacing={2}>
          <Avatar
            src={user?.photoURL}
            sx={{
              width: 40,
              height: 40,
              background: 'linear-gradient(135deg, #16a34a 0%, #059669 100%)',
            }}
          >
            {user?.displayName?.[0] || 'U'}
          </Avatar>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="subtitle2" noWrap>
              {user?.displayName || 'User'}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap>
              {user?.email}
            </Typography>
          </Box>
        </Stack>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex' }}>
      {/* App Bar */}
      <AppBar
        position="fixed"
        sx={{
          width: { lg: `calc(100% - ${drawerWidth}px)` },
          ml: { lg: `${drawerWidth}px` },
          backgroundColor: 'background.paper',
          color: 'text.primary',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
        }}
      >
        <Toolbar>
          <IconButton
            color="inherit"
            aria-label="open drawer"
            edge="start"
            onClick={handleDrawerToggle}
            sx={{ mr: 2, display: { lg: 'none' } }}
          >
            <MenuIcon />
          </IconButton>

          <Typography variant="h6" noWrap component="div" sx={{ flexGrow: 1 }}>
            {getActivePage()}
          </Typography>

          {/* Offline Status */}
          <Tooltip title={offlineStatus.isOnline ? 'Online' : 'Offline'}>
            <IconButton color="inherit" sx={{ mr: 1 }}>
              {offlineStatus.isOnline ? (
                <OnlineIcon color="success" />
              ) : (
                <OfflineIcon color="warning" />
              )}
            </IconButton>
          </Tooltip>

          {/* Pending Actions Badge */}
          {offlineStatus.pendingActions > 0 && (
            <Chip
              label={`${offlineStatus.pendingActions} pending`}
              size="small"
              color="warning"
              sx={{ mr: 1 }}
            />
          )}

          {/* Search */}
          <IconButton color="inherit" sx={{ mr: 1 }}>
            <SearchIcon />
          </IconButton>

          {/* Filter */}
          <IconButton color="inherit" sx={{ mr: 1 }}>
            <FilterIcon />
          </IconButton>

          {/* Notifications */}
          <IconButton
            color="inherit"
            onClick={handleNotificationMenuOpen}
            sx={{ mr: 1 }}
          >
            <Badge badgeContent={notificationCount} color="error">
              <NotificationsIcon />
            </Badge>
          </IconButton>

          {/* User Menu */}
          <IconButton
            color="inherit"
            onClick={handleUserMenuOpen}
            sx={{ ml: 1 }}
          >
            <Avatar
              src={user?.photoURL}
              sx={{ width: 32, height: 32 }}
            >
              {user?.displayName?.[0] || 'U'}
            </Avatar>
          </IconButton>
        </Toolbar>
      </AppBar>

      {/* Drawer */}
      <Box
        component="nav"
        sx={{ width: { lg: drawerWidth }, flexShrink: { lg: 0 } }}
      >
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={handleDrawerToggle}
          ModalProps={{
            keepMounted: true,
          }}
          sx={{
            display: { xs: 'block', lg: 'none' },
            '& .MuiDrawer-paper': {
              boxSizing: 'border-box',
              width: drawerWidth,
            },
          }}
        >
          {drawerContent}
        </Drawer>
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', lg: 'block' },
            '& .MuiDrawer-paper': {
              boxSizing: 'border-box',
              width: drawerWidth,
            },
          }}
          open
        >
          {drawerContent}
        </Drawer>
      </Box>

      {/* Main Content */}
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          width: { lg: `calc(100% - ${drawerWidth}px)` },
          minHeight: '100vh',
          backgroundColor: 'background.default',
        }}
      >
        <Toolbar />
        <Box sx={{ p: 3 }}>
          <Outlet />
        </Box>
      </Box>

      {/* User Menu */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleUserMenuClose}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
      >
        <MenuItem onClick={handleUserMenuClose}>
          <ListItemIcon>
            <PersonIcon fontSize="small" />
          </ListItemIcon>
          Profile
        </MenuItem>
        <MenuItem onClick={handleUserMenuClose}>
          <ListItemIcon>
            <SettingsIcon fontSize="small" />
          </ListItemIcon>
          Settings
        </MenuItem>
        <Divider />
        <MenuItem onClick={handleSignOut}>
          <ListItemIcon>
            <LogoutIcon fontSize="small" />
          </ListItemIcon>
          Sign Out
        </MenuItem>
      </Menu>

      {/* Notification Menu */}
      <Menu
        anchorEl={notificationAnchor}
        open={Boolean(notificationAnchor)}
        onClose={handleNotificationMenuClose}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        PaperProps={{
          sx: { width: 320, maxHeight: 400 }
        }}
      >
        <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
          <Typography variant="h6">Notifications</Typography>
        </Box>
        <Box sx={{ maxHeight: 300, overflow: 'auto' }}>
          {notifications.length === 0 ? (
            <Box sx={{ p: 2, textAlign: 'center' }}>
              <Typography color="text.secondary">
                No notifications
              </Typography>
            </Box>
          ) : (
            notifications.map((notification) => (
              <MenuItem key={notification.id} sx={{ py: 1.5 }}>
                <Box>
                  <Typography variant="subtitle2">
                    {notification.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {notification.message}
                  </Typography>
                </Box>
              </MenuItem>
            ))
          )}
        </Box>
      </Menu>

      {/* Hidden File Input */}
      <input
        id="file-input"
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp,application/pdf"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />
    </Box>
  );
};

export default Layout;