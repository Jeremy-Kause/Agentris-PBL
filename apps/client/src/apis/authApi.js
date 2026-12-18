import { api } from '@/apis/axiosClient'

export async function loginRequest({ email, password }) {
  const response = await api.post('/auth/login', { email, password })
  return response.data.data
}

export async function refreshRequest() {
  await api.post('/auth/refresh')
}

export async function logoutRequest() {
  await api.post('/auth/logout')
}

export async function getProfileRequest() {
  const response = await api.get('/auth/me')
  return response.data.data
}
