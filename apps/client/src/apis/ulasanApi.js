import { api } from '@/apis/axiosClient'

export async function getUlasanRequest({ startDate, endDate } = {}) {
  const params = {}
  if (startDate) params.startDate = startDate
  if (endDate) params.endDate = endDate
  const response = await api.get('/ulasan', { params })
  return response.data.data
}

export async function createUlasanRequest(review) {
  const response = await api.post('/ulasan', { reviews: [review] })
  return response.data.data.saved[0]
}

export async function deleteUlasanRequest(id) {
  await api.delete(`/ulasan/${encodeURIComponent(id)}`)
}
