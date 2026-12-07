const express = require('express');
const router = express.Router();
const {
  getPaymentInvoiceByReservationId,
  getAllPaymentInvoices,
  getPaymentInvoiceByNumber,
  getPaymentStatistics,
} = require('../controllers/paymentInvoiceController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { validateObjectIdParams } = require('../middleware/securityMiddleware');

router.get('/reservation/:reservationHistoryId', protect, validateObjectIdParams('reservationHistoryId'), getPaymentInvoiceByReservationId);
router.get('/invoice/:invoiceNumber', protect, getPaymentInvoiceByNumber);
router.get('/', protect, authorize('admin'), getAllPaymentInvoices);
router.get('/statistics', protect, authorize('admin'), getPaymentStatistics);

module.exports = router;
