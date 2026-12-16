const express = require('express');
const {
  getInquiryMessages,
  sendInquiryMessage,
  markInquiryMessagesRead,
  getUnreadCounts,
  streamInquiryChat,
} = require('../controllers/chatController');
const { authMiddleware, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware, authorizeRoles('user', 'vendor'));

router.get('/unread-counts', getUnreadCounts);
router.get('/:serviceType/:inquiryId/stream', streamInquiryChat);
router.get('/:serviceType/:inquiryId/messages', getInquiryMessages);
router.post('/:serviceType/:inquiryId/messages', sendInquiryMessage);
router.patch('/:serviceType/:inquiryId/read', markInquiryMessagesRead);

module.exports = router;
