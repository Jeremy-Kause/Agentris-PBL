import { assertToolAccess } from './toolRegistry.js'
import { MAX_INT, unmatchedItemsSchema } from '../validation/schema.js'
import {
  addPengeluaranSchema,
  addPenjualanSchema,
} from '../../Catatan/validation/schema.js'
import { findMenusByIds } from '../../Menus/repositories/menuRepository.js'
import { InvariantError, NotFoundError } from '../../../exceptions/index.js'

const WRITE_SCHEMAS = {
  create_pengeluaran: addPengeluaranSchema,
  create_penjualan: addPenjualanSchema,
}

function normalizeUnmatchedItems(unmatchedItems) {
  if (unmatchedItems === undefined || unmatchedItems === null) {
    return []
  }

  const { error, value } = unmatchedItemsSchema.validate(unmatchedItems, {
    abortEarly: false,
    allowUnknown: false,
    convert: false,
  })

  if (error) {
    throw new InvariantError('Daftar menu yang belum dikenali tidak valid')
  }

  return value
}

/**
 * Memvalidasi otorisasi role dan skema argumen WRITE tool secara ketat tanpa konversi tipe implisit.
 */
export function validateWriteTool(
  toolName,
  args,
  userRole,
  { allowEmptyItems = false } = {},
) {
  assertToolAccess(toolName, {
    type: 'write',
    userRole,
    requiresConfirmation: true,
  })

  let schema = WRITE_SCHEMAS[toolName]

  if (!schema) {
    throw new NotFoundError('WRITE tool belum diimplementasikan')
  }

  // Draft dari AI boleh tanpa item yang dikenali selama ada menu yang belum dikenali.
  if (allowEmptyItems) {
    schema = schema.fork('items', (items) => items.min(0))
  }

  const { error, value } = schema.validate(args, {
    abortEarly: false,
    allowUnknown: false,
    convert: false,
  })

  if (error) {
    throw new InvariantError(error.message)
  }

  for (const item of value.items) {
    const amount = toolName === 'create_pengeluaran' ? item.harga : item.quantity

    if (!Number.isSafeInteger(amount) || amount > MAX_INT) {
      throw new InvariantError('Nominal atau jumlah transaksi melebihi batas')
    }
  }

  return value
}

/**
 * Memvalidasi dan menghitung total draft pengeluaran.
 */
export function prepareExpenseDraft(args, userRole) {
  const data = validateWriteTool('create_pengeluaran', args, userRole)
  const total = data.items.reduce((sum, item) => sum + item.harga, 0)

  if (total > MAX_INT) {
    throw new InvariantError('Total pengeluaran melebihi batas')
  }

  return {
    tanggal: data.tanggal,
    kategori: data.kategori,
    items: data.items,
    total,
  }
}

/**
 * Memvalidasi draft penjualan terhadap menu aktif dan menghitung ulang harga resmi server.
 */
export async function prepareIncomeDraft(
  args,
  userRole,
  dependencies = {},
  { unmatchedItems } = {},
) {
  const unknownItems = normalizeUnmatchedItems(unmatchedItems)

  const data = validateWriteTool('create_penjualan', args, userRole, {
    allowEmptyItems: unknownItems.length > 0,
  })

  const menuIds = [...new Set(data.items.map((item) => item.menuId))]
  const findActiveMenusByIds =
    dependencies.findActiveMenusByIds ??
    ((ids) => findMenusByIds(ids, { onlyActive: true }))

  const menus = menuIds.length > 0 ? await findActiveMenusByIds(menuIds) : []
  const menuMap = new Map(menus.map((menu) => [menu.idMenu, menu]))

  let total = 0

  const items = data.items.map((item) => {
    const menu = menuMap.get(item.menuId)

    if (!menu) {
      throw new NotFoundError(
        `Menu ${item.menuId} tidak ditemukan atau tidak aktif`,
      )
    }

    if (
      !Number.isInteger(menu.harga) ||
      menu.harga < 0 ||
      menu.harga > MAX_INT
    ) {
      throw new InvariantError('Harga menu tidak valid')
    }

    const subtotal = menu.harga * item.quantity

    if (
      !Number.isSafeInteger(subtotal) ||
      subtotal > MAX_INT ||
      total + subtotal > MAX_INT
    ) {
      throw new InvariantError('Total penjualan melebihi batas')
    }

    total += subtotal

    return {
      menuId: menu.idMenu,
      name: menu.namaMenu,
      quantity: item.quantity,
      price: menu.harga,
      subtotal,
    }
  })

  const draft = {
    tanggal: data.tanggal,
    sumberPesanan: data.sumberPesanan,
    items,
    total,
  }

  // Disimpan di draft supaya Frontend bisa menyorotnya sampai pengguna memilih menu.
  if (unknownItems.length > 0) {
    draft.unknownItems = unknownItems
  }

  return draft
}

/**
 * Memvalidasi dan menghitung ulang draft hasil edit pengguna dengan aturan yang sama seperti draft AI.
 */
export async function prepareEditedPayload(tool, edit, userRole, dependencies = {}) {
  if (!edit || typeof edit !== 'object' || Array.isArray(edit)) {
    throw new InvariantError('Isi draft tidak valid')
  }

  const { total, ...args } = edit

  if (!Number.isSafeInteger(total) || total < 0) {
    throw new InvariantError('Total draft wajib diisi')
  }

  switch (tool) {
    case 'create_penjualan':
      return await prepareIncomeDraft(args, userRole, dependencies)

    case 'create_pengeluaran':
      return prepareExpenseDraft(args, userRole)

    default:
      throw new InvariantError('Draft ini tidak bisa diubah')
  }
}
