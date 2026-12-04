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

router.post('/check-in', protect, checkIn);
router.put('/check-out/:id', protect, checkOut);
router.put('/check-out-by-slot/:slotId', protect, checkOutBySlot);
router.get('/slot/:slotId', protect, getParkingSessionBySlot);
router.get('/user/:userId', protect, getParkingSessionsByUser);
router.get('/all', protect, authorize('admin'), getAllParkingSessions);
router.post('/repair-slots', protect, authorize('admin'), repairSlotStatuses);

module.exports = router;
