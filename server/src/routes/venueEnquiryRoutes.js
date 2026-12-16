const express = require('express');
const {
  createEnquiry,
  createTestEnquiry,
  getVendorEnquiries,
  getUserEnquiries,
  createOrUpdateQuotation,
  respondToQuotationUser,
  respondEnquiry,
  requestEnquiryVisit,
  respondToEnquiryVisit,
  confirmEnquiryVisitProposal,
  confirmVisitInterest,
  payAdvanceDepositVenue,
  confirmEnquiryBookingVendor,
  rejectEnquiryBookingVendor,
} = require('../controllers/venueEnquiryController');
const { authMiddleware, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/', authMiddleware, authorizeRoles('user', 'vendor'), createEnquiry);
router.post('/vendor/test-enquiry', authMiddleware, authorizeRoles('vendor'), createTestEnquiry);
router.get('/vendor/my', authMiddleware, authorizeRoles('vendor'), getVendorEnquiries);
router.get('/user/my', authMiddleware, authorizeRoles('user', 'vendor'), getUserEnquiries);
router.post('/:id/quotation', authMiddleware, authorizeRoles('vendor'), createOrUpdateQuotation);
router.post('/:id/quotation-response', authMiddleware, authorizeRoles('user', 'vendor'), respondToQuotationUser);
router.post('/:id/respond', authMiddleware, authorizeRoles('vendor'), respondEnquiry);
router.post('/:id/visit', authMiddleware, authorizeRoles('user'), requestEnquiryVisit);
router.patch('/:id/visit-response', authMiddleware, authorizeRoles('vendor'), respondToEnquiryVisit);
router.patch('/:id/visit-confirmation', authMiddleware, authorizeRoles('user'), confirmEnquiryVisitProposal);
router.post('/:id/visit-interest', authMiddleware, authorizeRoles('user'), confirmVisitInterest);
router.patch('/:id/visit-interest', authMiddleware, authorizeRoles('user'), confirmVisitInterest);

// Booking lifecycle transitions & advance payment
router.post('/:id/confirm-booking', authMiddleware, authorizeRoles('vendor'), confirmEnquiryBookingVendor);
router.patch('/:id/confirm-booking', authMiddleware, authorizeRoles('vendor'), confirmEnquiryBookingVendor);

router.post('/:id/reject-booking', authMiddleware, authorizeRoles('vendor'), rejectEnquiryBookingVendor);
router.patch('/:id/reject-booking', authMiddleware, authorizeRoles('vendor'), rejectEnquiryBookingVendor);

router.post('/:id/pay-advance', authMiddleware, authorizeRoles('user', 'vendor'), payAdvanceDepositVenue);
router.patch('/:id/pay-advance', authMiddleware, authorizeRoles('user', 'vendor'), payAdvanceDepositVenue);

module.exports = router;
