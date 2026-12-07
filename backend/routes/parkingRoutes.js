const express = require('express');
const router = express.Router();
const {
  checkIn,
  checkOut,
  checkOutBySlot,
  getParkingSessionBySlot,
  getParkingSessionsByUser,
  getAllParkingSessions,
  repairSlotStatuses,
} = require('../controllers/parkingController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { validateObjectIdParams } = require('../middleware/securityMiddleware');

router.post('/check-in', protect, checkIn);
router.put('/check-out/:id', protect, validateObjectIdParams('id'), checkOut);
router.put('/check-out-by-slot/:slotId', protect, validateObjectIdParams('slotId'), checkOutBySlot);
router.get('/slot/:slotId', protect, validateObjectIdParams('slotId'), getParkingSessionBySlot);
router.get('/user/:userId', protect, validateObjectIdParams('userId'), getParkingSessionsByUser);
router.get('/all', protect, authorize('admin'), getAllParkingSessions);
router.post('/repair-slots', protect, authorize('admin'), repairSlotStatuses);

module.exports = router;
