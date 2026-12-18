import {
  AuthorizationError,
  ConflictError,
  InvariantError,
} from '../../../exceptions/index.js'
import { parseDateOnly } from '../../../utils/date.js'
import { generatePenjualanId } from '../../../utils/idGenerator.js'
import { buildPengeluaranRecords } from '../../Catatan/utils/pengeluaranBuilder.js'
import { createPengeluaran } from '../../Catatan/repositories/pengeluaranRepository.js'
import { buildNewPenjualanDetails } from '../../Catatan/utils/penjualanBuilder.js'
import { createPenjualan } from '../../Catatan/repositories/penjualanRepository.js'
import { prepareExpenseDraft, prepareIncomeDraft } from './writeDraftBuilder.js'

function assertDraftReady(draft, expectedTool, userId) {
  if (!draft || draft.status !== 'processing' || draft.tool !== expectedTool) {
    throw new InvariantError('Draft belum siap dieksekusi')
  }

  if (!userId || draft.userId !== userId) {
    throw new AuthorizationError('Draft bukan milik pengguna ini')
  }
}

/**
 * Menyimpan catatan pengeluaran terkonfirmasi dari draft chat ke database.
 */
export async function executeExpenseWrite(
  draft,
  userId,
  userRole,
  dependencies = {},
) {
  assertDraftReady(draft, 'create_pengeluaran', userId)

  const payload = draft.payload
  const data = prepareExpenseDraft(
    {
      tanggal: payload.tanggal,
      kategori: payload.kategori,
      items: payload.items,
    },
    userRole,
  )

  if (data.total !== payload.total) {
    throw new InvariantError('Total draft transaksi tidak sesuai')
  }

  const { records } = buildPengeluaranRecords({
    tanggal: data.tanggal,
    kategori: data.kategori,
    items: data.items,
    userId,
    sumberData: 'chat',
  })

  return await (dependencies.createPengeluaran ?? createPengeluaran)(records)
}

/**
 * Menyimpan catatan penjualan terkonfirmasi dari draft chat ke database.
 */
export async function executeIncomeWrite(
  draft,
  userId,
  userRole,
  dependencies = {},
) {
  assertDraftReady(draft, 'create_penjualan', userId)

  const payload = draft.payload

  if (payload.unknownItems?.length) {
    throw new InvariantError('Masih ada menu yang belum dikenali')
  }

  const data = await prepareIncomeDraft(
    {
      tanggal: payload.tanggal,
      sumberPesanan: payload.sumberPesanan,
      items: payload.items.map((item) => ({
        menuId: item.menuId,
        quantity: item.quantity,
      })),
    },
    userRole,
    dependencies,
  )

  const hasChanged =
    data.total !== payload.total ||
    data.items.length !== payload.items.length ||
    data.items.some((item, index) => {
      const original = payload.items[index]

      return (
        item.menuId !== original.menuId ||
        item.name !== original.name ||
        item.quantity !== original.quantity ||
        item.price !== original.price ||
        item.subtotal !== original.subtotal
      )
    })

  if (hasChanged) {
    throw new ConflictError(
      'Data atau harga menu berubah. Silakan buat draft baru.',
    )
  }

  const idTransaksi = generatePenjualanId()
  const items = data.items.map((item) => ({
    menuId: item.menuId,
    quantity: item.quantity,
  }))
  const menus = data.items.map((item) => ({
    idMenu: item.menuId,
    namaMenu: item.name,
    harga: item.price,
  }))

  const { details, totalTransaksi } = buildNewPenjualanDetails(
    idTransaksi,
    items,
    menus,
  )

  const record = {
    idTransaksi,
    userId,
    tanggal: parseDateOnly(data.tanggal),
    sumberPesanan: data.sumberPesanan,
    totalTransaksi,
    sumberData: 'chat',
    details: {
      create: details,
    },
  }

  return await (dependencies.createPenjualan ?? createPenjualan)(record)
}
