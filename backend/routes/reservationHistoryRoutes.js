const express = require('express');
const router = express.Router();
const {
  getReservationHistoryByUser,
  createReservationHistory,
  getAllReservationHistory,
  updatePaymentStatus,
  getReservationHistoryById,
  reportViolation,
  updateReservation,
  deleteReservation,
} = require('../controllers/reservationHistoryController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { validateObjectIdParams } = require('../middleware/securityMiddleware');

router.get('/:id', protect, validateObjectIdParams('id'), getReservationHistoryById);
router.get('/user/:userId', protect, validateObjectIdParams('userId'), getReservationHistoryByUser);
router.post('/', protect, authorize('admin'), createReservationHistory);
router.get('/', protect, authorize('admin'), getAllReservationHistory);
router.put('/:id/payment', protect, validateObjectIdParams('id'), updatePaymentStatus);
router.post('/:id/violation', protect, authorize('admin'), validateObjectIdParams('id'), reportViolation);
router.put('/:id', protect, authorize('admin'), validateObjectIdParams('id'), updateReservation);
router.delete('/:id', protect, validateObjectIdParams('id'), deleteReservation);

module.exports = router;
