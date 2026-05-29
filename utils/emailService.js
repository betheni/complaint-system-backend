const nodemailer = require('nodemailer');

const EMAIL_DEFAULT_USER = 'bethenipieris2003@gmail.com';
const EMAIL_DEFAULT_PASSWORD = 'qswj wnch hbox vmta';

const emailConfigured = Boolean(
  process.env.EMAIL_SERVICE &&
  process.env.EMAIL_USER &&
  process.env.EMAIL_PASSWORD &&
  process.env.EMAIL_USER !== EMAIL_DEFAULT_USER &&
  process.env.EMAIL_PASSWORD !== EMAIL_DEFAULT_PASSWORD
);

const transporter = nodemailer.createTransport({
  service: process.env.EMAIL_SERVICE || 'gmail',
  auth: {
    user: process.env.EMAIL_USER || EMAIL_DEFAULT_USER,
    pass: process.env.EMAIL_PASSWORD || EMAIL_DEFAULT_PASSWORD,
  },
});

const verifyEmailTransporter = async () => {
  if (!emailConfigured) {
    console.warn('⚠️ Email service is not fully configured. Set EMAIL_SERVICE, EMAIL_USER, and EMAIL_PASSWORD in server/.env.');
    return {
      success: false,
      message: 'Email service not configured',
    };
  }

  try {
    console.log('🔍 Verifying email transporter settings...');
    await transporter.verify();
    console.log('✅ Email transporter verified successfully.');
    return { success: true, message: 'Email transporter verified' };
  } catch (error) {
    console.error('❌ Email transporter verification failed:', error.message);
    return {
      success: false,
      message: `Email transporter verification failed: ${error.message}`,
    };
  }
};

const sendComplaintConfirmationEmail = async (toEmail, crn, reporterName = 'Valued Customer') => {
  try {
    if (!emailConfigured) {
      const warnMessage = 'Email sending skipped because SMTP settings are not configured correctly.';
      console.warn(`⚠️ ${warnMessage}`);
      return { success: false, message: warnMessage, error: 'SMTP configuration missing or placeholder values' };
    }

    if (!toEmail || !toEmail.trim()) {
      return { success: false, message: 'No email address provided' };
    }

    const emailContent = {
      subject: `Complaint Confirmation - Reference Number: ${crn}`,
      html: `<p>Your complaint has been received. CRN: ${crn}</p>`,
      text: `Your complaint has been received. CRN: ${crn}`,
    };

    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: toEmail.trim(),
      subject: emailContent.subject,
      html: emailContent.html,
      text: emailContent.text,
    };

    const info = await transporter.sendMail(mailOptions);
    return { success: true, message: 'Email sent successfully', messageId: info.messageId };
  } catch (error) {
    console.error('❌ Email sending failed:', error.message);
    return { success: false, message: `Email sending failed: ${error.message}`, error: error.message };
  }
};

module.exports = {
  transporter,
  verifyEmailTransporter,
  sendComplaintConfirmationEmail,
};
