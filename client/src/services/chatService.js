import api from './api';

export function normalizeChatServiceType(serviceType) {
  const val = String(serviceType || '').toLowerCase();
  if (val === 'decorator' || val === 'decoration') return 'decoration';
  if (val === 'catering') return 'catering';
  return 'venue';
}

export async function getChatUnreadCounts(serviceType) {
  const params = serviceType ? { serviceType: normalizeChatServiceType(serviceType) } : {};
  const response = await api.get('/chat/unread-counts', { params });
  return response.data?.data || { counts: {}, totalUnread: 0 };
}

export async function getInquiryChatMessages(serviceType, inquiryId) {
  const type = normalizeChatServiceType(serviceType);
  const response = await api.get(`/chat/${type}/${inquiryId}/messages`);
  return response.data?.data || [];
}

export async function sendInquiryChatMessage(serviceType, inquiryId, message) {
  const type = normalizeChatServiceType(serviceType);
  const response = await api.post(`/chat/${type}/${inquiryId}/messages`, { message });
  return response.data?.data;
}

export async function markInquiryChatRead(serviceType, inquiryId) {
  const type = normalizeChatServiceType(serviceType);
  const response = await api.patch(`/chat/${type}/${inquiryId}/read`);
  return response.data;
}
