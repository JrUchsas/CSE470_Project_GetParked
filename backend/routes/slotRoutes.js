const express = require('express');
const router = express.Router();
const {
  getSlots,
  createSlot,
  updateSlot,
  deleteSlot,
  createScheduledBooking,
  getMyBookings,
  cancelScheduledBooking,
} = require('../controllers/slotController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.get('/bookings/my', protect, getMyBookings);
router.delete('/bookings/:bookingId', protect, cancelScheduledBooking);
router.post('/:id/bookings', protect, createScheduledBooking);

router.route('/').get(getSlots).post(protect, authorize('admin'), createSlot);
router
  .route('/:id')
  .put(protect, updateSlot)
  .delete(protect, authorize('admin'), deleteSlot);

module.exports = router;
