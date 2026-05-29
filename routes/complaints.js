const express = require("express");
const router = express.Router();
const Complaint = require("../models/Complaint");
const { sendComplaintConfirmationEmail } = require("../utils/emailService");
const PDFDocument = require('pdfkit');

const parseDateInput = (value, endOfDay = false) => {
  if (!value) return null;

  const trimmed = String(value).trim();
  if (!trimmed) return null;

  const match = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(trimmed);
  if (match) {
    const [, year, month, day] = match;
    const parsed = new Date(Number(year), Number(month) - 1, Number(day));
    parsed.setHours(endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0, endOfDay ? 999 : 0);
    return parsed;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;

  if (endOfDay) {
    parsed.setHours(23, 59, 59, 999);
  } else {
    parsed.setHours(0, 0, 0, 0);
  }

  return parsed;
};

// ============= GENERATE UNIQUE CRN =============
const generateUniqueCRN = async () => {
  let crn;
  let exists = true;
  let attempts = 0;
  const maxAttempts = 10;

  while (exists && attempts < maxAttempts) {
    const year = new Date().getFullYear();
    const randomNum = Math.floor(100000 + Math.random() * 900000);
    crn = `IAU-${year}-${randomNum}`;
    
    const existingComplaint = await Complaint.findOne({ crn });
    if (!existingComplaint) {
      exists = false;
    }
    attempts++;
  }

  if (exists) {
    throw new Error("Failed to generate unique CRN after multiple attempts");
  }

  return crn;
};

router.post("/submit", async (req, res) => {
  let emailSent = false;
  let emailResult = null;

  try {
    console.log("\n========================================");
    console.log("📥 STEP 1: DATA FROM FRONTEND");
    console.log("========================================");
    console.log(JSON.stringify(req.body, null, 2));

    // ================= GENERATE UNIQUE CRN =================
    const crn = await generateUniqueCRN();
    console.log(`✅ Generated CRN: ${crn}`);

    // ================= EXTRACT DATA SECTIONS =================
    const complaint = req.body.complaint || {};
    const subject = req.body.subject || {};
    const evidence = req.body.evidence || {};
    const consent = req.body.consent || {};
    const reporter = req.body.reporter || {};

    // ================= STEP 2: VALIDATE ALL REQUIRED FIELDS =================
    console.log("\n========================================");
    console.log("🔍 STEP 2: VALIDATING REQUIRED FIELDS");
    console.log("========================================");

    const validationErrors = [];

    // Reporter fields
    if (!reporter.type) {
      validationErrors.push("❌ Reporter submission type is required");
    }
    if (!reporter.category) {
      validationErrors.push("❌ Reporter category is required");
    }

    // Named submissions require email
    if (reporter.type === "Named" && !reporter.email?.trim()) {
      validationErrors.push("❌ Email is required for named complaints");
    }

    // Complaint fields - ALL MUST BE PRESENT
    if (!complaint.category?.trim()) {
      validationErrors.push("❌ Complaint category is required");
    }
    if (!complaint.description?.trim()) {
      validationErrors.push("❌ Description is required");
    }
    if (!complaint.dateOfIncident) {
      validationErrors.push("❌ Date of incident is required");
    }
    if (!complaint.location?.trim()) {
      validationErrors.push("❌ Location is required");
    }
    if (!complaint.frequency) {
      validationErrors.push("❌ Frequency is required");
    }
    if (!complaint.previouslyReported) {
      validationErrors.push("❌ Previously reported indicator is required");
    }

    // Subject fields
    if (subject.involvesSeniorManagement === undefined) {
      validationErrors.push("❌ Senior management indicator is required");
    }

    // Evidence fields
    if (evidence.available === undefined) {
      validationErrors.push("❌ Evidence available indicator is required");
    }

    // Consent fields
    if (consent.agreedToTerms === undefined) {
      validationErrors.push("❌ Declaration confirmation is required");
    }
    if (consent.understoodConfidentiality === undefined) {
      validationErrors.push("❌ Monitoring and logging acceptance is required");
    }

    if (validationErrors.length > 0) {
      console.log("\n❌ VALIDATION FAILED:");
      validationErrors.forEach(err => console.log(err));
      return res.status(400).json({
        success: false,
        message: "Validation failed - missing required fields",
        errors: validationErrors
      });
    }
    console.log("✅ All required fields present");

    // ================= STEP 3: VALIDATE DATE FORMAT =================
    console.log("\n========================================");
    console.log("📅 STEP 3: VALIDATING AND CONVERTING DATE");
    console.log("========================================");

    let incidentDate = null;

    if (typeof complaint.dateOfIncident === 'string') {
      console.log(`📝 Date from frontend (string): ${complaint.dateOfIncident}`);
      incidentDate = new Date(complaint.dateOfIncident);
    } else if (complaint.dateOfIncident instanceof Date) {
      console.log(`📝 Date from frontend (Date object): ${complaint.dateOfIncident.toISOString()}`);
      incidentDate = complaint.dateOfIncident;
    }

    if (!incidentDate || isNaN(incidentDate.getTime())) {
      console.log("❌ Invalid date format");
      return res.status(400).json({
        success: false,
        message: "Invalid date format - must be a valid date",
        errors: ["Date of incident must be a valid date (YYYY-MM-DD)"]
      });
    }

    // Validate no future dates
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    if (incidentDate > today) {
      console.log("❌ Date is in the future");
      return res.status(400).json({
        success: false,
        message: "Date of incident cannot be in the future",
        errors: ["Incident date must be today or earlier"]
      });
    }

    console.log(`✅ Valid date converted: ${incidentDate.toISOString()}`);

    // ================= STEP 4: MAP TO SCHEMA (FIXED) =================
    console.log("\n========================================");
    console.log("📋 STEP 4: MAPPING TO COMPLAINT SCHEMA");
    console.log("========================================");

    const complaintData = {
      // SECTION 1: REPORTER (fully mapped)
      submissionType: reporter.type || "Anonymous",
      reporterCategory: reporter.category || "Other",  // ✅ full string like "Employee — SLTS"
      fullName: reporter.name || null,
      email: reporter.email || null,
      telephone: reporter.phone || null,
      preferredContactMethod: reporter.preferredContactMethod || "No contact preferred",
      employeeId: reporter.employeeId || null,
      division: reporter.division || null,
      designation: reporter.designation || null,

      // SECTION 2: COMPLAINT
      complaintCategory: complaint.category,
      description: complaint.description,
      dateOfIncident: incidentDate,
      location: complaint.location,
      frequency: complaint.frequency,
      awarenessSource: complaint.awarenessSource,
      previouslyReported: complaint.previouslyReported,
      previousOutcome: complaint.previousReportDetails || null,

      // SECTION 3: SUBJECT (updated fields)
      subjects: [
        {
          name: subject.name || null,
          role: subject.designation || null,
          organisation: subject.organisation || null,
          relationship: subject.relationship || null
        }
      ],
      involvesSeniorManagement: subject.involvesSeniorManagement || "No",
      seniorPersonnelNames: subject.seniorManagementInfo || null,
      escalateToCIABOC: subject.involvesSeniorManagement === "Yes",

      // SECTION 4: EVIDENCE (updated)
      evidenceAvailable: evidence.available ? "Yes" : "No",
      evidenceType: evidence.type ? evidence.type.split(',') : [],
      witnessNames: evidence.witnessNames || null,
      additionalEvidenceInfo: evidence.description || null,

      // SECTION 5: DECLARATION
      declarationConfirmed: consent.agreedToTerms || false,
      monitoringLoggingAccepted: consent.understoodConfidentiality || false,
      captchaToken: consent.captchaVerified ? "verified" : null,

      // SYSTEM
      crn: crn,
      status: "Submitted",
      submissionIpAddress: req.ip || "127.0.0.1",
    };

    console.log("✅ Mapped to schema:");
    console.log(JSON.stringify(complaintData, null, 2));

    // ================= STEP 5: CREATE AND SAVE =================
    console.log("\n========================================");
    console.log("💾 STEP 5: SAVING TO DATABASE");
    console.log("========================================");

    const newComplaint = new Complaint(complaintData);
    
    // Pre-save validation from schema
    const validationResult = newComplaint.validateSync();
    if (validationResult) {
      console.log("❌ Schema validation error:");
      const schemaErrors = Object.entries(validationResult.errors).map(
        ([field, error]) => `${field}: ${error.message}`
      );
      schemaErrors.forEach(err => console.log(`   - ${err}`));
      
      return res.status(400).json({
        success: false,
        message: "Schema validation failed",
        errors: schemaErrors
      });
    }
    console.log("✅ Schema validation passed");

    // Save to database
    const savedComplaint = await newComplaint.save();
    console.log(`✅ Complaint saved to MongoDB`);
    console.log(`   Database: ${savedComplaint.constructor.collection.conn.name}`);
    console.log(`   Collection: ${savedComplaint.constructor.collection.name}`);
    console.log(`   Document ID: ${savedComplaint._id}`);
    console.log(`   Date in DB: ${savedComplaint.dateOfIncident.toISOString()}`);

    // ================= STEP 6: VERIFY SAVE =================
    console.log("\n========================================");
    console.log("✅ STEP 6: VERIFYING SAVE");
    console.log("========================================");

    const verifyComplaint = await Complaint.findById(savedComplaint._id);
    if (verifyComplaint) {
      console.log(`✅ Verified: Document exists with ID ${verifyComplaint._id}`);
      console.log(`   Date in verified doc: ${verifyComplaint.dateOfIncident.toISOString()}`);
      console.log(`   Status: ${verifyComplaint.status}`);
    } else {
      console.log("⚠️  WARNING: Could not verify saved document");
    }

    // ================= STEP 7: SEND EMAIL (IF EMAIL EXISTS) =================
    console.log("\n========================================");
    console.log("📧 STEP 7: SENDING EMAIL NOTIFICATION");
    console.log("========================================");

    const emailAddress = reporter.email ? String(reporter.email).trim() : null;
    console.log(`📧 Reporter email: ${emailAddress || 'none'}`);

    if (emailAddress) {
      console.log(`📧 Attempting to send confirmation email...`);
      emailResult = await sendComplaintConfirmationEmail(
        emailAddress,
        crn,
        reporter.name || "Valued Customer"
      );

      if (emailResult.success) {
        emailSent = true;
        console.log(`✅ Email notification sent successfully`);
      } else {
        console.log(`⚠️  Email could not be sent: ${emailResult.message}`);
        console.log(`   (Complaint still saved, continuing...)`);
      }
    } else {
      console.log("⚠️  No email address provided, skipping email notification");
    }

    // ================= SUCCESS RESPONSE =================
    console.log("\n========================================");
    console.log("✅ SUCCESS: COMPLAINT SUBMITTED");
    console.log("========================================");
    console.log(`CRN: ${crn}`);
    console.log(`Email Sent: ${emailSent}`);
    console.log(`Timestamp: ${new Date().toISOString()}`);

    return res.status(201).json({
      success: true,
      message: "Complaint submitted successfully",
      crn: crn,
      emailSent: emailSent,
      emailNotification: {
        attempted: Boolean(emailAddress),
        sent: emailSent,
        to: emailAddress,
        message: emailResult?.message || (emailAddress ? 'Unknown email status' : 'No email provided')
      },
      data: {
        crn: crn,
        documentId: savedComplaint._id,
        status: savedComplaint.status,
        emailSent: emailSent
      }
    });

  } catch (error) {
    // ================= ERROR HANDLING =================
    console.log("\n========================================");
    console.log("❌ ERROR OCCURRED");
    console.log("========================================");
    console.log(`Error Name: ${error.name}`);
    console.log(`Error Message: ${error.message}`);
    console.log(`Error Stack: ${error.stack}`);

    // Handle Mongoose validation errors
    if (error.name === 'ValidationError') {
      const messages = Object.entries(error.errors).map(
        ([field, err]) => `${field}: ${err.message}`
      );
      console.log("🔴 MongoDB Validation Errors:");
      messages.forEach(msg => console.log(`   - ${msg}`));
      
      return res.status(400).json({
        success: false,
        message: "MongoDB validation failed",
        errors: messages,
        details: error.errors
      });
    }

    // Handle duplicate key error
    if (error.code === 11000) {
      console.log("🔴 Duplicate key error");
      return res.status(400).json({
        success: false,
        message: "Duplicate entry - this record may already exist",
        error: error.message
      });
    }

    // Handle CastError
    if (error.name === 'CastError') {
      console.log("🔴 Cast error - invalid data format");
      return res.status(400).json({
        success: false,
        message: "Invalid data format",
        error: error.message
      });
    }

    // Generic error
    console.log("🔴 Unexpected error");
    return res.status(500).json({
      success: false,
      message: "Failed to submit complaint",
      error: error.message
    });
  }
});

// ============= RESEND EMAIL ENDPOINT =============
router.post("/resend-email", async (req, res) => {
  try {
    const { crn, email } = req.body;

    console.log("\n========================================");
    console.log("📧 RESEND EMAIL REQUEST");
    console.log("========================================");
    console.log(`CRN: ${crn}`);
    console.log(`Email: ${email}`);

    if (!crn || !email) {
      return res.status(400).json({
        success: false,
        message: "CRN and email are required"
      });
    }

    // Find complaint
    const complaint = await Complaint.findOne({ crn });
    if (!complaint) {
      return res.status(404).json({
        success: false,
        message: "Complaint not found"
      });
    }

    // Resend email
    const emailResult = await sendComplaintConfirmationEmail(
      email,
      crn,
      complaint.fullName || "Valued Customer"
    );

    if (emailResult.success) {
      console.log(`✅ Email resent successfully to ${email}`);
      return res.status(200).json({
        success: true,
        message: "Email sent successfully",
        data: {
          crn: crn,
          email: email,
          messageId: emailResult.messageId
        }
      });
    } else {
      console.log(`❌ Failed to resend email: ${emailResult.message}`);
      return res.status(500).json({
        success: false,
        message: emailResult.message
      });
    }

  } catch (error) {
    console.error("❌ Resend email error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to resend email",
      error: error.message
    });
  }
});

// ============= ADMIN ROUTES =============

// ✅ GET: Admin Dashboard Statistics (LIVE queries)
// ✅ GET: Advanced Filtering Endpoint (Dynamic)
router.get('/admin/filter', async (req, res) => {
  try {
    const { filterType = 'all', dateFrom, dateTo, page = 1, limit = 10 } = req.query;
    
    // Build dynamic filter based on filterType
    let filter = {};
    const now = new Date();
    
    switch(filterType) {
      case 'today': {
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const todayEnd = new Date();
        todayEnd.setHours(23, 59, 59, 999);
        filter.submittedAt = { $gte: todayStart, $lt: todayEnd };
        break;
      }
      case 'week': {
        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);
        filter.submittedAt = { $gte: weekAgo };
        break;
      }
      case 'month': {
        const monthAgo = new Date();
        monthAgo.setMonth(monthAgo.getMonth() - 1);
        filter.submittedAt = { $gte: monthAgo };
        break;
      }
      case 'anonymous': {
        filter.submissionType = 'Anonymous';
        break;
      }
      case 'named': {
        filter.submissionType = 'Named';
        break;
      }
      case 'escalated': {
        filter.escalateToCIABOC = true;
        break;
      }
      case 'pending': {
        filter.status = { $in: ['Submitted', 'Under Review'] };
        break;
      }
      case 'resolved': {
        filter.status = 'Closed';
        break;
      }
      case 'custom': {
        const from = parseDateInput(dateFrom);
        const to = parseDateInput(dateTo, true);

        if (from) {
          filter.submittedAt = { $gte: from };
        }
        if (to) {
          filter.submittedAt = { ...filter.submittedAt, $lt: to };
        }
        break;
      }
      // 'all' is default, no filter added
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const total = await Complaint.countDocuments(filter);
    const complaints = await Complaint.find(filter)
      .sort({ submittedAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    // Calculate stats for this filtered set
    const byStatus = await Complaint.aggregate([
      { $match: filter },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);

    const byCategory = await Complaint.aggregate([
      { $match: filter },
      { $group: { _id: '$complaintCategory', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 }
    ]);

    const submissionTypeCount = await Complaint.aggregate([
      { $match: filter },
      { $group: { _id: '$submissionType', count: { $sum: 1 } } }
    ]);

    // Prepare complaints per day for last 7 days
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const complaintsPerDay = await Complaint.aggregate([
      {
        $match: {
          ...filter,
          submittedAt: { $gte: sevenDaysAgo }
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$submittedAt' } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Calculate additional stats for the filtered set
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrowStart = new Date(today);
    tomorrowStart.setDate(tomorrowStart.getDate() + 1);
    const complaintsToday = await Complaint.countDocuments({ ...filter, submittedAt: { $gte: today, $lt: tomorrowStart } });

    // Complaints this week (within filtered set)
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const complaintsWeek = await Complaint.countDocuments({ ...filter, submittedAt: { $gte: weekAgo } });

    // Count by submission type
    const namedCount = await Complaint.countDocuments({ ...filter, submissionType: 'Named' });
    const anonymousCount = await Complaint.countDocuments({ ...filter, submissionType: 'Anonymous' });

    // Escalated cases
    const escalatedCount = await Complaint.countDocuments({ ...filter, escalateToCIABOC: true });

    res.status(200).json({
      success: true,
      filterType,
      data: {
        complaints,
        stats: {
          total,
          complaintsToday,
          complaintsWeek,
          anonymousCount,
          namedCount,
          escalatedCount,
          byStatus,
          byCategory,
          submissionTypeCount,
          complaintsPerDay
        },
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          pages: Math.ceil(total / parseInt(limit)),
          total
        }
      }
    });
  } catch (err) {
    console.error('Filter error:', err);
    res.status(500).json({
      success: false,
      message: 'Error applying filter',
      error: err.message
    });
  }
});

// ✅ GET: Generate PDF Report
router.get('/admin/report/pdf', async (req, res) => {
  try {
    const { filterType = 'all', dateFrom, dateTo } = req.query;
    
    // Build dynamic filter based on filterType (same as in filter endpoint)
    let filter = {};
    const now = new Date();
    
    switch(filterType) {
      case 'today': {
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const todayEnd = new Date();
        todayEnd.setHours(23, 59, 59, 999);
        filter.submittedAt = { $gte: todayStart, $lt: todayEnd };
        break;
      }
      case 'week': {
        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);
        filter.submittedAt = { $gte: weekAgo };
        break;
      }
      case 'month': {
        const monthAgo = new Date();
        monthAgo.setMonth(monthAgo.getMonth() - 1);
        filter.submittedAt = { $gte: monthAgo };
        break;
      }
      case 'anonymous': {
        filter.submissionType = 'Anonymous';
        break;
      }
      case 'named': {
        filter.submissionType = 'Named';
        break;
      }
      case 'escalated': {
        filter.escalateToCIABOC = true;
        break;
      }
      case 'custom': {
        const from = parseDateInput(dateFrom);
        const to = parseDateInput(dateTo, true);

        if (from) {
          filter.submittedAt = { $gte: from };
        }
        if (to) {
          filter.submittedAt = { ...filter.submittedAt, $lt: to };
        }
        break;
      }
      // 'all' is default, no filter added
    }

    // Fetch filtered complaints
    const complaints = await Complaint.find(filter).sort({ submittedAt: -1 });
    
    // Calculate stats
    const totalComplaints = complaints.length;
    const anonymousCount = complaints.filter(c => c.submissionType === 'Anonymous').length;
    const namedCount = complaints.filter(c => c.submissionType === 'Named').length;
    const escalatedCount = complaints.filter(c => c.escalateToCIABOC === true).length;
    
    // Status breakdown
    const statusCounts = {};
    complaints.forEach(c => {
      statusCounts[c.status] = (statusCounts[c.status] || 0) + 1;
    });
    
    // Category breakdown
    const categoryCounts = {};
    complaints.forEach(c => {
      categoryCounts[c.complaintCategory] = (categoryCounts[c.complaintCategory] || 0) + 1;
    });
    
    // Create PDF document
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    
    // Set response headers
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=complaint-report-${new Date().toISOString().slice(0,10)}.pdf`);
    
    // Pipe PDF to response
    doc.pipe(res);
    
    // Add content to PDF
    doc.fontSize(20).text('SLT Complaint & Concern Reporting System', { align: 'center' });
    doc.moveDown();
    
    // Report title based on filter
    let reportTitle = 'Complaint Report';
    switch(filterType) {
      case 'today': reportTitle = 'Daily Complaint Report'; break;
      case 'week': reportTitle = 'Weekly Complaint Report'; break;
      case 'month': reportTitle = 'Monthly Complaint Report'; break;
      case 'anonymous': reportTitle = 'Anonymous Complaints Report'; break;
      case 'named': reportTitle = 'Named Complaints Report'; break;
      case 'escalated': reportTitle = 'Escalated Complaints Report'; break;
      default: reportTitle = 'Complaint Report';
    }
    
    doc.fontSize(16).text(reportTitle, { align: 'center' });
    doc.moveDown();
    
    // Date range info
    if (dateFrom || dateTo) {
      doc.fontSize(10).text(`Period: ${dateFrom || 'Beginning'} to ${dateTo || 'Present'}`, { align: 'center' });
      doc.moveDown();
    }
    
    // Summary section
    doc.fontSize(14).text('Summary', { underline: true });
    doc.moveDown();
    doc.fontSize(12).text(`Total Complaints: ${totalComplaints}`);
    doc.text(`Anonymous Complaints: ${anonymousCount}`);
    doc.text(`Named Complaints: ${namedCount}`);
    doc.text(`Escalated Complaints: ${escalatedCount}`);
    doc.moveDown();
    
    // Status breakdown
    doc.fontSize(12).text('Status Breakdown:', { underline: true });
    doc.moveDown();
    Object.entries(statusCounts).forEach(([status, count]) => {
      doc.text(`  ${status}: ${count}`);
    });
    doc.moveDown();
    
    // Category breakdown (top 5)
    doc.fontSize(12).text('Top Categories:', { underline: true });
    doc.moveDown();
    const sortedCategories = Object.entries(categoryCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5);
    sortedCategories.forEach(([category, count]) => {
      doc.text(`  ${category}: ${count}`);
    });
    doc.moveDown();
    
    // Details table header
    doc.fontSize(12).text('Complaint Details:', { underline: true });
    doc.moveDown();
    
    // Table headers
    const tableTop = doc.y;
    const columns = [
      { x: 50, width: 80, label: 'CRN' },
      { x: 130, width: 180, label: 'Description' },
      { x: 320, width: 120, label: 'Category' },
      { x: 450, width: 80, label: 'Status' },
      { x: 535, width: 80, label: 'Date' }
    ];

    doc.fontSize(10);
    columns.forEach((column) => {
      doc.text(column.label, column.x, tableTop, { width: column.width, align: 'left' });
    });

    let yPosition = tableTop + 18;
    doc.fontSize(9);
    complaints.slice(0, 50).forEach((complaint) => {
      if (yPosition > 760) {
        doc.addPage();
        yPosition = 50;
      }

      const cells = [
        complaint.crn || 'N/A',
        complaint.description || 'No description provided',
        complaint.complaintCategory || 'Uncategorized',
        complaint.status || 'Pending',
        new Date(complaint.submittedAt).toLocaleDateString('en-GB')
      ];

      let rowHeight = 14;
      cells.forEach((cell, index) => {
        const column = columns[index];
        doc.y = yPosition;
        doc.text(String(cell), column.x, yPosition, {
          width: column.width,
          align: 'left',
          lineGap: 2
        });
        rowHeight = Math.max(rowHeight, doc.y - yPosition + 4);
        doc.y = yPosition;
      });

      yPosition += rowHeight;
    });

    // Finalize PDF
    doc.end();
    
  } catch (err) {
    console.error('PDF report generation error:', err);
    res.status(500).json({
      success: false,
      message: 'Error generating PDF report',
      error: err.message
    });
  }
});

router.get('/admin/stats', async (req, res) => {
  try {
    const token = req.headers.authorization;
    if (!token) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    // Calculate dynamic statistics from live database
    const totalComplaints = await Complaint.countDocuments();
    
    // Complaints submitted today
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrowStart = new Date(today);
    tomorrowStart.setDate(tomorrowStart.getDate() + 1);
    const complaintsToday = await Complaint.countDocuments({
      submittedAt: { $gte: today, $lt: tomorrowStart }
    });

    // Complaints this week
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const complaintsWeek = await Complaint.countDocuments({
      submittedAt: { $gte: weekAgo }
    });

    // Count by submission type
    const namedCount = await Complaint.countDocuments({ submissionType: 'Named' });
    const anonymousCount = await Complaint.countDocuments({ submissionType: 'Anonymous' });

    // Escalated cases
    const escalatedCount = await Complaint.countDocuments({ escalateToCIABOC: true });

    // Breakdown by status
    const byStatus = await Complaint.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    // Top categories
    const topCategories = await Complaint.aggregate([
      {
        $group: {
          _id: '$complaintCategory',
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } },
      { $limit: 5 }
    ]);

    res.status(200).json({
      success: true,
      data: {
        totalComplaints,
        complaintsToday,
        complaintsWeek,
        namedCount,
        anonymousCount,
        escalatedCount,
        byStatus,
        topCategories
      }
    });
  } catch (err) {
    console.error('Stats error:', err);
    res.status(500).json({ success: false, message: 'Error fetching statistics', error: err.message });
  }
});

// ✅ GET: Admin Complaint List with Pagination & Filtering
router.get('/admin/list', async (req, res) => {
  try {
    const token = req.headers.authorization;
    if (!token) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    // Build filter
    const filter = {};
    if (req.query.search) {
      filter.$or = [
        { crn: { $regex: req.query.search, $options: 'i' } },
        { fullName: { $regex: req.query.search, $options: 'i' } }
      ];
    }
    if (req.query.status) filter.status = req.query.status;
    if (req.query.category) filter.complaintCategory = req.query.category;
    if (req.query.submissionType) filter.submissionType = req.query.submissionType;

    // Fetch total count and paginated data
    const total = await Complaint.countDocuments(filter);
    const complaints = await Complaint.find(filter)
      .sort({ submittedAt: -1 })
      .skip(skip)
      .limit(limit);

    res.status(200).json({
      success: true,
      data: complaints,
      currentPage: page,
      pages: Math.ceil(total / limit),
      total
    });
  } catch (err) {
    console.error('List error:', err);
    res.status(500).json({ success: false, message: 'Error fetching complaints', error: err.message });
  }
});

// ✅ GET: Get Single Complaint Detail by ID
router.get('/admin/:id', async (req, res) => {
  try {
    const token = req.headers.authorization;
    if (!token) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    res.status(200).json({ success: true, data: complaint });
  } catch (err) {
    console.error('Detail error:', err);
    res.status(500).json({ success: false, message: 'Error fetching complaint', error: err.message });
  }
});

// ✅ PUT: Update Complaint Status & Add Internal Notes
router.put('/admin/:id/status', async (req, res) => {
   try {
     const token = req.headers.authorization;
     if (!token) {
       return res.status(401).json({ success: false, message: 'Unauthorized' });
     }

     const { status, internalNotes } = req.body;

     const complaint = await Complaint.findByIdAndUpdate(
       req.params.id,
       {
         status,
         internalNotes,
         updatedAt: new Date()
       },
       { new: true }
     );

     if (!complaint) {
       return res.status(404).json({ success: false, message: 'Complaint not found' });
     }

     res.status(200).json({ success: true, data: complaint });
   } catch (err) {
     console.error('Update error:', err);
     res.status(500).json({ success: false, message: 'Error updating complaint', error: err.message });
   }
 });

// ✅ GET: Public Complaint Tracking by CRN (No authentication required)
router.get('/track/:crn', async (req, res) => {
   try {
     const { crn } = req.params;

     // Trim and validate CRN
     const trimmedCrn = crn ? crn.trim().toUpperCase() : '';

     // Validate CRN format
     if (!trimmedCrn || !trimmedCrn.match(/^IAU-\d{4}-\d{6}$/)) {
       return res.status(400).json({ 
         success: false, 
         message: 'Invalid CRN format. Expected format: IAU-YYYY-NNNNNN' 
       });
     }

     // Find complaint by CRN (case-insensitive search)
     const complaint = await Complaint.findOne({ 
       crn: { $regex: `^${trimmedCrn}$`, $options: 'i' } 
     });
     
     if (!complaint) {
       return res.status(404).json({ 
         success: false, 
         message: 'Complaint not found. Please verify the CRN and try again.' 
       });
     }

     // Return professional complaint tracking data
     res.status(200).json({
       success: true,
       data: {
         // Core tracking info
         crn: complaint.crn,
         status: complaint.status,
         
         // Complaint details
         complaintCategory: complaint.complaintCategory,
         description: complaint.description,
         location: complaint.location,
         frequency: complaint.frequency,
         dateOfIncident: complaint.dateOfIncident,
         
         // Submission info
         submissionType: complaint.submissionType,
         submittedAt: complaint.submittedAt,
         updatedAt: complaint.updatedAt,
         
         // Optional: Timeline data
         internalNotes: complaint.submissionType === 'Anonymous' ? null : complaint.internalNotes
       }
     });
   } catch (err) {
     console.error('Track error:', err);
     res.status(500).json({ 
       success: false, 
       message: 'Error tracking complaint', 
       error: process.env.NODE_ENV === 'development' ? err.message : 'An error occurred'
     });
   }
 });

module.exports = router;