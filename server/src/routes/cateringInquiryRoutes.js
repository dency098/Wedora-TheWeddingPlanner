const express = require('express');
const {
  createInquiry,
  createTestEnquiry,
  getVendorInquiries,
  getUserInquiries,
  getAdminInquiries,
  respondEnquiry,
  sendQuotation,
  vendorTastingAction,
  userTastingAction,
  requestFinalQuotation,
  markTastingOk,
  requestVendorCateringTasting,
  confirmUserCateringTasting,
  updateInquiryStatus,
  completeCateringInquiry,
} = require('../controllers/cateringInquiryController');
const { authMiddleware, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

// User routes
router.post('/', authMiddleware, authorizeRoles('user', 'vendor'), createInquiry);
router.get('/user/my', authMiddleware, authorizeRoles('user', 'vendor'), getUserInquiries);
router.patch('/user/:id/status', authMiddleware, authorizeRoles('user', 'vendor'), updateInquiryStatus);
router.post('/:id/quotation-response', authMiddleware, authorizeRoles('user', 'vendor'), updateInquiryStatus);
router.patch('/user/:id/tasting', authMiddleware, authorizeRoles('user', 'vendor'), confirmUserCateringTasting);
router.patch('/user/:id/tasting-action', authMiddleware, authorizeRoles('user', 'vendor'), userTastingAction);
router.post('/user/:id/final-quotation-request', authMiddleware, authorizeRoles('user'), requestFinalQuotation);
router.patch('/user/:id/tasting-ok', authMiddleware, authorizeRoles('user', 'vendor'), markTastingOk);

// Vendor routes
router.get('/vendor/my', authMiddleware, authorizeRoles('vendor'), getVendorInquiries);
router.post('/vendor/test-enquiry', authMiddleware, authorizeRoles('vendor'), createTestEnquiry);
router.post('/vendor/:id/respond', authMiddleware, authorizeRoles('vendor'), respondEnquiry);
router.post('/:id/quotation', authMiddleware, authorizeRoles('vendor'), sendQuotation);
router.patch('/vendor/:id/quotation', authMiddleware, authorizeRoles('vendor'), sendQuotation);
router.patch('/vendor/:id/tasting', authMiddleware, authorizeRoles('vendor'), requestVendorCateringTasting);
router.patch('/vendor/:id/tasting-action', authMiddleware, authorizeRoles('vendor'), vendorTastingAction);
router.patch('/vendor/:id/tasting-ok', authMiddleware, authorizeRoles('vendor'), markTastingOk);
router.patch('/vendor/:id/complete', authMiddleware, authorizeRoles('vendor'), completeCateringInquiry);

// Admin routes
router.get('/admin', authMiddleware, authorizeRoles('admin'), getAdminInquiries);

module.exports = router;
