import { NotFoundError } from '../../../exceptions/index.js'
import { generateDetailId } from '../../../utils/idGenerator.js'

const mapMenuDetail = (idDetail, menu, quantity) => ({
  idDetail,
  idMenu: menu.idMenu,
  namaMenu: menu.namaMenu,
  jumlah: quantity,
  hargaSatuan: menu.harga,
  subtotal: menu.harga * quantity,
})

const sumSubtotal = (details) => details.reduce((sum, d) => sum + d.subtotal, 0)

export const extractMenuIds = (items) => [...new Set(items.map((i) => i.menuId))]

export const extractNewMenuIds = (items) => [
  ...new Set(items.filter((i) => !i.idDetail).map((i) => i.menuId)),
]

export const buildNewPenjualanDetails = (idTransaksi, items, menus) => {
  const menuMap = new Map(menus.map((m) => [m.idMenu, m]))

  const details = items.map((item, index) => {
    const menu = menuMap.get(item.menuId)
    if (!menu) {
      throw new NotFoundError(`Menu dengan ID '${item.menuId}' tidak ditemukan`)
    }
    return mapMenuDetail(generateDetailId(idTransaksi, index), menu, item.quantity)
  })

  return { details, totalTransaksi: sumSubtotal(details) }
}

export const buildUpdatedPenjualanDetails = (
  idTransaksi,
  items,
  existingDetails = [],
  menus = [],
) => {
  const existingMap = new Map(existingDetails.map((d) => [d.idDetail, d]))

  for (const item of items) {
    if (item.idDetail && !existingMap.has(item.idDetail)) {
      throw new NotFoundError(
        `Item nota '${item.idDetail}' tidak ditemukan pada transaksi ${idTransaksi}`,
      )
    }
  }

  const menuMap = new Map(menus.map((m) => [m.idMenu, m]))

  const details = items.map((item, index) => {
    const idDetail = generateDetailId(idTransaksi, index)

    // Item lama mempertahankan nama & harga historis saat nota dibuat.
    if (item.idDetail) {
      const old = existingMap.get(item.idDetail)
      return {
        idDetail,
        idMenu: old.idMenu,
        namaMenu: old.namaMenu,
        jumlah: item.quantity,
        hargaSatuan: old.hargaSatuan,
        subtotal: old.hargaSatuan * item.quantity,
      }
    }

    const menu = menuMap.get(item.menuId)
    if (!menu) {
      throw new NotFoundError(`Menu dengan ID '${item.menuId}' tidak ditemukan`)
    }
    return mapMenuDetail(idDetail, menu, item.quantity)
  })

  return { details, totalTransaksi: sumSubtotal(details) }
}
