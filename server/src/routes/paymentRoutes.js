const express = require('express');
const { createAdvanceOrder, verifyAdvancePayment } = require('../controllers/paymentController');
const { authMiddleware, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/:serviceType/:id/order', authMiddleware, authorizeRoles('user'), createAdvanceOrder);
router.post('/:serviceType/:id/verify', authMiddleware, authorizeRoles('user'), verifyAdvancePayment);

module.exports = router;
