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
const { protect, optionalProtect, authorize } = require('../middleware/authMiddleware');
const { validateObjectIdParams } = require('../middleware/securityMiddleware');

router.get('/favorites/my', protect, getMyFavoriteSlotIds);
router.post('/:id/favorite', protect, validateObjectIdParams('id'), toggleFavoriteSlot);

router.get('/bookings/my', protect, getMyBookings);
router.delete('/bookings/:bookingId', protect, validateObjectIdParams('bookingId'), cancelScheduledBooking);
router.post('/:id/bookings', protect, validateObjectIdParams('id'), createScheduledBooking);
router.post('/:id/recurring-bookings', protect, validateObjectIdParams('id'), createRecurringBookings);

router.route('/').get(optionalProtect, getSlots).post(protect, authorize('admin'), createSlot);
router
  .route('/:id')
  .put(protect, validateObjectIdParams('id'), updateSlot)
  .delete(protect, validateObjectIdParams('id'), authorize('admin'), deleteSlot);

module.exports = router;
