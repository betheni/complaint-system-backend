# SLT Complaint Portal - Backend API

**Project:** Complaint & Concern Reporting Portal for SLTMobitel Internal Affairs Unit (IAU)

**Version:** 1.0.0

**Status:** Development (Day 1 Complete)

---

## 📋 Project Overview

This is the backend API for the SLTMobitel Internal Affairs Unit (IAU) Complaint and Concern Reporting Portal. The portal provides a secure, structured reporting channel for complaints regarding:

- Financial mismanagement
- Corruption
- Procurement irregularities
- Service issues
- General concerns

The system supports both **Named** and **Anonymous** submissions with automatic CRN (Complaint Reference Number) generation in the format **IAU-YYYY-NNNNNN**.

---

## 🎯 Day 1 Completion Status

✅ Backend project initialized
✅ Node.js environment setup
✅ Express server created and running
✅ MongoDB schema designed per SLTMobitel spec
✅ RESTful API endpoints created
✅ CRN generation system implemented
✅ Sample test data prepared
✅ Server running successfully on port 5000

⏳ **Next Step:** Configure MongoDB Atlas (requires user account creation)

---

## 🚀 Quick Start

### Prerequisites
- Node.js (v14+)
- npm (v6+)
- MongoDB Atlas account (free tier available)

### Installation

1. **Navigate to server folder:**
   ```bash
   cd server
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   - Edit `.env` file
   - Add your MongoDB Atlas connection string
   - Example format:
     ```
     PORT=5000
     MONGODB_URI=mongodb+srv://complaint_admin:password@cluster.mongodb.net/complaint_portal?retryWrites=true&w=majority
     NODE_ENV=development
     ```

4. **Start the server:**
   ```bash
   npm start
   ```

5. **Verify connection:**
   - Server should display: `✓ Server running on port 5000`
   - MongoDB should display: `✓ MongoDB connected successfully`

---

## 📁 Project Structure

```
server/
├── models/
│   └── Complaint.js          # MongoDB schema for complaints
├── routes/
│   └── complaints.js         # API endpoints for complaint management
├── uploads/                  # Folder for file uploads (future use)
├── server.js                 # Main server file
├── .env                      # Environment variables (not tracked in git)
├── package.json              # Dependencies and scripts
├── .gitignore               # Git ignore rules
├── SAMPLE_TEST_DATA.md      # Test data for API testing
└── README.md                # This file
```

---

## 📡 API Endpoints

### 1. Submit Complaint
**POST** `/api/complaints/submit`

Submits a new complaint to the system. Automatically generates CRN and validates all fields.

**Request Body:**
```json
{
  "submissionType": "Named|Anonymous",
  "reporterCategory": "Employee|Vendor|Supplier|...",
  "fullName": "string (required if Named)",
  "email": "valid@email.com",
  "telephone": "string",
  "complaintCategory": "string",
  "dateOfIncident": "YYYY-MM-DD",
  "location": "string",
  "frequency": "Once|Twice|Multiple times|Ongoing",
  "description": "minimum 50 characters",
  "awarenessSource": "string",
  "previouslyReported": "Yes|No",
  "previousOutcome": "string (if previously reported)",
  "involvesSeniorManagement": true|false,
  "seniorPersonnelNames": "string (if senior management)",
  "evidenceAvailable": "Yes|No",
  "declarationConfirmed": true,
  "monitoringLoggingAccepted": true
}
```

**Response (201 Created):**
```json
{
  "success": true,
  "message": "Complaint submitted successfully",
  "data": {
    "crn": "IAU-2026-000001",
    "complaintId": "ObjectId",
    "status": "Submitted",
    "submittedAt": "2026-04-30T10:30:00Z",
    "message": "Your complaint has been received. Your Complaint Reference Number (CRN) is: IAU-2026-000001. Please save this for your records."
  }
}
```

---

### 2. Track Complaint
**GET** `/api/complaints/track/:crn`

Retrieves the status and details of a complaint using its CRN.

**Example:**
```
GET /api/complaints/track/IAU-2026-000001
```

**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "crn": "IAU-2026-000001",
    "status": "Submitted|Under Review|Investigation|Closed",
    "submittedAt": "2026-04-30T10:30:00Z",
    "updatedAt": "2026-04-30T10:30:00Z",
    "category": "Financial Mismanagement"
  }
}
```

---

### 3. Get All Complaints (Admin)
**GET** `/api/complaints/`

Retrieves all complaints in the system (temporary, for testing purposes).

**Response (200 OK):**
```json
{
  "success": true,
  "count": 5,
  "data": [
    { "crn": "IAU-2026-000001", "status": "Submitted", ... },
    { "crn": "IAU-2026-000002", "status": "Under Review", ... }
  ]
}
```

---

### 4. Filter Complaints (Admin)
**GET** `/api/complaints/admin/list?status=Submitted&escalation=true`

Filters complaints by status, category, escalation, and date range.

**Query Parameters:**
- `status`: Submitted|Under Review|Investigation|Closed
- `category`: Complaint category name
- `escalation`: true|false (for senior management cases)
- `startDate`: YYYY-MM-DD
- `endDate`: YYYY-MM-DD

---

### 5. Update Complaint Status (Admin)
**PUT** `/api/complaints/:id/status`

Updates the status of a complaint and adds internal notes.

**Request Body:**
```json
{
  "status": "Under Review|Investigation|Closed",
  "internalNotes": "Investigation assigned to Team A"
}
```

---

### 6. Get Complaint Details (Admin)
**GET** `/api/complaints/:id/details`

Retrieves full details of a specific complaint by ID.

---

## 🗄️ Database Schema

### Complaint Collection

The complaint document structure includes:

**Section 1: Reporter Information**
- `submissionType`: Named or Anonymous
- `reporterCategory`: Employee, Vendor, etc.
- `fullName`, `email`, `telephone`, `employeeId`, `division`, `designation`
- `preferredContactMethod`

**Section 2: Complaint Details**
- `complaintCategory`, `dateOfIncident`, `location`
- `frequency`: Once, Twice, Multiple times, Ongoing
- `description`: Minimum 50 characters
- `awarenessSource`, `previouslyReported`, `previousOutcome`

**Section 3: Subject Information**
- `subjects[]`: Array of subject details
- `involvesSeniorManagement`: Boolean flag
- `seniorPersonnelNames`: Names of senior staff involved
- `escalateToCIABOC`: Auto-flagged if senior management involved

**Section 4: Supporting Evidence**
- `evidenceAvailable`: Yes/No
- `evidenceType[]`: Types of evidence
- `attachments[]`: Array of file metadata
- `witnessNames`, `additionalEvidenceInfo`

**Section 5: Declaration**
- `declarationConfirmed`: Boolean
- `monitoringLoggingAccepted`: Boolean
- `captchaToken`: CAPTCHA verification token

**System Fields**
- `crn`: Unique Complaint Reference Number (IAU-YYYY-NNNNNN)
- `status`: Submitted, Under Review, Investigation, Closed
- `submittedAt`, `updatedAt`: Timestamps
- `scheduledDeletionDate`: 7-year retention policy

---

## 🧪 Testing the API

### Using Postman or Thunder Client:

1. **Test Named Complaint Submission:**
   - See `SAMPLE_TEST_DATA.md` for complete JSON
   - POST to `http://localhost:5000/api/complaints/submit`
   - Should receive CRN in response

2. **Track Complaint:**
   - GET `http://localhost:5000/api/complaints/track/IAU-2026-000001`
   - Should return complaint status

3. **Verify MongoDB Storage:**
   - Check MongoDB Atlas Collections
   - Query `complaints` collection
   - Verify all fields are saved correctly

---

## 🔐 Security Features

✅ Input validation for all required fields
✅ Email format validation
✅ Minimum description length (50 chars)
✅ XSS prevention through input sanitization
✅ CORS enabled for frontend integration
✅ Error messages don't leak sensitive info
✅ IP address logging for audit trail
✅ 7-year data retention policy

---

## 📦 Dependencies

- **express**: Web server framework
- **mongoose**: MongoDB object modeling
- **cors**: Cross-Origin Resource Sharing
- **dotenv**: Environment variable management
- **multer**: File upload handling (ready for implementation)
- **uuid**: Unique ID generation

---

## 🔧 Configuration

### Environment Variables (.env)

```
PORT=5000
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/complaint_portal
NODE_ENV=development
```

### Available npm Scripts

```bash
npm start           # Start production server
npm run dev         # Start with nodemon (auto-reload)
```

---

## 📝 Field Validation Rules

| Field | Required | Rules |
|-------|----------|-------|
| submissionType | Yes | Must be "Named" or "Anonymous" |
| reporterCategory | Yes | Select from 9 categories |
| fullName | Conditional | Required if Named submission |
| email | Conditional | Valid email format if provided |
| description | Yes | Minimum 50 characters |
| dateOfIncident | Yes | Valid date format |
| frequency | Yes | One of: Once, Twice, Multiple times, Ongoing |
| previouslyReported | Yes | Yes or No |
| previousOutcome | Conditional | Required if previouslyReported = "Yes" |
| involvesSeniorManagement | Yes | Boolean value |
| seniorPersonnelNames | Conditional | Required if involvesSeniorManagement = true |
| declarationConfirmed | Yes | Must be true |
| monitoringLoggingAccepted | Yes | Must be true |

---

## 🚨 Error Handling

API returns appropriate HTTP status codes:

- **201 Created**: Successful submission
- **200 OK**: Successful retrieval/update
- **400 Bad Request**: Validation errors
- **404 Not Found**: Complaint/CRN not found
- **500 Internal Server Error**: Server-side issues

Error Response Format:
```json
{
  "success": false,
  "message": "User-friendly error message",
  "errors": ["Specific validation error 1", "Specific validation error 2"]
}
```

---

## 📊 Next Steps (Day 2+)

- [ ] Frontend React application with multi-step form
- [ ] File upload functionality with size validation
- [ ] Email notifications using Nodemailer/SendGrid
- [ ] CAPTCHA integration (Google reCAPTCHA v3)
- [ ] Admin panel with authentication
- [ ] User dashboard for tracking complaints
- [ ] Email notifications to CIABOC for escalated cases
- [ ] Rate limiting to prevent spam
- [ ] Helmet.js for security headers
- [ ] Input validation with express-validator
- [ ] Unit and integration tests
- [ ] Deployment to production

---

## 👤 Support

**For Backend Issues:**
- Check `.env` configuration
- Verify MongoDB Atlas connection string
- Check server logs for error details
- Review `SAMPLE_TEST_DATA.md` for test examples

---

## 📄 Document References

- **Specification:** `SLT-IAU-PORTAL-SPEC-001`
- **Test Data:** `SAMPLE_TEST_DATA.md`
- **Setup Guide:** See MongoDB Atlas setup instructions

---

**Backend Development Status:** ✅ Day 1 Complete

**Server:** Running on http://localhost:5000

**Database:** Awaiting MongoDB Atlas configuration
