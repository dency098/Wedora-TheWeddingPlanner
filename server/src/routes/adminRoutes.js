const express = require('express');
const {
  getAdminOverview,
  listAdminUsers,
  listAdminEnquiries,
  listAdminReviews,
  moderateAdminReview,
  triggerAppointmentReminders,
  listUpcomingAppointments,
} = require('../controllers/adminController');
const { authMiddleware, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authMiddleware, authorizeRoles('admin'));

router.get('/overview', getAdminOverview);
router.get('/users', listAdminUsers);
router.get('/enquiries', listAdminEnquiries);
router.get('/reviews', listAdminReviews);
router.patch('/reviews/:id/status', moderateAdminReview);
router.get('/reminders/upcoming', listUpcomingAppointments);
router.post('/reminders/run', triggerAppointmentReminders);

module.exports = router;
