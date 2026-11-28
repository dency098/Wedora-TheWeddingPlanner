import api from './api';

export async function createDecoratorEnquiry(payload) {
  const response = await api.post('/decorator-enquiries', payload);
  return response.data;
}

export async function getVendorDecoratorEnquiries() {
  const response = await api.get('/decorator-enquiries/vendor/my');
  return response.data.data;
}

export async function getUserDecoratorEnquiries() {
  const response = await api.get('/decorator-enquiries/user/my');
  return response.data.data;
}

export async function getDecoratorEnquiryDetails(id) {
  const response = await api.get(`/decorator-enquiries/${id}`);
  return response.data.data;
}

export async function respondDecoratorEnquiry(id, payload) {
  const response = await api.post(`/decorator-enquiries/${id}/respond`, payload);
  return response.data;
}

export async function sendDecoratorQuotation(id, payload) {
  const response = await api.post(`/decorator-enquiries/${id}/quotation`, payload);
  return response.data;
}

export async function respondDecoratorQuotationUser(id, payload) {
  const response = await api.post(`/decorator-enquiries/${id}/quotation-response`, payload);
  return response.data;
}

export async function confirmDecoratorBooking(id) {
  const response = await api.patch(`/decorator-enquiries/${id}/confirm`);
  return response.data;
}

export async function rejectDecoratorBooking(id, payload) {
  const response = await api.post(`/decorator-enquiries/${id}/reject-booking`, payload || {});
  return response.data;
}

export async function payDecoratorAdvance(id, payload) {
  const response = await api.post(`/decorator-enquiries/${id}/pay-advance`, payload || {});
  return response.data;
}

export async function updateDecoratorProgress(id, payload) {
  const response = await api.patch(`/decorator-enquiries/${id}/progress`, payload || {});
  return response.data;
}

export async function completeDecoratorBooking(id) {
  const response = await api.patch(`/decorator-enquiries/${id}/complete`);
  return response.data;
}

export async function cancelDecoratorEnquiry(id, payload) {
  const response = await api.patch(`/decorator-enquiries/${id}/cancel`, payload || {});
  return response.data;
}

