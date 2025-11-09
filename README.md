# BillBox - Smart Bill Management System

BillBox is a comprehensive web application for managing bills and invoices with AI-powered OCR (Optical Character Recognition) technology. Upload your bills, extract data automatically, and get detailed analytics and reports.

## Features

### 🔐 Authentication
- Firebase Authentication with email/password
- Google Sign-in integration
- Secure user profiles and data

### 📄 Bill Management
- Upload bills in JPEG, PNG, or PDF format
- Automatic OCR data extraction (company name, amount, date, category)
- Smart categorization of bills
- Bill status tracking (paid, pending, overdue)
- Search and filter functionality

### 📊 Analytics & Dashboard
- Real-time statistics and metrics
- Monthly expense trends
- Category-wise expense breakdown
- Interactive charts and visualizations

### 📈 Reports & Export
- Generate detailed reports by date range
- Export data to CSV and PDF formats
- Advanced filtering options
- Comprehensive analytics

### 🎨 Modern UI/UX
- Dark theme with purple accents
- 3D card effects and animations
- Responsive design for all devices
- Smooth transitions and micro-interactions

## Tech Stack

### Frontend
- **React 18** with Vite
- **Tailwind CSS** for styling
- **Framer Motion** for animations
- **Recharts** for data visualization
- **React Router** for navigation
- **React Hot Toast** for notifications
- **Tesseract.js** for client-side OCR

### Backend
- **Express.js** server
- **Firebase Admin SDK**
- **Multer** for file uploads
- **Sharp** for image processing
- **Tesseract.js** for server-side OCR

### Database & Storage
- **Firebase Firestore** for data storage
- **Firebase Storage** for file storage
- **Firebase Authentication** for user management

## Prerequisites

Before running this application, make sure you have:

- Node.js (v16 or higher)
- npm or yarn
- Firebase project with Firestore and Storage enabled
- Firebase service account key

## Installation

### 1. Clone the Repository

```bash
git clone <repository-url>
cd billbox-fullstack
```

### 2. Install Dependencies

```bash
# Install root dependencies
npm install

# Install client dependencies
cd client
npm install

# Install server dependencies
cd ../server
npm install
```

### 3. Firebase Setup

1. Create a new Firebase project at [Firebase Console](https://console.firebase.google.com/)
2. Enable Authentication, Firestore Database, and Storage
3. Generate a service account key:
   - Go to Project Settings > Service Accounts
   - Click "Generate new private key"
   - Download the JSON file

### 4. Environment Configuration

#### Client Configuration
Update `client/src/firebase/config.js` with your Firebase config:

```javascript
const firebaseConfig = {
  apiKey: "your-api-key",
  authDomain: "your-project-id.firebaseapp.com",
  projectId: "your-project-id",
  storageBucket: "your-project-id.appspot.com",
  messagingSenderId: "your-sender-id",
  appId: "your-app-id"
};
```

#### Server Configuration
1. **Copy the environment example file:**
   ```bash
   cd server
   cp env.example .env
   ```

2. **Update `server/.env` with your Firebase credentials:**
   ```env
   FIREBASE_PROJECT_ID=your-project-id
   FIREBASE_PRIVATE_KEY_ID=your-private-key-id
   FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYour private key here\n-----END PRIVATE KEY-----\n"
   FIREBASE_CLIENT_EMAIL=your-service-account@your-project-id.iam.gserviceaccount.com
   FIREBASE_CLIENT_ID=your-client-id
   PORT=5000
   NODE_ENV=development
   CLIENT_URL=http://localhost:3000
   ```

3. **Important Notes:**
   - Replace all placeholder values with your actual Firebase project details
   - The `FIREBASE_PRIVATE_KEY` should include the `\n` characters for line breaks
   - Make sure to keep the quotes around the private key
   - Never commit the `.env` file to version control

### 5. Firebase Security Rules

Deploy the security rules to your Firebase project:

```bash
# Install Firebase CLI
npm install -g firebase-tools

# Login to Firebase
firebase login

# Initialize Firebase in your project
firebase init

# Deploy rules
firebase deploy --only firestore:rules
firebase deploy --only storage
```

## Running the Application

### Quick Start (Recommended)

1. **Install all dependencies at once:**
   ```bash
   npm run install:all
   ```

2. **Start both client and server concurrently:**
   ```bash
   npm run dev
   ```

3. **Access the application:**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:5000

4. **Verify everything is working:**
   - Check that both client and server start without errors
   - Visit http://localhost:3000 to see the application
   - Check the browser console for any errors
   - Verify Firebase connection by trying to sign up/login

### Development Mode (Separate Terminals)

If you prefer to run client and server in separate terminals for better debugging:

**Terminal 1 - Start the Server:**
```bash
cd server
npm run dev
```
The server will start on http://localhost:5000

**Terminal 2 - Start the Client:**
```bash
cd client
npm run dev
```
The client will start on http://localhost:3000

### Step-by-Step Setup (First Time)

1. **Clone and navigate to the project:**
   ```bash
   git clone <repository-url>
   cd BILLBOX_FULLSTACK
   ```

2. **Install dependencies:**
   ```bash
   # Install root dependencies
   npm install
   
   # Install client dependencies
   cd client
   npm install
   
   # Install server dependencies
   cd ../server
   npm install
   
   # Return to root directory
   cd ..
   ```

3. **Set up environment variables:**
   - Copy `server/env.example` to `server/.env`
   - Update the Firebase configuration in `client/src/firebase/config.js`
   - Add your Firebase service account credentials to `server/.env`

4. **Start the application:**
   ```bash
   npm run dev
   ```

### Production Build

**Build and run for production:**

```bash
# Build the client
cd client
npm run build

# Start the server in production mode
cd ../server
npm start
```

**Or use the root script:**
```bash
# Build the client
npm run build

# Start the server
cd server
npm start
```

### Troubleshooting

**If you encounter issues:**

1. **Port already in use:**
   ```bash
   # Kill processes on ports 3000 and 5000
   npx kill-port 3000 5000
   ```

2. **Dependencies issues:**
   ```bash
   # Clear npm cache and reinstall
   npm cache clean --force
   rm -rf node_modules client/node_modules server/node_modules
   npm run install:all
   ```

3. **Firebase connection issues:**
   - Verify your Firebase configuration
   - Check that Firestore and Storage are enabled
   - Ensure your service account key is correctly formatted

4. **OCR not working:**
   - Check that the `eng.traineddata` file is in the server directory
   - Verify image upload permissions

### Available Scripts

**Root level scripts:**
- `npm run dev` - Start both client and server in development mode
- `npm run dev:client` - Start only the client
- `npm run dev:server` - Start only the server
- `npm run build` - Build the client for production
- `npm run install:all` - Install all dependencies

**Client scripts:**
- `npm run dev` - Start Vite development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint

**Server scripts:**
- `npm run dev` - Start with nodemon (development)
- `npm start` - Start in production mode

## Project Structure

```
billbox-fullstack/
├── client/                 # React frontend
│   ├── src/
│   │   ├── components/     # Reusable components
│   │   ├── pages/         # Page components
│   │   ├── contexts/      # React contexts
│   │   ├── firebase/      # Firebase configuration
│   │   ├── utils/         # Utility functions
│   │   └── hooks/         # Custom hooks
│   ├── public/            # Static assets
│   └── package.json
├── server/                # Express.js backend
│   ├── routes/           # API routes
│   ├── middleware/       # Express middleware
│   ├── utils/           # Utility functions
│   └── package.json
├── firestore.rules       # Firestore security rules
├── storage.rules         # Storage security rules
└── package.json         # Root package.json
```

## API Endpoints

### Authentication
- `GET /api/auth/profile` - Get user profile
- `PUT /api/auth/profile` - Update user profile
- `DELETE /api/auth/account` - Delete user account

### Bills
- `GET /api/bills` - Get all user bills
- `GET /api/bills/:id` - Get specific bill
- `POST /api/bills/upload` - Upload and process bill
- `PUT /api/bills/:id` - Update bill
- `DELETE /api/bills/:id` - Delete bill

### OCR
- `POST /api/ocr/process` - Process OCR on image data

## Features in Detail

### OCR Processing
The application uses Tesseract.js for OCR processing with the following enhancements:
- Image preprocessing for better accuracy
- Smart data extraction using regex patterns
- Automatic categorization based on content
- Support for multiple languages

### Security
- Firebase Authentication for user management
- Firestore security rules for data access control
- Storage rules for file access control
- Rate limiting on API endpoints
- Input validation and sanitization

### Performance
- Client-side image optimization
- Lazy loading of components
- Efficient data fetching with pagination
- Caching of frequently accessed data

## Deployment

### Frontend (Vercel/Netlify)
1. Build the client: `cd client && npm run build`
2. Deploy the `dist` folder to your hosting platform
3. Configure environment variables

### Backend (Railway/Heroku)
1. Set up environment variables
2. Deploy the server directory
3. Configure Firebase service account

### Firebase Hosting
```bash
# Install Firebase CLI
npm install -g firebase-tools

# Build the client
cd client
npm run build

# Deploy to Firebase Hosting
firebase deploy
```

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature-name`
3. Commit changes: `git commit -am 'Add feature'`
4. Push to branch: `git push origin feature-name`
5. Submit a pull request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

For support and questions:
- Create an issue in the GitHub repository
- Contact the development team

## Roadmap

- [ ] Mobile app (React Native)
- [ ] Advanced OCR with Google Cloud Vision
- [ ] Bill payment integration
- [ ] Multi-language support
- [ ] Advanced analytics and insights
- [ ] Team collaboration features
- [ ] API rate limiting improvements
- [ ] Automated bill categorization with ML
