export const formatMenu = (menu) => ({
  id: menu.idMenu,
  name: menu.namaMenu,
  kategori: menu.kategori,
  price: menu.harga,
  image: menu.gambarUrl,
  aktif: menu.aktif,
  createdAt: menu.createdAt,
  updatedAt: menu.updatedAt,
})

export const generateNextMenuId = (latestId) => {
  if (!latestId) return 'M001'
  const numeric = Number.parseInt(latestId.replace(/^M/i, ''), 10)
  const next = Number.isNaN(numeric) ? 1 : numeric + 1
  return `M${String(next).padStart(3, '0')}`
}
