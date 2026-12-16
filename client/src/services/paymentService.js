import api from './api';

export async function createAdvancePaymentOrder(serviceType, id) {
  const response = await api.post(`/payments/${serviceType}/${id}/order`);
  return response.data;
}

export async function verifyAdvancePayment(serviceType, id, paymentDetails) {
  const response = await api.post(`/payments/${serviceType}/${id}/verify`, paymentDetails);
  return response.data;
}
