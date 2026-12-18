import { formatDateOnly, formatTimeWib } from '../../../utils/date.js'

export const formatPenjualan = (record) => {
  const details = record.details || []
  const totalItem = details.reduce((sum, d) => sum + d.jumlah, 0)

  return {
    idTransaksi: record.idTransaksi,
    tanggal: formatDateOnly(record.tanggal),
    jam: formatTimeWib(record.createdAt),
    sumberPesanan: record.sumberPesanan,
    sumberData: record.sumberData,
    totalItem,
    totalTransaksi: record.totalTransaksi,
    items: details.map((d) => ({
      idDetail: d.idDetail,
      menuId: d.idMenu,
      name: d.namaMenu,
      price: d.hargaSatuan,
      quantity: d.jumlah,
      subtotal: d.subtotal,
    })),
    createdAt: record.createdAt,
  }
}

export const formatPengeluaran = (record) => ({
  idPengeluaran: record.idPengeluaran,
  batchId: record.batchId,
  tanggal: formatDateOnly(record.tanggal),
  jam: formatTimeWib(record.createdAt),
  item: record.namaItem,
  kategori: record.kategori,
  keterangan: record.keterangan,
  harga: record.total,
  sumberData: record.sumberData,
  createdAt: record.createdAt,
})

export const flattenPenjualanItems = (penjualanList) =>
  penjualanList.flatMap((p) =>
    (p.details || []).map((d) => ({
      id: d.idDetail,
      transaksiId: p.idTransaksi,
      tanggal: formatDateOnly(p.tanggal),
      jam: formatTimeWib(p.createdAt),
      sumberPesanan: p.sumberPesanan,
      menuId: d.idMenu,
      namaItem: d.namaMenu,
      jumlah: d.jumlah,
      hargaSatuan: d.hargaSatuan,
      totalHarga: d.subtotal,
      tipe: 'pemasukan',
      createdAt: p.createdAt,
    })),
  )

export const flattenPengeluaranItems = (pengeluaranList) =>
  pengeluaranList.map((g) => ({
    id: g.idPengeluaran,
    transaksiId: g.idPengeluaran,
    tanggal: formatDateOnly(g.tanggal),
    jam: formatTimeWib(g.createdAt),
    namaItem: g.namaItem,
    kategori: g.kategori,
    keterangan: g.keterangan,
    jumlah: 1,
    totalHarga: g.total,
    tipe: 'pengeluaran',
    createdAt: g.createdAt,
  }))
