const express = require('express');
const router = express.Router();
const {
  createShareRequest,
  getShareRequestsForUser,
  acceptShareRequest,
  rejectShareRequest,
  sendShareRejectionMessage,
  acceptShareRequestAndCancelMyReservation,
  acceptShareRequestAndEditMyReservation,
  getRelevantPendingShareRequest,
  sendShareMessage,
  getShareMessages,
} = require('../controllers/shareController');
const { protect } = require('../middleware/authMiddleware');
const { validateObjectIdParams } = require('../middleware/securityMiddleware');

// All share routes are private
router.use(protect);

router.post('/request', createShareRequest);
router.get('/requests', getShareRequestsForUser);
router.get('/requests/relevant/:slotId', validateObjectIdParams('slotId'), getRelevantPendingShareRequest);
router.put('/requests/:id/accept', validateObjectIdParams('id'), acceptShareRequest);
router.put('/requests/:id/accept-and-cancel', validateObjectIdParams('id'), acceptShareRequestAndCancelMyReservation);
router.put('/requests/:id/accept-and-edit', validateObjectIdParams('id'), acceptShareRequestAndEditMyReservation);
router.put('/requests/:id/reject', validateObjectIdParams('id'), rejectShareRequest);
router.post('/requests/:id/reject-message', validateObjectIdParams('id'), sendShareRejectionMessage);
router.post('/requests/:id/message', validateObjectIdParams('id'), sendShareMessage);
router.get('/requests/:id/messages', validateObjectIdParams('id'), getShareMessages);

module.exports = router;
