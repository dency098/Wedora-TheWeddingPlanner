const express = require('express');
const {
  createEnquiry,
  getVendorEnquiries,
  getUserEnquiries,
  getEnquiryDetails,
  sendQuotation,
  respondToQuotationUser,
  confirmBooking,
  rejectBookingVendor,
  payAdvanceDeposit,
  updateBookingProgress,
  completeBooking,
  cancelEnquiry,
  respondEnquiry,
} = require('../controllers/decoratorEnquiryController');
const { authMiddleware, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/', authMiddleware, authorizeRoles('user', 'vendor'), createEnquiry);
router.get('/vendor/my', authMiddleware, authorizeRoles('vendor'), getVendorEnquiries);
router.get('/user/my', authMiddleware, authorizeRoles('user', 'vendor'), getUserEnquiries);
router.get('/:id', authMiddleware, getEnquiryDetails);
router.post('/:id/quotation', authMiddleware, authorizeRoles('vendor'), sendQuotation);
router.post('/:id/quotation-response', authMiddleware, authorizeRoles('user', 'vendor'), respondToQuotationUser);
router.post('/:id/respond', authMiddleware, authorizeRoles('vendor'), respondEnquiry);

// Booking lifecycle transitions & Advance Payment
router.patch('/:id/confirm', authMiddleware, authorizeRoles('vendor'), confirmBooking);
router.post('/:id/confirm', authMiddleware, authorizeRoles('vendor'), confirmBooking);

router.patch('/:id/reject-booking', authMiddleware, authorizeRoles('vendor'), rejectBookingVendor);
router.post('/:id/reject-booking', authMiddleware, authorizeRoles('vendor'), rejectBookingVendor);

router.post('/:id/pay-advance', authMiddleware, authorizeRoles('user', 'vendor'), payAdvanceDeposit);
router.patch('/:id/pay-advance', authMiddleware, authorizeRoles('user', 'vendor'), payAdvanceDeposit);

router.patch('/:id/progress', authMiddleware, authorizeRoles('vendor'), updateBookingProgress);
router.post('/:id/progress', authMiddleware, authorizeRoles('vendor'), updateBookingProgress);

router.patch('/:id/complete', authMiddleware, authorizeRoles('vendor'), completeBooking);
router.post('/:id/complete', authMiddleware, authorizeRoles('vendor'), completeBooking);

router.patch('/:id/cancel', authMiddleware, cancelEnquiry);
router.post('/:id/cancel', authMiddleware, cancelEnquiry);

module.exports = router;
