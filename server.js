const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config({ path: '../server/.env' });

console.log('MongoDB URI from env:', process.env.MONGODB_URI ? 'SET' : 'NOT SET');
if (process.env.MONGODB_URI) {
  console.log('URI starts with:', process.env.MONGODB_URI.substring(0, 20) + '...');
}

const { verifyEmailTransporter } = require('./utils/emailService');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Database Connection
let dbConnected = false;

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    console.log('✓ MongoDB connected successfully');
    console.log('DB Name:', mongoose.connection.name);
    dbConnected = true;

  } catch (error) {
    console.error('✗ MongoDB connection failed:', error.message);
    process.exit(1); // 👈 IMPORTANT: STOP SERVER if DB fails
  }
};

// Basic route to test server
app.get('/', (req, res) => {
  console.log('Route / accessed, dbConnected:', dbConnected); // Debug log
  res.json({
    message: 'Welcome to Complaint Portal API',
    status: 'Server is running successfully',
    version: '1.0.0',
    database: dbConnected ? 'Connected' : 'Not Connected - Please configure MongoDB'
  });
});

// Import and use routes
const complaintRoutes = require('./routes/complaints');
const adminRoutes = require('./routes/admin');
app.use('/api/complaints', complaintRoutes);
app.use('/api/admin', adminRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

// Start server
const PORT = process.env.PORT || 5000;
connectDB().then(async () => {
  await verifyEmailTransporter();

  app.listen(PORT, () => {
    console.log(`✓ Server running on port ${PORT}`);
    console.log(`✓ Access the server at http://localhost:${PORT}`);
  });
});



module.exports = app;
