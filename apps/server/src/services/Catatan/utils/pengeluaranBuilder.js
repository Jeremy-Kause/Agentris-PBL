import { parseDateOnly } from '../../../utils/date.js'
import { generateBatchId, generatePengeluaranId } from '../../../utils/idGenerator.js'

export const buildPengeluaranRecords = ({
  tanggal,
  kategori,
  items,
  userId = null,
  sumberData = 'aplikasi',
}) => {
  const batchId = items.length > 1 ? generateBatchId() : null
  const parsedDate = parseDateOnly(tanggal)

  const records = items.map((item) => ({
    idPengeluaran: generatePengeluaranId(),
    batchId,
    userId,
    tanggal: parsedDate,
    namaItem: item.item,
    kategori,
    keterangan: item.keterangan || null,
    total: item.harga,
    sumberData,
  }))

  return { batchId, records }
}
