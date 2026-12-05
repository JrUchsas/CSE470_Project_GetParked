const express = require('express');
const router = express.Router();
const {
  getSlots,
  createSlot,
  updateSlot,
  deleteSlot,
  createScheduledBooking,
  createRecurringBookings,
  getMyBookings,
  cancelScheduledBooking,
  getMyFavoriteSlotIds,
  toggleFavoriteSlot,
} = require('../controllers/slotController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.get('/favorites/my', protect, getMyFavoriteSlotIds);
router.post('/:id/favorite', protect, toggleFavoriteSlot);

router.get('/bookings/my', protect, getMyBookings);
router.delete('/bookings/:bookingId', protect, cancelScheduledBooking);
router.post('/:id/bookings', protect, createScheduledBooking);
router.post('/:id/recurring-bookings', protect, createRecurringBookings);

router.route('/').get(getSlots).post(protect, authorize('admin'), createSlot);
router
  .route('/:id')
  .put(protect, updateSlot)
  .delete(protect, authorize('admin'), deleteSlot);

module.exports = router;
