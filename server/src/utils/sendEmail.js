const nodemailer = require('nodemailer');

let testEmailObserver = null;

const setEmailTestObserver = (observer) => {
  testEmailObserver = typeof observer === 'function' ? observer : null;
};

const clearEmailTestObserver = () => {
  testEmailObserver = null;
};

const isSmtpConfigured = () =>
  Boolean(process.env.EMAIL_HOST && process.env.EMAIL_USER && process.env.EMAIL_PASSWORD);

const createTransporter = async () => {
  if (isSmtpConfigured()) {
    const port = Number(process.env.EMAIL_PORT) || 587;
    const secure =
      process.env.EMAIL_SECURE !== undefined
        ? String(process.env.EMAIL_SECURE).toLowerCase() === 'true'
        : port === 465;

    return nodemailer.createTransport({
      host: process.env.EMAIL_HOST,
      port,
      secure,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD,
      },
    });
  }

  // Avoid external network calls to smtp.ethereal.email during automated test runs
  if (
    process.env.NODE_ENV === 'test' ||
    process.env.NODE_TEST_CONTEXT ||
    process.env.EMAIL_DISABLE_ETHEREAL === 'true' ||
    testEmailObserver
  ) {
    return nodemailer.createTransport({ jsonTransport: true });
  }

  const testAccount = await nodemailer.createTestAccount();

  return nodemailer.createTransport({
    host: 'smtp.ethereal.email',
    port: 587,
    secure: false,
    auth: {
      user: testAccount.user,
      pass: testAccount.pass,
    },
  });
};

const sendEmail = async ({ to, subject, text, html }) => {
  const recipient = typeof to === 'string' ? to.trim() : '';
  if (!recipient) {
    return null;
  }

  const from = process.env.EMAIL_FROM || 'Wedora <noreply@wedora.local>';
  const mailPayload = {
    from,
    to: recipient,
    subject: subject || 'Wedora Notification',
    text,
    html,
  };

  if (testEmailObserver) {
    await testEmailObserver(mailPayload);
  }

  const transporter = await createTransporter();
  const info = await transporter.sendMail(mailPayload);

  if (!isSmtpConfigured() && process.env.NODE_ENV !== 'test' && !testEmailObserver) {
    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) {
      console.log('Email preview URL:', previewUrl);
    }
  }

  return info;
};

module.exports = {
  sendEmail,
  setEmailTestObserver,
  clearEmailTestObserver,
};
