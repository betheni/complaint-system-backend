const mongoose = require('mongoose');

const complaintSchema = new mongoose.Schema({
  // ============= SECTION 1: REPORTER INFORMATION =============
  submissionType: {
    type: String,
    enum: ['Named', 'Anonymous'],
    required: [true, 'Submission type is required']
  },
  
  reporterCategory: {
    type: String,
    enum: ['Employee', 'Vendor', 'Supplier', 'Contractor', 'Customer', 'Shareholder', 'Investor', 'Public', 'Other'],
    required: [true, 'Reporter category is required']
  },

  // Reporter personal details (disabled for anonymous)
  fullName: {
    type: String,
    trim: true,
    default: null
  },

  employeeId: {
    type: String,
    trim: true,
    default: null
  },

  division: {
    type: String,
    trim: true,
    default: null
  },

  designation: {
    type: String,
    trim: true,
    default: null
  },

  email: {
    type: String,
    lowercase: true,
    trim: true,
    match: [/^[\w-\.]+@([\w-]+\.)+[\w-]{2,4}$/, 'Please provide valid email'],
    default: null
  },

  telephone: {
    type: String,
    trim: true,
    default: null
  },

  preferredContactMethod: {
    type: String,
    enum: ['Email', 'Telephone', 'No Contact'],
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
    enum: ['Once', 'Twice', 'Multiple times', 'Ongoing'],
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
    default: null // Required only if previouslyReported = 'Yes'
  },

  // ============= SECTION 3: SUBJECT INFORMATION =============
  subjects: [{
    name: {
      type: String,
      trim: true,
      default: null
    },
    role: {
      type: String,
      trim: true,
      default: null
    },
    organisation: {
      type: String,
      trim: true,
      default: null
    },
    relationship: {
      type: String,
      trim: true,
      default: null
    }
  }],

  involvesSeniorManagement: {
    type: Boolean,
    required: [true, 'Please indicate if senior management is involved']
  },

  seniorPersonnelNames: {
    type: String,
    trim: true,
    default: null // Required only if involvesSeniorManagement = true
  },

  // System flag for CIABOC escalation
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
    uploadedAt: {
      type: Date,
      default: Date.now
    }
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
  // CRN (Complaint Reference Number) - Format: IAU-YYYY-NNNNNN
  crn: {
    type: String,
    unique: true,
    sparse: true
  },

  // Status tracking
  status: {
    type: String,
    enum: ['Submitted', 'Under Review', 'Investigation', 'Closed'],
    default: 'Submitted'
  },

  internalNotes: {
    type: String,
    default: null
  },

  // Timestamps
submittedAt: {
  type: Date,
  default: Date.now
},

  updatedAt: {
    type: Date,
    default: Date.now
  },

  // Data retention tracking (7-year retention policy)
  scheduledDeletionDate: {
    type: Date,
    default: function() {
      const date = new Date();
      date.setFullYear(date.getFullYear() + 7);
      return date;
    }
  },

  // IP address for audit trail (optional)
  submissionIpAddress: {
    type: String,
    default: null
  }
});

// Middleware: handle timestamps + CIABOC flag
complaintSchema.pre('save', function () {
  this.updatedAt = Date.now();

  if (this.involvesSeniorManagement === true) {
    this.escalateToCIABOC = true;
  }
});
// Index for common queries
complaintSchema.index({ submissionType: 1 });
complaintSchema.index({ submittedAt: -1 });
complaintSchema.index({ escalateToCIABOC: 1 });
complaintSchema.index({ status: 1 });

module.exports = mongoose.model('Complaint', complaintSchema);
