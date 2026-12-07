const express = require('express');
const router = express.Router();
const {
  createWaitlistAlert,
  getMyWaitlistAlerts,
  deleteWaitlistAlert,
} = require('../controllers/waitlistController');
const { protect } = require('../middleware/authMiddleware');
const { validateObjectIdParams } = require('../middleware/securityMiddleware');

router.use(protect);

router.post('/', createWaitlistAlert);
router.get('/my', getMyWaitlistAlerts);
router.delete('/:id', validateObjectIdParams('id'), deleteWaitlistAlert);

module.exports = router;
