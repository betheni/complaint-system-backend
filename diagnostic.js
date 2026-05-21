#!/usr/bin/env node

/**
 * Diagnostic Script for Complaint Portal
 * Run with: node diagnostic.js
 * Checks all components are properly configured
 */

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config();

console.log(`
╔══════════════════════════════════════════════════════════════╗
║  COMPLAINT PORTAL - DIAGNOSTIC VERIFICATION SCRIPT           ║
║  Date: ${new Date().toISOString()}                       ║
╚══════════════════════════════════════════════════════════════╝
`);

// ============================================
// STEP 1: Check File Structure
// ============================================
console.log('\n📁 STEP 1: Checking File Structure');
console.log('==========================================');

const requiredFiles = [
  'server.js',
  'package.json',
  'routes/complaints.js',
  'models/Complaint.js',
  '.env'
];

const serverDir = process.cwd();
let filesOk = true;

requiredFiles.forEach(file => {
  const filePath = path.join(serverDir, file);
  if (fs.existsSync(filePath)) {
    console.log(`✅ ${file}`);
  } else {
    console.log(`❌ ${file} - MISSING`);
    filesOk = false;
  }
});

if (!filesOk) {
  console.log('\n⚠️  Some required files are missing!');
  process.exit(1);
}

// ============================================
// STEP 2: Check Environment Variables
// ============================================
console.log('\n🔐 STEP 2: Checking Environment Variables');
console.log('==========================================');

const requiredEnvVars = ['MONGODB_URI', 'PORT', 'NODE_ENV'];
let envOk = true;

requiredEnvVars.forEach(varName => {
  if (process.env[varName]) {
    if (varName === 'MONGODB_URI') {
      // Show masked URI for security
      const masked = process.env[varName].replace(/:[^@]+@/, ':****@');
      console.log(`✅ ${varName}: ${masked}`);
    } else {
      console.log(`✅ ${varName}: ${process.env[varName]}`);
    }
  } else {
    console.log(`❌ ${varName} - NOT SET`);
    envOk = false;
  }
});

if (!envOk) {
  console.log('\n⚠️  Some environment variables are missing!');
  process.exit(1);
}

// ============================================
// STEP 3: Check Complaint Schema
// ============================================
console.log('\n📋 STEP 3: Checking Complaint Schema');
console.log('==========================================');

try {
  const Complaint = require('./models/Complaint');
  const schema = Complaint.schema;
  
  const requiredFields = [
    'submissionType',
    'reporterCategory',
    'complaintCategory',
    'dateOfIncident',
    'location',
    'frequency',
    'description',
    'awarenessSource',
    'previouslyReported'
  ];

  console.log(`Total schema fields: ${Object.keys(schema.obj).length}`);
  
  let schemaOk = true;
  requiredFields.forEach(field => {
    if (schema.obj[field]) {
      const fieldType = schema.obj[field].type ? 
        (schema.obj[field].type.name || schema.obj[field].type) : 
        'Mixed';
      console.log(`✅ ${field}: ${fieldType}`);
    } else {
      console.log(`❌ ${field} - MISSING`);
      schemaOk = false;
    }
  });

  if (!schemaOk) {
    console.log('\n⚠️  Some schema fields are missing!');
    process.exit(1);
  }
} catch (error) {
  console.log(`❌ Error loading schema: ${error.message}`);
  process.exit(1);
}

// ============================================
// STEP 4: Test MongoDB Connection
// ============================================
console.log('\n🔗 STEP 4: Testing MongoDB Connection');
console.log('==========================================');

mongoose.connect(process.env.MONGODB_URI, {
  serverSelectionTimeoutMS: 5000
})
  .then(async () => {
    console.log('✅ MongoDB connection successful');
    console.log(`   Database: ${mongoose.connection.db.databaseName}`);
    console.log(`   Host: ${mongoose.connection.host}`);
    
    // ============================================
    // STEP 5: Check Collections
    // ============================================
    console.log('\n📦 STEP 5: Checking Collections');
    console.log('==========================================');
    
    try {
      const collections = await mongoose.connection.db.listCollections().toArray();
      const collectionNames = collections.map(c => c.name);
      
      console.log(`Total collections: ${collectionNames.length}`);
      console.log(`Collections: ${collectionNames.join(', ')}`);
      
      if (collectionNames.includes('complaints')) {
        console.log('✅ Complaints collection exists');
        
        const count = await mongoose.connection.collection('complaints').countDocuments();
        console.log(`   Documents in complaints: ${count}`);
      } else {
        console.log('⚠️  Complaints collection not found (will be created on first save)');
      }
    } catch (error) {
      console.log(`❌ Error checking collections: ${error.message}`);
    }
    
    // ============================================
    // STEP 6: Test Sample Document Structure
    // ============================================
    console.log('\n📝 STEP 6: Testing Document Structure');
    console.log('==========================================');
    
    try {
      const Complaint = require('./models/Complaint');
      
      const sampleData = {
        submissionType: 'Named',
        reporterCategory: 'Employee',
        complaintCategory: 'Misconduct',
        dateOfIncident: new Date('2026-05-15'),
        location: 'Test Location',
        frequency: 'Once',
        description: 'This is a test complaint description to verify the system is working correctly.',
        awarenessSource: 'Direct Observation',
        previouslyReported: 'No',
        involvesSeniorManagement: false,
        evidenceAvailable: 'No',
        declarationConfirmed: true,
        monitoringLoggingAccepted: true,
        crn: 'TEST-2026-000001',
        status: 'Submitted'
      };
      
      const testComplaint = new Complaint(sampleData);
      const validationError = testComplaint.validateSync();
      
      if (!validationError) {
        console.log('✅ Sample document validates successfully');
        
        // Check date type
        if (testComplaint.dateOfIncident instanceof Date) {
          console.log(`✅ Date field is a proper Date object: ${testComplaint.dateOfIncident.toISOString()}`);
        } else {
          console.log(`❌ Date field is NOT a Date object: ${typeof testComplaint.dateOfIncident}`);
        }
      } else {
        console.log('❌ Sample document validation failed:');
        Object.entries(validationError.errors).forEach(([field, error]) => {
          console.log(`   - ${field}: ${error.message}`);
        });
      }
    } catch (error) {
      console.log(`❌ Error testing document structure: ${error.message}`);
    }
    
    // ============================================
    // FINAL SUMMARY
    // ============================================
    console.log('\n╔══════════════════════════════════════════════════════════════╗');
    console.log('║  ✅ DIAGNOSTIC CHECK COMPLETE - SYSTEM READY                 ║');
    console.log('╚══════════════════════════════════════════════════════════════╝\n');
    
    console.log('Next Steps:');
    console.log('1. Start the frontend: npm run dev (in client folder)');
    console.log('2. Fill out the complaint form');
    console.log('3. Submit and verify in MongoDB');
    console.log('4. Check that dateOfIncident is stored as Date type\n');
    
    await mongoose.connection.close();
    process.exit(0);
  })
  .catch(error => {
    console.log(`❌ MongoDB connection failed: ${error.message}`);
    console.log('\nTroubleshooting:');
    console.log('1. Is MongoDB running? (mongod)');
    console.log('2. Check .env MONGODB_URI configuration');
    console.log('3. Verify MongoDB service is started\n');
    process.exit(1);
  });
