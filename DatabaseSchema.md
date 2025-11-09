# BillBox Database Schema (Firebase Firestore)

## 1. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    USERS ||--o{ BILLS : creates
    BILLS }o--o| CATEGORIES : has
    BILLS }o--o| VENDORS : from
    BILLS ||--o| OCR_RESULTS : processed_by
    USERS ||--o{ NOTIFICATIONS : receives
    
    USERS {
        string uid PK
        string email
        string displayName
        string photoURL
        timestamp createdAt
        timestamp lastLogin
        object preferences
        boolean isActive
    }
    
    BILLS {
        string id PK
        string userId FK
        string vendor
        number amount
        date date
        date dueDate
        string status
        string category
        string description
        string invoiceNumber
        array tags
        string notes
        boolean ocrProcessed
        number ocrConfidence
        string ocrEngine
        object ocrData
        string imageUrl
        string imageName
        number imageSize
        string imageType
        number views
        timestamp lastViewed
        timestamp createdAt
        timestamp updatedAt
        boolean synced
        timestamp syncTimestamp
    }
    
    CATEGORIES {
        string id PK
        string name
        string color
        string icon
        number usageCount
        timestamp createdAt
    }
    
    VENDORS {
        string id PK
        string userId FK
        string name
        string address
        string phone
        string email
        number transactionCount
        number totalSpent
        timestamp lastTransaction
        timestamp createdAt
    }
    
    OCR_RESULTS {
        string id PK
        string billId FK
        string rawText
        object extractedData
        number confidence
        string ocrEngine
        timestamp processedAt
        timestamp createdAt
    }
    
    NOTIFICATIONS {
        string id PK
        string userId FK
        string type
        string title
        string message
        boolean read
        timestamp createdAt
    }
```

## 2. Simplified Database Schema

```mermaid
erDiagram
    USERS ||--o{ BILLS : has
    BILLS ||--o| OCR_RESULTS : generates
    
    USERS {
        string uid
        string email
        string displayName
        timestamp createdAt
    }
    
    BILLS {
        string id
        string userId
        string vendor
        number amount
        string status
        string category
        string imageUrl
        timestamp createdAt
    }
    
    OCR_RESULTS {
        string id
        string billId
        object extractedData
        number confidence
    }
```

## 3. Detailed Collections with Fields

```mermaid
classDiagram
    class Users {
        +string uid [PK]
        +string email
        +string displayName
        +string photoURL
        +timestamp createdAt
        +timestamp lastLogin
        +object preferences
        +boolean isActive
    }
    
    class Bills {
        +string id [PK]
        +string userId [FK]
        +string vendor
        +number amount
        +date date
        +date dueDate
        +string status
        +string category
        +string description
        +string invoiceNumber
        +array tags
        +string notes
        +boolean ocrProcessed
        +number ocrConfidence
        +string ocrEngine
        +object ocrData
        +string imageUrl
        +string imageName
        +number imageSize
        +string imageType
        +number views
        +timestamp createdAt
        +timestamp updatedAt
        +boolean synced
    }
    
    class Categories {
        +string id [PK]
        +string name
        +string color
        +string icon
        +number usageCount
    }
    
    class Vendors {
        +string id [PK]
        +string userId [FK]
        +string name
        +string address
        +string phone
        +number transactionCount
        +number totalSpent
    }
    
    class OCRResults {
        +string id [PK]
        +string billId [FK]
        +string rawText
        +object extractedData
        +number confidence
        +string ocrEngine
        +timestamp processedAt
    }
    
    class Notifications {
        +string id [PK]
        +string userId [FK]
        +string type
        +string title
        +string message
        +boolean read
        +timestamp createdAt
    }
    
    Users "1" --> "many" Bills
    Users "1" --> "many" Notifications
    Bills "1" --> "0..1" OCRResults
    Bills --> Categories
    Bills --> Vendors
```

## 4. Firestore Collections Overview

```mermaid
graph TB
    subgraph "BillBox Database Schema"
        subgraph "User Data"
            Users[👤 users<br/>Collection]
            Users --> U1[uid: string<br/>email: string<br/>displayName: string<br/>photoURL: string<br/>createdAt: timestamp<br/>lastLogin: timestamp]
        end
        
        subgraph "Bills Collection"
            Bills[📄 bills<br/>Collection]
            Bills --> B1[vendor: string<br/>amount: number<br/>status: string<br/>category: string<br/>dueDate: date]
            Bills --> B2[ocrProcessed: boolean<br/>ocrEngine: string<br/>ocrConfidence: number<br/>ocrData: object]
            Bills --> B3[imageUrl: string<br/>imageName: string<br/>createdAt: timestamp<br/>updatedAt: timestamp]
        end
        
        subgraph "OCR Collection"
            OCR[🔍 ocrResults<br/>Collection]
            OCR --> O1[billId: string<br/>rawText: string<br/>extractedData: object<br/>confidence: number]
        end
        
        subgraph "Supporting Collections"
            Categories[📁 categories<br/>Collection]
            Vendors[🏢 vendors<br/>Collection]
            Notifications[🔔 notifications<br/>Collection]
        end
    end
    
    Users -.->|userId| Bills
    Bills -.->|billId| OCR
    Bills -.->|categoryId| Categories
    Bills -.->|vendorId| Vendors
    
    style Users fill:#667eea,color:#fff
    style Bills fill:#f093fb,color:#fff
    style OCR fill:#11998e,color:#fff
    style Categories fill:#F59E0B,color:#fff
    style Vendors fill:#4facfe,color:#fff
    style Notifications fill:#8B5CF6,color:#fff
```

## 5. Data Types Reference Table

```mermaid
graph LR
    subgraph "Data Types"
        String["\"string\"<br/>Text data"]
        Number["\"number\"<br/>Numeric values"]
        Boolean["\"boolean\"<br/>True/False"]
        Timestamp["\"timestamp\"<br/>Date & Time"]
        Object["\"object\"<br/>Complex data"]
        Array["\"array\"<br/>Lists"]
    end
    
    subgraph "Field Examples"
        String --> Ex1["vendor, category,<br/>description"]
        Number --> Ex2["amount, ocrConfidence,<br/>views"]
        Boolean --> Ex3["ocrProcessed,<br/>synced, isActive"]
        Timestamp --> Ex4["createdAt,<br/>lastLogin"]
        Object --> Ex5["ocrData,<br/>preferences"]
        Array --> Ex6["tags,<br/>categories"]
    end
    
    style String fill:#11998e,color:#fff
    style Number fill:#f093fb,color:#fff
    style Boolean fill:#F59E0B,color:#fff
    style Timestamp fill:#4facfe,color:#fff
    style Object fill:#8B5CF6,color:#fff
    style Array fill:#667eea,color:#fff
```

## 6. Database Collections Details

| Collection | Purpose | Key Fields | Indexes |
|------------|---------|------------|---------|
| **users** | User profiles | uid, email, displayName | uid (unique) |
| **bills** | Bill documents | userId, vendor, amount, status | userId, status, category, createdAt |
| **categories** | Bill categories | name, color, icon | name |
| **vendors** | Vendor information | userId, name, address | userId, name |
| **ocrResults** | OCR processing data | billId, extractedData, confidence | billId |
| **notifications** | User notifications | userId, type, read | userId, createdAt |

## 7. Sample Documents Structure

### User Document
```javascript
{
  uid: "abc123...",
  email: "user@example.com",
  displayName: "John Doe",
  photoURL: "https://...",
  createdAt: Timestamp,
  lastLogin: Timestamp,
  preferences: {
    theme: "dark",
    currency: "INR",
    notifications: true
  }
}
```

### Bill Document
```javascript
{
  id: "bill123",
  userId: "abc123...",
  vendor: "Amazon",
  amount: 1250.50,
  status: "pending", // paid, pending, overdue
  category: "shopping",
  date: Date,
  dueDate: Date,
  description: "Monthly grocery shopping",
  invoiceNumber: "INV-2025-001",
  ocrProcessed: true,
  ocrEngine: "gemini-2.5-flash",
  ocrConfidence: 95,
  ocrData: { extractedData: {...} },
  imageUrl: "https://storage.googleapis.com/...",
  createdAt: Timestamp,
  updatedAt: Timestamp
}
```

### OCR Result Document
```javascript
{
  id: "ocr123",
  billId: "bill123",
  rawText: "INVOICE\nVendor: Amazon...",
  extractedData: {
    vendor: "Amazon",
    amount: 1250.50,
    date: "2025-10-27",
    invoiceNumber: "INV-2025-001"
  },
  confidence: 95,
  ocrEngine: "gemini-2.5-flash",
  processedAt: Timestamp
}
```

## 8. Relationships Visualization

```mermaid
flowchart TB
    User[👤 USER]
    User -->|has many| Bills1[📄 Bill 1]
    User -->|has many| Bills2[📄 Bill 2]
    User -->|has many| Bills3[📄 Bill N]
    
    Bills1 -->|processed by| OCR1[🔍 OCR Result 1]
    Bills2 -->|processed by| OCR2[🔍 OCR Result 2]
    
    Bills1 -->|categorized as| Cat1[📁 Category]
    Bills1 -->|from| Vendor1[🏢 Vendor]
    
    User -->|receives| Notif1[🔔 Notification 1]
    User -->|receives| Notif2[🔔 Notification 2]
    
    style User fill:#667eea,color:#fff
    style Bills1,Bills2,Bills3 fill:#f093fb,color:#fff
    style OCR1,OCR2 fill:#11998e,color:#fff
    style Cat1 fill:#F59E0B,color:#fff
    style Vendor1 fill:#4facfe,color:#fff
    style Notif1,Notif2 fill:#8B5CF6,color:#fff
```

## 9. Collection Queries & Indexes

```mermaid
graph TB
    subgraph "Firestore Queries"
        Q1[Query: Get User Bills<br/>WHERE userId == currentUser]
        Q2[Query: Filter by Status<br/>WHERE status == 'pending']
        Q3[Query: Filter by Category<br/>WHERE category == 'food']
        Q4[Query: Recent Bills<br/>ORDER BY createdAt DESC]
        Q5[Query: Analytics<br/>Aggregate amount by status]
    end
    
    subgraph "Indexes Needed"
        I1[Composite Index:<br/>userId, status]
        I2[Composite Index:<br/>userId, category]
        I3[Composite Index:<br/>userId, createdAt]
        I4[Composite Index:<br/>userId, dueDate]
    end
    
    Q1 --> I1 & I3
    Q2 --> I1
    Q3 --> I2
    Q4 --> I3
    Q5 --> I1
```

## How to Use

1. **For Documentation**: Copy any diagram into your README or docs
2. **For Presentations**: Use in project reports
3. **For Development**: Reference when designing new features
4. **For Testing**: Understand data relationships
5. **For Onboarding**: Help new developers understand the structure

## Quick Copy-Paste Example

```mermaid
erDiagram
    USERS ||--o{ BILLS : creates
    BILLS }o--o| CATEGORIES : has
    BILLS }o--o| VENDORS : from
    
    USERS {
        string uid PK
        string email
        string displayName
        timestamp createdAt
    }
    
    BILLS {
        string id PK
        string userId FK
        string vendor
        number amount
        string status
        timestamp createdAt
    }
```

These diagrams show the complete database structure for your BillBox application!
