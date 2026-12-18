import * as menuRepository from '../repositories/menuRepository.js'
import { formatMenu, generateNextMenuId } from '../utils/menuFormatter.js'
import { ConflictError, NotFoundError } from '../../../exceptions/index.js'
import response from '../../../utils/response.js'

export const addMenu = async (req, res) => {
  const { name, kategori, price, image, aktif } = req.body

  const existing = await menuRepository.findMenuByExactName(name)
  if (existing) {
    throw new ConflictError(`Menu '${name}' sudah terdaftar`)
  }

  const latest = await menuRepository.findLatestMenu()
  const idMenu = generateNextMenuId(latest?.idMenu)

  const created = await menuRepository.createMenu({
    idMenu,
    namaMenu: name,
    kategori,
    harga: price,
    gambarUrl: image || null,
    aktif,
  })

  return response(res, 201, 'Menu berhasil ditambahkan', formatMenu(created))
}

export const getAllMenu = async (req, res) => {
  const menus = await menuRepository.findAllMenus(req.validate ?? req.query)

  return response(
    res,
    200,
    'Daftar menu berhasil diambil',
    menus.map(formatMenu),
  )
}

export const getMenuByName = async (req, res) => {
  const { name } = req.params
  const menus = await menuRepository.findMenusByName(name)

  if (menus.length === 0) {
    throw new NotFoundError(`Menu dengan nama '${name}' tidak ditemukan`)
  }

  return response(
    res,
    200,
    'Menu berhasil ditemukan',
    menus.map(formatMenu),
  )
}

export const getMenuById = async (req, res) => {
  const { id } = req.params
  const menu = await menuRepository.findMenuById(id)

  if (!menu) {
    throw new NotFoundError(`Menu dengan ID '${id}' tidak ditemukan`)
  }

  return response(res, 200, 'Detail menu berhasil diambil', formatMenu(menu))
}

export const updateMenu = async (req, res) => {
  const { id } = req.params
  const { name, kategori, price, image, aktif } = req.body

  const existingMenu = await menuRepository.findMenuById(id)
  if (!existingMenu) {
    throw new NotFoundError(`Menu dengan ID '${id}' tidak ditemukan`)
  }

  if (name !== undefined) {
    const duplicate = await menuRepository.findMenuByExactName(name)
    if (duplicate && duplicate.idMenu !== id) {
      throw new ConflictError(`Menu '${name}' sudah terdaftar`)
    }
  }

  const updateData = {}
  if (name !== undefined) updateData.namaMenu = name
  if (kategori !== undefined) updateData.kategori = kategori
  if (price !== undefined) updateData.harga = price
  if (image !== undefined) updateData.gambarUrl = image || null
  if (aktif !== undefined) updateData.aktif = aktif

  const updated = await menuRepository.updateMenuById(id, updateData)

  return response(res, 200, 'Menu berhasil diperbarui', formatMenu(updated))
}

export const deleteMenu = async (req, res) => {
  const { id } = req.params

  const existingMenu = await menuRepository.findMenuById(id)
  if (!existingMenu) {
    throw new NotFoundError(`Menu dengan ID '${id}' tidak ditemukan`)
  }

  // Menu yang sudah pernah terjual hanya dinonaktifkan, supaya transaksi lama
  // tetap tersambung ke menunya. Menu yang belum pernah terjual dihapus permanen.
  const salesCount = await menuRepository.countMenuSales(id)

  if (salesCount > 0) {
    const deactivated = existingMenu.aktif
      ? await menuRepository.updateMenuById(id, { aktif: false })
      : existingMenu

    return response(
      res,
      200,
      'Menu sudah pernah terjual, jadi dinonaktifkan agar riwayat transaksi tetap utuh',
      { ...formatMenu(deactivated), deleted: false },
    )
  }

  const deleted = await menuRepository.deleteMenuById(id)

  return response(res, 200, 'Menu berhasil dihapus', {
    ...formatMenu(deleted),
    deleted: true,
  })
}
