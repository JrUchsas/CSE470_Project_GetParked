const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { validateObjectIdParams } = require('../middleware/securityMiddleware');

// Admin only routes
router.route('/')
  .get(protect, authorize(['admin']), userController.getAllUsers);

router.route('/:id')
  .get(protect, authorize(['admin']), validateObjectIdParams('id'), userController.getUserById)
  .put(protect, authorize(['admin']), validateObjectIdParams('id'), userController.updateUser)
  .delete(protect, authorize(['admin']), validateObjectIdParams('id'), userController.deleteUser);

module.exports = router;