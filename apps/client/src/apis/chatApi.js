import { api } from '@/apis/axiosClient'

const CHAT_REQUEST_TIMEOUT = 65000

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
