import api from './api';

export async function getAdminOverview() {
  const response = await api.get('/admin/overview');
  return response.data.data;
}

export async function getAdminUsers(params = {}) {
  const response = await api.get('/admin/users', { params });
  return response.data;
}

export async function getAdminEnquiries(params = {}) {
  const response = await api.get('/admin/enquiries', { params });
  return response.data;
}

export async function getAdminReviews(params = {}) {
  const response = await api.get('/admin/reviews', { params });
  return response.data;
}

export async function moderateAdminReview(id, isApproved) {
  const response = await api.patch(`/admin/reviews/${id}/status`, { isApproved });
  return response.data;
}

export async function getUpcomingAdminAppointments(days = 7) {
  const response = await api.get('/admin/reminders/upcoming', { params: { days } });
  return response.data.data;
}

export async function runAdminRemindersNow() {
  const response = await api.post('/admin/reminders/run');
  return response.data;
}
