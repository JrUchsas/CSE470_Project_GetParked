const express = require('express');
const router = express.Router();

const { protect, authorize } = require('../middleware/authMiddleware');
const { getAdminDashboardAnalytics } = require('../controllers/adminController');

router.get('/analytics', protect, authorize('admin'), getAdminDashboardAnalytics);

module.exports = router;
