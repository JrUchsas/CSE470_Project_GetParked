const express = require('express');
const router = express.Router();
const {
  createVehicle,
  getVehiclesByOwner,
  updateVehicle,
  deleteVehicle,
  getAllVehicles,
} = require('../controllers/vehicleController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.post('/', protect, createVehicle);
router.get('/owner/:ownerId', protect, getVehiclesByOwner);
router.put('/:id', protect, updateVehicle);
router.delete('/:id', protect, deleteVehicle);
router.get('/', protect, authorize('admin'), getAllVehicles);

module.exports = router;
