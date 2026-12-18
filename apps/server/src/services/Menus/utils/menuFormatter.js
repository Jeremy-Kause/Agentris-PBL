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

const compareMenuId = (a, b) =>
  a.idMenu.localeCompare(b.idMenu, undefined, { numeric: true })

// Menu dikelompokkan per kategori. Urutan kategori mengikuti menu pertama yang
// didaftarkan (Soto dulu, lalu Penyetan, dst.), dan menu di dalamnya urut sesuai ID.
export const sortMenusByCategory = (menus) => {
  const firstIdByCategory = new Map()

  for (const menu of [...menus].sort(compareMenuId)) {
    if (!firstIdByCategory.has(menu.kategori)) {
      firstIdByCategory.set(menu.kategori, menu.idMenu)
    }
  }

  return [...menus].sort((a, b) => {
    if (a.kategori === b.kategori) return compareMenuId(a, b)
    return firstIdByCategory
      .get(a.kategori)
      .localeCompare(firstIdByCategory.get(b.kategori), undefined, { numeric: true })
  })
}

export const generateNextMenuId = (latestId) => {
  if (!latestId) return 'M001'
  const numeric = Number.parseInt(latestId.replace(/^M/i, ''), 10)
  const next = Number.isNaN(numeric) ? 1 : numeric + 1
  return `M${String(next).padStart(3, '0')}`
}
