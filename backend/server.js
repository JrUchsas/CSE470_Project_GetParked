const crypto = require('crypto');
const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const { securityHeaders } = require('./middleware/securityMiddleware');
const slotRoutes = require('./routes/slotRoutes');
const authRoutes = require('./routes/authRoutes');
const vehicleRoutes = require('./routes/vehicleRoutes');
const parkingRoutes = require('./routes/parkingRoutes');
const reservationHistoryRoutes = require('./routes/reservationHistoryRoutes');
const userRoutes = require('./routes/userRoutes');
const paymentInvoiceRoutes = require('./routes/paymentInvoiceRoutes');
const adminRoutes = require('./routes/adminRoutes');
const {
  startScheduler,
  checkOverstayedReservations,
  releaseExpiredReservations,
} = require('./services/scheduler');
const feedbackRoutes = require('./routes/feedbackRoutes');
const shareRoutes = require('./routes/shareRoutes');
const waitlistRoutes = require('./routes/waitlistRoutes');

dotenv.config();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const configuredOrigins = (process.env.CORS_ORIGIN || process.env.FRONTEND_URL || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const allowedOrigins = new Set([
  ...configuredOrigins,
  ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
  ...(process.env.NODE_ENV !== 'production'
    ? ['http://localhost:3000', 'http://127.0.0.1:3000']
    : []),
]);

app.use(securityHeaders);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(express.json({ limit: '100kb' }));

app.get('/', (req, res) => {
  res.send('GetParked API with Prisma is running...');
});

app.get('/api', (req, res) => {
  res.json({ status: 'ok', message: 'GetParked API with Prisma is running...' });
});

const safeBearerMatch = (authHeader, expectedSecret) => {
  if (!expectedSecret || typeof authHeader !== 'string') return false;
  const expectedHeader = `Bearer ${expectedSecret}`;
  const a = Buffer.from(authHeader);
  const b = Buffer.from(expectedHeader);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
};

app.post('/api/cron/overstay', async (req, res) => {
  if (!safeBearerMatch(req.headers.authorization, process.env.CRON_SECRET)) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  try {
    const [flaggedCount, releasedCount] = await Promise.all([
      checkOverstayedReservations(),
      releaseExpiredReservations(),
    ]);
    return res.json({ ok: true, flaggedCount, releasedCount });
  } catch (error) {
    console.error('Scheduled overstay check failed:', error);
    return res.status(500).json({ message: 'Failed to process overstay check' });
  }
});

// API Routes
app.use('/api/auth', authRoutes); // NEW
app.use('/api/slots', slotRoutes);
app.use('/api/vehicles', vehicleRoutes);
app.use('/api/parking', parkingRoutes);
app.use('/api/reservation-history', reservationHistoryRoutes);
app.use('/api/users', userRoutes);
app.use('/api/payment-invoices', paymentInvoiceRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/share', shareRoutes);
app.use('/api/waitlist', waitlistRoutes);

const PORT = process.env.PORT || 5000;

app.use((err, req, res, next) => {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Malformed JSON request body' });
  }
  console.error('Unhandled request error:', err);
  return res.status(500).json({ message: 'Internal server error' });
});

if (require.main === module) {
  app.listen(PORT);
  startScheduler();
}

module.exports = app;