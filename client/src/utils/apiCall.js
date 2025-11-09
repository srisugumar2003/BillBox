import { ensureValidToken } from '../firebase/auth';

// API call wrapper with automatic token refresh
export const apiCall = async (url, options = {}) => {
  try {
    // Ensure we have a valid token
    const token = await ensureValidToken();
    
    // Add authorization header
    const headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      ...options.headers
    };
    
    // Make the API call
    const response = await fetch(url, {
      ...options,
      headers
    });
    
    // If token is expired, refresh and retry once
    if (response.status === 403) {
      const errorText = await response.text();
      if (errorText.includes('token')) {
        console.log('Token expired, refreshing and retrying...');
        const freshToken = await ensureValidToken();
        
        const retryResponse = await fetch(url, {
          ...options,
          headers: {
            ...headers,
            'Authorization': `Bearer ${freshToken}`
          }
        });
        
        return retryResponse;
      }
    }
    
    return response;
  } catch (error) {
    console.error('API call error:', error);
    throw error;
  }
};

export default apiCall;
