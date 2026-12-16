const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const connectDB = require('./src/config/db');
const authRoutes = require('./src/routes/authRoutes');
const venueRoutes = require('./src/routes/venueRoutes');
const bookingRoutes = require('./src/routes/bookingRoutes');
const uploadRoutes = require('./src/routes/uploadRoutes');
const vendorRoutes = require('./src/routes/vendorRoutes');
const notificationRoutes = require('./src/routes/notificationRoutes');
const cateringRoutes = require('./src/routes/cateringRoutes');
const cateringInquiryRoutes = require('./src/routes/cateringInquiryRoutes');
const reviewRoutes = require('./src/routes/reviewRoutes');
const portfolioRoutes = require('./src/routes/portfolioRoutes');
const decoratorRoutes = require('./src/routes/decoratorRoutes');
const decoratorEnquiryRoutes = require('./src/routes/decoratorEnquiryRoutes');
const venueEnquiryRoutes = require('./src/routes/venueEnquiryRoutes');
const adminRoutes = require('./src/routes/adminRoutes');
const chatRoutes = require('./src/routes/chatRoutes');
const paymentRoutes = require('./src/routes/paymentRoutes');
const { runAppointmentReminders, runPendingPaymentReminders } = require('./src/utils/appointmentReminders');
const errorHandler = require('./src/middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 5001;

const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:5174')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);

const fs = require('node:fs');

const uploadsDir = path.join(__dirname, 'uploads');
const menusDir = path.join(uploadsDir, 'menus');
if (!fs.existsSync(menusDir)) {
  fs.mkdirSync(menusDir, { recursive: true });
}

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(cookieParser());
app.use('/uploads', express.static(uploadsDir));

app.get('/api/health', (req, res) => {
  res.status(200).json({ success: true, message: 'Server is running' });
});

app.use('/api/auth', authRoutes);
app.use('/api/venues', venueRoutes);
app.use('/api/venue-enquiries', venueEnquiryRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/vendors', vendorRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/catering', cateringRoutes);
app.use('/api/catering-inquiries', cateringInquiryRoutes);
app.use('/api/decorators', decoratorRoutes);
app.use('/api/decorator-enquiries', decoratorEnquiryRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/portfolio', portfolioRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/payments', paymentRoutes);

app.use(errorHandler);

const startServer = async () => {
  try {
    await connectDB();
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running on port ${PORT}`);
    });

    // Run 2-day advance appointment reminder check on startup and every hour
    runAppointmentReminders({ triggeredBy: 'startup' }).catch((err) => {
      console.error('Initial appointment reminder run failed:', err.message);
    });
    runPendingPaymentReminders().catch((err) => {
      console.error('Initial payment reminder run failed:', err.message);
    });
    setInterval(() => {
      runAppointmentReminders({ triggeredBy: 'scheduler' }).catch((err) => {
        console.error('Scheduled appointment reminder run failed:', err.message);
      });
      runPendingPaymentReminders().catch((err) => {
        console.error('Scheduled payment reminder run failed:', err.message);
      });
    }, 60 * 60 * 1000);
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
};

startServer();
