# Frontend-Backend Connection Files

## 🔗 Main Connection Files

### 1. **`client/src/utils/apiCall.js`** - API Communication Utility
**This is the PRIMARY file that connects frontend to backend.**

```javascript
// This file handles all HTTP requests from frontend to backend
// Location: client/src/utils/apiCall.js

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
    
    // Make the API call to backend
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
```

**What it does:**
- Wraps all HTTP requests to the backend
- Automatically adds authentication token to headers
- Handles token refresh on 403 errors
- Used by service files to communicate with backend API

---

### 2. **`client/vite.config.js`** - Proxy Configuration
**This file routes API requests from frontend to backend server.**

```javascript
// Location: client/vite.config.js

export default defineConfig({
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',  // ← Backend server URL
        changeOrigin: true
      }
    }
  }
})
```

**What it does:**
- Configures Vite dev server to proxy `/api` requests
- Routes `http://localhost:3000/api/*` → `http://localhost:5000/api/*`
- Allows frontend to make API calls without CORS issues

---

## 📡 How Frontend Calls Backend

### Flow Diagram:
```
Frontend Component
    ↓
Service File (e.g., firebaseService.js)
    ↓
apiCall.js (imports apiCall utility)
    ↓
fetch('/api/endpoint') 
    ↓
Vite Proxy (vite.config.js)
    ↓
Backend Server (localhost:5000)
    ↓
Express Routes (server/routes/)
```

### Example Usage:
```javascript
// In any service file (e.g., firebaseService.js)
import apiCall from '../utils/apiCall';

// Make API call to backend
const response = await apiCall('/api/bills', {
  method: 'GET'
});

// Or for POST requests
const response = await apiCall('/api/ocr/process', {
  method: 'POST',
  body: JSON.stringify({ fileData, mimeType })
});
```

---

## 🔄 Backend Entry Point

### 3. **`server/index.js`** - Backend Server
**This is where the backend receives requests.**

```javascript
// Location: server/index.js

const express = require('express');
const app = express();
const PORT = process.env.PORT || 5000;

// Routes - These handle API requests from frontend
app.use('/api/auth', require('./routes/auth'));
app.use('/api/bills', require('./routes/bills'));
app.use('/api/ocr', require('./routes/ocr'));

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
```

**Available Backend Routes:**
- `/api/auth` - Authentication endpoints
- `/api/bills` - Bill management endpoints
- `/api/ocr` - OCR processing endpoints
- `/api/health` - Health check endpoint

---

## 📝 Summary

| File | Purpose | Location |
|------|---------|----------|
| **`apiCall.js`** | Makes HTTP requests with auth | `client/src/utils/apiCall.js` |
| **`vite.config.js`** | Proxies API calls to backend | `client/vite.config.js` |
| **`server/index.js`** | Receives and routes API requests | `server/index.js` |

**Key Points:**
1. Frontend uses `apiCall()` utility to make requests
2. Vite proxy routes `/api/*` to `http://localhost:5000/api/*`
3. Backend Express server handles routes and returns responses
4. All requests include authentication token in headers


