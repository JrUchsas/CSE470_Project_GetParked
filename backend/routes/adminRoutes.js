const express = require('express');
const router = express.Router();

const { protect, authorize } = require('../middleware/authMiddleware');
const {
  getAdminDashboardAnalytics,
  getPricing,
  updatePricing,
} = require('../controllers/adminController');

router.get('/analytics', protect, authorize('admin'), getAdminDashboardAnalytics);
router.get('/pricing', getPricing);
router.put('/pricing', protect, authorize('admin'), updatePricing);

module.exports = router;
