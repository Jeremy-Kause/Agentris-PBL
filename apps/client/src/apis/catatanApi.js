import { api } from '@/apis/axiosClient'

function buildRangeParams({ startDate, endDate } = {}) {
  const params = {}
  if (startDate) params.startDate = startDate
  if (endDate) params.endDate = endDate
  return params
}

export async function getCatatanRequest(range) {
  const response = await api.get('/catatan', { params: buildRangeParams(range) })
  return response.data.data
}

export async function createPenjualanRequest({ tanggal, sumberPesanan, items }) {
  const response = await api.post('/penjualan', { tanggal, sumberPesanan, items })
  return response.data.data
}

export async function updatePenjualanRequest(id, { tanggal, sumberPesanan, items }) {
  const response = await api.put(`/penjualan/${encodeURIComponent(id)}`, {
    tanggal,
    sumberPesanan,
    items,
  })
  return response.data.data
}

export async function deletePenjualanRequest(id) {
  await api.delete(`/penjualan/${encodeURIComponent(id)}`)
}

export async function createPengeluaranRequest({ tanggal, kategori, items }) {
  const response = await api.post('/pengeluaran', { tanggal, kategori, items })
  return response.data.data
}

export async function updatePengeluaranRequest(id, updates) {
  const response = await api.put(`/pengeluaran/${encodeURIComponent(id)}`, updates)
  return response.data.data
}

export async function deletePengeluaranRequest(id) {
  await api.delete(`/pengeluaran/${encodeURIComponent(id)}`)
}
