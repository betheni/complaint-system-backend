/**
 * CRN Tracking API Test Script
 * Run this with: node test-crn-tracking.js
 */

const http = require('http');

// Test CRN - Replace with an actual CRN from your database
const TEST_CRN = 'IAU-2026-123456'; // Change this to a real CRN

console.log('🧪 Testing CRN Tracking API...\n');
console.log(`Testing CRN: ${TEST_CRN}`);
console.log(`Full URL: http://localhost:5000/api/complaints/track/${TEST_CRN}\n`);

const options = {
  hostname: 'localhost',
  port: 5000,
  path: `/api/complaints/track/${TEST_CRN}`,
  method: 'GET',
  headers: {
    'Content-Type': 'application/json'
  }
};

const req = http.request(options, (res) => {
  console.log(`Status Code: ${res.statusCode}\n`);
  
  let data = '';
  
  res.on('data', (chunk) => {
    data += chunk;
  });
  
  res.on('end', () => {
    try {
      // Check if response is HTML or JSON
      if (data.includes('<!DOCTYPE') || data.includes('<html')) {
        console.log('❌ ERROR: Server returned HTML instead of JSON');
        console.log('This means the route is not found or server crashed');
        console.log('\n📝 HTML Response:');
        console.log(data.substring(0, 200) + '...\n');
      } else {
        const parsedData = JSON.parse(data);
        console.log('✅ SUCCESS: JSON Response received\n');
        console.log('Response:');
        console.log(JSON.stringify(parsedData, null, 2));
      }
    } catch (err) {
      console.log('❌ ERROR: Could not parse response');
      console.log('Raw response:', data.substring(0, 100));
    }
  });
});

req.on('error', (err) => {
  console.log('❌ Connection Error:', err.message);
  console.log('\nMake sure:');
  console.log('1. Server is running on port 5000');
  console.log('2. Run: cd server && npm start');
  console.log('3. Database is connected');
});

req.end();

console.log('⏳ Waiting for response...\n');
