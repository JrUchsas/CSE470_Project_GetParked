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
const { validateObjectIdParams } = require('../middleware/securityMiddleware');

router.post('/', protect, createVehicle);
router.get('/owner/:ownerId', protect, validateObjectIdParams('ownerId'), getVehiclesByOwner);
router.put('/:id', protect, validateObjectIdParams('id'), updateVehicle);
router.delete('/:id', protect, validateObjectIdParams('id'), deleteVehicle);
router.get('/', protect, authorize('admin'), getAllVehicles);

module.exports = router;
