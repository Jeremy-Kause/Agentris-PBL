import { api } from '@/apis/axiosClient'

export async function getMenusRequest(params = {}) {
  const response = await api.get('/menus', { params })
  return response.data.data
}

export async function createMenuRequest({ name, kategori, price, aktif = true }) {
  const response = await api.post('/menus', { name, kategori, price, aktif })
  return response.data.data
}

export async function updateMenuRequest(id, updates) {
  const response = await api.put(`/menus/${encodeURIComponent(id)}`, updates)
  return response.data.data
}

export async function deleteMenuRequest(id) {
  const response = await api.delete(`/menus/${encodeURIComponent(id)}`)
  return response.data.data
}
