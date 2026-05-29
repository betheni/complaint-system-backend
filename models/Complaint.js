const mongoose = require('mongoose');

// ========== SUB-SCHEMA FOR SUBJECTS ==========
const subjectSchema = new mongoose.Schema({
  name: { type: String, trim: true, default: null },
  role: { type: String, trim: true, default: null },          // frontend "designation"
  organisation: { type: String, trim: true, default: null }, 
  relationship: { type: String, trim: true, default: null }
});

// ========== MAIN COMPLAINT SCHEMA ==========
const complaintSchema = new mongoose.Schema({
  // ============= SECTION 1: REPORTER INFORMATION =============
  submissionType: {
    type: String,
    enum: ['Named', 'Anonymous'],
    required: [true, 'Submission type is required']
  },
  
  reporterCategory: {
    type: String,
    enum: [
      'Employee — SLT',
      'Employee — Mobitel',
      'Employee — SLTS',
      'Vendor',
      'Supplier',
      'Contractor',
      'Customer',
      'Shareholder',
      'Investor',
      'General Public',
      'Other'
    ],
    required: [true, 'Reporter category is required']
  },

  // Reporter personal details (disabled for anonymous)
  fullName: { type: String, trim: true, default: null },
  employeeId: { type: String, trim: true, default: null },
  division: { type: String, trim: true, default: null },
  designation: { type: String, trim: true, default: null },

  email: {
    type: String,
    lowercase: true,
    trim: true,
    match: [/^[\w-\.]+@([\w-]+\.)+[\w-]{2,4}$/, 'Please provide valid email'],
    default: null
  },

  telephone: { type: String, trim: true, default: null },

  preferredContactMethod: {
    type: String,
    enum: ['Email', 'Phone', 'No contact preferred'],
    default: 'No Contact'
  },

  // ============= SECTION 2: COMPLAINT DETAILS =============
  complaintCategory: {
    type: String,
    required: [true, 'Complaint category is required'],
    trim: true
  },

  dateOfIncident: {
    type: Date,
    required: [true, 'Date of incident is required']
  },

  location: {
    type: String,
    required: [true, 'Location is required'],
    trim: true
  },

  frequency: {
    type: String,
    enum: ['One-time incident', 'Repeated – periodic', 'Ongoing – continuous', 'Unknown'],
    required: [true, 'Frequency is required']
  },

  description: {
    type: String,
    required: [true, 'Description is required'],
    minlength: [50, 'Description must be at least 50 characters'],
    trim: true
  },

  awarenessSource: {
    type: String,
    enum: ['Direct witness', 'Informed by another party', 'Discovered through documents or records', 'Other'],
    required: [true, 'Awareness source is required'],
    trim: true
  },

  previouslyReported: {
    type: String,
    enum: ['Yes', 'No'],
    required: [true, 'Please indicate if previously reported']
  },

  previousOutcome: {
    type: String,
    trim: true,
    default: null
  },

  // ============= SECTION 3: SUBJECT INFORMATION =============
  subjects: [subjectSchema],

  involvesSeniorManagement: {
    type: String,
    enum: ['Yes', 'No', 'Unsure'],
    required: [true, 'Please indicate if senior management is involved']
  },

  seniorPersonnelNames: {
    type: String,
    trim: true,
    default: null
  },

  escalateToCIABOC: {
    type: Boolean,
    default: false
  },

  // ============= SECTION 4: SUPPORTING EVIDENCE =============
  evidenceAvailable: {
    type: String,
    enum: ['Yes', 'No'],
    required: [true, 'Please indicate if evidence is available']
  },

  evidenceType: {
    type: [String],
    default: []
  },

  attachments: [{
    originalFileName: String,
    storagePath: String,
    fileSize: Number,
    fileType: String,
    uploadedAt: { type: Date, default: Date.now }
  }],

  witnessNames: {
    type: String,
    trim: true,
    default: null
  },

  additionalEvidenceInfo: {
    type: String,
    trim: true,
    default: null
  },

  // ============= SECTION 5: DECLARATION =============
  declarationConfirmed: {
    type: Boolean,
    required: [true, 'Declaration confirmation is required']
  },

  monitoringLoggingAccepted: {
    type: Boolean,
    required: [true, 'Acceptance of monitoring and logging is required']
  },

  captchaToken: {
    type: String,
    default: null
  },

  // ============= SYSTEM-GENERATED FIELDS =============
  crn: {
    type: String,
    unique: true,
    sparse: true,
    match: [/^IAU-\d{4}-\d{6}$/, 'Please provide a valid CRN in format IAU-YYYY-NNNNNN']
  },

  status: {
    type: String,
    enum: ['Submitted', 'Under Review', 'Investigation', 'Closed'],
    default: 'Submitted'
  },

  internalNotes: {
    type: String,
    default: null
  },

  submittedAt: {
    type: Date,
    default: Date.now
  },

  updatedAt: {
    type: Date,
    default: Date.now
  },

  scheduledDeletionDate: {
    type: Date,
    default: function() {
      const date = new Date();
      date.setFullYear(date.getFullYear() + 7);
      return date;
    }
  },

  submissionIpAddress: {
    type: String,
    default: null
  }
}, { timestamps: { createdAt: false, updatedAt: false } });

// ========== MIDDLEWARE ==========
complaintSchema.pre('save', function() {
  this.updatedAt = Date.now();
  if (this.involvesSeniorManagement === 'Yes') {
    this.escalateToCIABOC = true;
  }
});

// ========== INDEXES ==========
complaintSchema.index({ submissionType: 1 });
complaintSchema.index({ submittedAt: -1 });
complaintSchema.index({ escalateToCIABOC: 1 });
complaintSchema.index({ status: 1 });

module.exports = mongoose.model('Complaint', complaintSchema);