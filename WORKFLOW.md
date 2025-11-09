# BillBox - Basic Workflow Diagram

## Application Flow Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    BILLBOX APPLICATION                        │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
        ┌───────────────────────────────────┐
        │  1. USER AUTHENTICATION            │
        │  - Login/Signup                   │
        │  - Firebase Authentication        │
        └───────────────────────────────────┘
                            │
                            ▼
        ┌───────────────────────────────────┐
        │  2. UPLOAD BILL                    │
        │  - User selects file              │
        │  - Send to Gemini AI              │
        │  - Extract bill data              │
        │  - Save to Firestore              │
        └───────────────────────────────────┘
                            │
                            ▼
        ┌───────────────────────────────────┐
        │  3. DATA STORAGE                   │
        │  - Firestore Database              │
        │  - Real-time synchronization       │
        └───────────────────────────────────┘
                            │
                            ▼
        ┌───────────────────────────────────┐
        │  4. VIEW & MANAGE BILLS            │
        │  - Display bills list             │
        │  - Edit/Delete bills              │
        │  - Mark as paid                   │
        └───────────────────────────────────┘
                            │
                            ▼
        ┌───────────────────────────────────┐
        │  5. ANALYTICS & REPORTS             │
        │  - Calculate statistics           │
        │  - Generate charts                │
        │  - Export to CSV/PDF             │
        └───────────────────────────────────┘
```

## Step-by-Step Process

### 1. Authentication Flow
```
User → Login Page → Firebase Auth → Success → Dashboard
```

### 2. Bill Upload Flow
```
User → Upload Button → Select File → Gemini AI Processing → Extract Data → Save to Firestore → Success Notification
```

### 3. View Bills Flow
```
User → Bills Page → Load from Firestore → Display List → User Actions (Edit/Delete/Mark Paid)
```

### 4. Reports Flow
```
User → Reports Page → Calculate Analytics → Display Charts → Export Reports
```

## Component Architecture

```
┌─────────────┐
│   REACT     │  ← Frontend (Client)
│   CLIENT    │
└──────┬──────┘
       │
       ├──► Firebase Authentication ──► User Management
       │
       ├──► Gemini AI API ────────────► Bill Data Extraction
       │
       ├──► Firestore Database ───────► Data Storage
       │
       └──► Firebase Storage ────────► File Storage
```

## Data Flow Diagram

```
┌──────────┐      ┌──────────┐      ┌──────────┐      ┌──────────┐
│   User   │─────►│  React   │─────►│ Firebase │─────►│ Gemini   │
│  Input   │      │   App    │      │ Service  │      │   AI     │
└──────────┘      └──────────┘      └──────────┘      └──────────┘
                                                              │
                                                              ▼
┌──────────┐      ┌──────────┐      ┌──────────┐      ┌──────────┐
│   UI     │◄─────│ Firestore│◄─────│ Extract  │◄─────│ Process  │
│ Update   │      │ Database │      │   Data   │      │   File   │
└──────────┘      └──────────┘      └──────────┘      └──────────┘
```

## Key Features Workflow

### Bill Upload Process
1. User clicks "Upload Bill"
2. File selection dialog opens
3. User selects image/PDF file
4. File sent to Gemini AI for processing
5. AI extracts: vendor, amount, date, category, paidDate
6. Data saved to Firestore
7. Success notification shown
8. Bill appears in bills list

### Bill Management Process
1. User views bills list
2. Can filter by status, category, date
3. Can search bills
4. Click bill to view details
5. Edit/Delete/Mark as Paid actions
6. Real-time updates in UI

### Reports Generation Process
1. User navigates to Reports page
2. System calculates statistics from bills
3. Generates charts (pie, bar, line)
4. Displays category breakdown
5. Shows monthly trends
6. User can export to CSV/PDF

## Technology Stack Flow

```
Frontend (React + Vite)
    │
    ├──► Material-UI Components
    ├──► React Router (Navigation)
    ├──► Recharts (Visualization)
    └──► Firebase SDK (Client)
            │
            ├──► Authentication
            ├──► Firestore (Database)
            └──► Storage (Files)

Backend (Express.js)
    │
    ├──► Firebase Admin SDK
    ├──► Gemini AI API
    └──► File Processing
```



