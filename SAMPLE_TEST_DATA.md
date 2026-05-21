# SLT Complaint Portal - Sample Test Data

Use this sample data to test the API endpoints after MongoDB is connected.

## Test 1: Named Complaint (Named Submission)

**Endpoint:** POST http://localhost:5000/api/complaints/submit

**Request Body:**
```json
{
  "submissionType": "Named",
  "reporterCategory": "Employee",
  "fullName": "John Silva",
  "employeeId": "EMP12345",
  "division": "Finance",
  "designation": "Senior Manager",
  "email": "john.silva@sltmobitel.com",
  "telephone": "+94701234567",
  "preferredContactMethod": "Email",
  "complaintCategory": "Financial Mismanagement",
  "dateOfIncident": "2026-04-15",
  "location": "Head Office, Colombo",
  "frequency": "Multiple times",
  "description": "There have been multiple instances of improper financial procedures and unauthorized expense approvals observed in the Finance Department over the past three months. This requires immediate investigation.",
  "awarenessSource": "Direct observation",
  "previouslyReported": "No",
  "previousOutcome": null,
  "subjects": [
    {
      "name": "Rajesh Kumar",
      "role": "Finance Director",
      "organisation": "SLT Finance",
      "relationship": "Supervisor"
    }
  ],
  "involvesSeniorManagement": true,
  "seniorPersonnelNames": "Rajesh Kumar (Finance Director)",
  "evidenceAvailable": "Yes",
  "evidenceType": ["Email correspondence", "Financial records"],
  "witnessNames": "Priya Perera, Amith Johanis",
  "additionalEvidenceInfo": "Copies of unauthorized expense approvals and email chains",
  "declarationConfirmed": true,
  "monitoringLoggingAccepted": true,
  "captchaToken": "test-captcha-token"
}
```

**Expected Response:**
```json
{
  "success": true,
  "message": "Complaint submitted successfully",
  "data": {
    "crn": "IAU-2026-XXXXXX",
    "complaintId": "...",
    "status": "Submitted",
    "submittedAt": "2026-04-30T...",
    "message": "Your complaint has been received. Your Complaint Reference Number (CRN) is: IAU-2026-XXXXXX. Please save this for your records."
  }
}
```

---

## Test 2: Anonymous Complaint

**Endpoint:** POST http://localhost:5000/api/complaints/submit

**Request Body:**
```json
{
  "submissionType": "Anonymous",
  "reporterCategory": "Public",
  "fullName": null,
  "employeeId": null,
  "division": null,
  "designation": null,
  "email": null,
  "telephone": null,
  "preferredContactMethod": "No Contact",
  "complaintCategory": "Corruption",
  "dateOfIncident": "2026-04-20",
  "location": "Colombo Branch",
  "frequency": "Once",
  "description": "A staff member at the Colombo branch was observed accepting cash payments from customers for services without issuing proper receipts. This appears to be unofficial revenue generation.",
  "awarenessSource": "Observation as customer",
  "previouslyReported": "No",
  "previousOutcome": null,
  "subjects": [
    {
      "name": null,
      "role": "Customer Service Officer",
      "organisation": "SLT Colombo Branch",
      "relationship": "Unknown"
    }
  ],
  "involvesSeniorManagement": false,
  "seniorPersonnelNames": null,
  "evidenceAvailable": "Yes",
  "evidenceType": ["Personal observation"],
  "witnessNames": "Unknown",
  "additionalEvidenceInfo": "Observed on multiple occasions in April 2026",
  "declarationConfirmed": true,
  "monitoringLoggingAccepted": true,
  "captchaToken": "test-captcha-token"
}
```

---

## Test 3: Vendor Complaint (Previously Reported Case)

**Endpoint:** POST http://localhost:5000/api/complaints/submit

**Request Body:**
```json
{
  "submissionType": "Named",
  "reporterCategory": "Vendor",
  "fullName": "Ahmed Hassan",
  "employeeId": null,
  "division": null,
  "designation": null,
  "email": "ahmed.hassan@vendorco.com",
  "telephone": "+94705555555",
  "preferredContactMethod": "Telephone",
  "complaintCategory": "Procurement Irregularities",
  "dateOfIncident": "2026-03-10",
  "location": "Procurement Department",
  "frequency": "Ongoing",
  "description": "We have been submitting competitive bids for SLT contracts, but our bids are consistently rejected despite offering competitive rates. There appears to be a pattern of favoritism towards certain vendors. We have documentation of the bid history.",
  "awarenessSource": "Business experience",
  "previouslyReported": "Yes",
  "previousOutcome": "No action taken despite previous formal complaint submitted in January 2026",
  "subjects": [
    {
      "name": "Procurement Team",
      "role": "Procurement Officers",
      "organisation": "SLT Procurement",
      "relationship": "Business counterpart"
    }
  ],
  "involvesSeniorManagement": false,
  "seniorPersonnelNames": null,
  "evidenceAvailable": "Yes",
  "evidenceType": ["Bid documents", "Email correspondence", "Financial records"],
  "witnessNames": "Company representatives present during bid submission",
  "additionalEvidenceInfo": "5-year history of bid rejections with supporting documentation",
  "declarationConfirmed": true,
  "monitoringLoggingAccepted": true,
  "captchaToken": "test-captcha-token"
}
```

---

## Test Endpoints After Submission

### Track Complaint by CRN
**GET** http://localhost:5000/api/complaints/track/IAU-2026-000001

**Expected Response:**
```json
{
  "success": true,
  "data": {
    "crn": "IAU-2026-000001",
    "status": "Submitted",
    "submittedAt": "2026-04-30T...",
    "updatedAt": "2026-04-30T...",
    "category": "Financial Mismanagement"
  }
}
```

### Get All Complaints (Admin)
**GET** http://localhost:5000/api/complaints/

### Filter Complaints (Admin)
**GET** http://localhost:5000/api/complaints/admin/list?status=Submitted&escalation=true

### Get Complaint Details (Admin)
**GET** http://localhost:5000/api/complaints/{complaintId}/details

### Update Complaint Status (Admin)
**PUT** http://localhost:5000/api/complaints/{complaintId}/status

**Request Body:**
```json
{
  "status": "Under Review",
  "internalNotes": "Assigned to Investigation Team"
}
```

---

## Testing Steps

1. **Start the server:** `npm start`
2. **Verify MongoDB connection:** Check for "✓ MongoDB connected successfully"
3. **Open Postman or Thunder Client**
4. **Test Test 1 (Named Complaint)** - Copy JSON above and send POST request
5. **Check response for CRN** - Should generate IAU-2026-XXXXXX
6. **Test tracking** - Use the CRN to track the complaint
7. **Check MongoDB** - Query your database to verify data is saved

---

## MongoDB Query to View Submissions

In MongoDB Compass or Atlas:
```javascript
db.complaints.find()
```

---

## Field Validation Notes

- **Description:** Minimum 50 characters required
- **CRN Format:** IAU-YYYY-NNNNNN (auto-generated, unique)
- **Senior Management Flag:** If true, complaint is automatically escalated to CIABOC
- **Previously Reported:** If "Yes", previous outcome becomes required
- **Anonymous Submissions:** All personal fields are set to null
- **Date Fields:** Use ISO format (YYYY-MM-DD)
- **Email Format:** Must be valid email format
