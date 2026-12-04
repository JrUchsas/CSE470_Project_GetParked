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

router.get('/:id', protect, getReservationHistoryById);
router.get('/user/:userId', protect, getReservationHistoryByUser);
router.post('/', protect, createReservationHistory);
router.get('/', protect, authorize('admin'), getAllReservationHistory);
router.put('/:id/payment', protect, updatePaymentStatus);
router.post('/:id/violation', protect, authorize('admin'), reportViolation);
router.put('/:id', protect, authorize('admin'), updateReservation);
router.delete('/:id', protect, deleteReservation);

module.exports = router;
