const mongoose = require('mongoose');
const Admin = require('./models/Admin');
require('dotenv').config();

async function createUsers() {
  try {
    // Try Atlas first, then fall back to local MongoDB
    let mongoURI = process.env.MONGODB_URI;

    console.log('Attempting to connect to MongoDB...');

    try {
      await mongoose.connect(mongoURI, { serverSelectionTimeoutMS: 5000 });
    } catch (atlasError) {
      console.log('Atlas connection failed, trying local MongoDB...');
      mongoURI = 'mongodb://localhost:27017/complaint_portal';
      await mongoose.connect(mongoURI);
    }

    console.log('✓ MongoDB connected successfully');

    // ── Admin user ───────────────────────────────────────────────
    const adminEmail = 'admin@sltmobitel.com';
    let admin = await Admin.findOne({ email: adminEmail });
    if (!admin) {
      admin = await Admin.create({
        name: 'System Administrator',
        email: adminEmail,
        password: 'slt123456',
        role: 'Admin',
        department: 'IAU',
        isActive: true
      });
      console.log('\n✓ Admin user created');
    } else {
      console.log('\n✓ Admin user already exists — skipping');
    }
    console.log('  Email:    admin@sltmobitel.com');
    console.log('  Password: slt123456');
    console.log('  Role:     Admin\n');

    // ── Normal user ───────────────────────────────────────────────
    const userEmail = 'user@gmail.com';
    let user = await Admin.findOne({ email: userEmail });
    if (!user) {
      user = await Admin.create({
        name: 'Normal User',
        email: userEmail,
        password: 'sltuser123456',
        role: 'User',
        department: 'General',
        isActive: true
      });
      console.log('✓ Normal user created');
    } else {
      console.log('✓ Normal user already exists — skipping');
    }
    console.log('  Email:    user@gmail.com');
    console.log('  Password: sltuser123456');
    console.log('  Role:     User\n');

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('Error creating users:', error.message);
    process.exit(1);
  }
}

createUsers();
