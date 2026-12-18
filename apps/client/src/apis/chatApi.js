import { api } from '@/apis/axiosClient'

// Server menunggu AI maksimal 30 detik, jadi client cukup menunggu sedikit lebih lama.
const CHAT_REQUEST_TIMEOUT = 45000

export async function sendChatRequest(text) {
  const response = await api.post('/chat', { text }, {
    timeout: CHAT_REQUEST_TIMEOUT,
  })
  return response.data.data
}

export async function confirmChatRequest(actionId, decision) {
  const response = await api.post('/chat/confirm', { actionId, decision })
  return response.data.data
}

export async function getChatHistoryRequest({ page = 1, limit = 20 } = {}) {
  const response = await api.get('/chat/history', { params: { page, limit } })
  return response.data.data
}
