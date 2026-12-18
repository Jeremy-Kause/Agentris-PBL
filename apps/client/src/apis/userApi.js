import { api } from '@/apis/axiosClient'

export async function getUsersRequest() {
  const response = await api.get('/users')
  return response.data.data.users
}

export async function createStaffRequest({ nama, email, password }) {
  const response = await api.post('/users', { nama, email, password })
  return response.data.data.user
}
