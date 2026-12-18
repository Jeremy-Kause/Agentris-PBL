import { useState } from 'react'
import { ChevronDown, Pencil } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatRupiah } from '@/utils/formatRupiah'

function TransaksiItem({
  item,
  tanggal,
  namaItem,
  jumlah = 1,
  totalHarga = 0,
  tipe = 'pemasukan',
  viewMode = 'item',
  onEdit,
}) {
  const [expanded, setExpanded] = useState(false)

  const isIncome = tipe === 'pemasukan'
  const editable = Boolean(onEdit)
  const isNotaMode = viewMode === 'nota'
  const subItems = Array.isArray(item?.items) ? item.items : []
  const canExpand = isNotaMode && isIncome && subItems.length > 1
  const channel = isIncome ? item?.sumberPesanan : item?.kategori
  const keterangan = item?.keterangan

  // Wadah sempit: kartu dua kolom (nama + meta di kiri, total + tombol edit di kanan).
  // Wadah lebar (`@2xl`): elemen yang sama tersusun berurutan sebagai kolom tabel.
  return (
    <li>
      <div
        onClick={editable ? () => onEdit?.(item) : undefined}
        className={cn(
          'grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1.5 py-3.5 @2xl:items-center @2xl:gap-4 @2xl:px-2 @2xl:py-4',
          editable
            ? 'rounded-xl transition-colors hover:bg-background/70 @2xl:grid-cols-[150px_1fr_100px_150px_64px] cursor-pointer'
            : '@2xl:grid-cols-[140px_1fr_100px_160px]',
        )}
      >
        <div
          className={cn(
            'flex flex-wrap gap-x-2.5 text-sm font-medium text-muted-foreground tabular-nums @max-2xl:col-start-1 @max-2xl:row-start-2',
            !editable && '@max-2xl:col-span-2',
          )}
        >
          <span>{tanggal}</span>
          <span className="@2xl:hidden">
            {jumlah}x{channel ? ` · ${channel}` : ''}
          </span>
        </div>

        <div className="min-w-0 @max-2xl:col-start-1 @max-2xl:row-start-1">
          <div className="flex min-w-0 flex-wrap items-center gap-2 @2xl:flex-nowrap">
            {/* Pada kartu, jenis transaksi sudah terbaca dari tanda +/- dan warna total. */}
            <span
              className={cn(
                'hidden shrink-0 rounded-full px-2.5 py-0.5 text-sm font-medium @2xl:inline-flex',
                isIncome
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-rose-50 text-rose-700',
              )}
            >
              {isIncome ? 'Masuk' : 'Keluar'}
            </span>

            <span className="text-base font-semibold text-foreground @max-2xl:line-clamp-2 @2xl:truncate">
              {namaItem}
            </span>

            {canExpand && (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation()
                  setExpanded((prev) => !prev)
                }}
                aria-expanded={expanded}
                aria-label={expanded ? 'Tutup rincian nota' : 'Lihat rincian nota'}
                className="touch-target relative inline-flex shrink-0 items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground @2xl:px-2 @2xl:py-0.5 cursor-pointer"
              >
                <span>{subItems.length} menu</span>
                <ChevronDown
                  className={cn(
                    'h-3.5 w-3.5 transition-transform',
                    expanded && 'rotate-180',
                  )}
                />
              </button>
            )}
          </div>

          {channel && (
            <p className="mt-1 hidden text-xs font-medium text-muted-foreground @2xl:block">
              {isIncome ? 'Sumber pesanan' : 'Kategori'}: {channel}
            </p>
          )}
          {editable && !isIncome && keterangan && (
            <p className="mt-1 truncate text-xs text-muted-foreground">
              {keterangan}
            </p>
          )}
        </div>

        <span className="hidden text-center text-base font-medium text-muted-foreground tabular-nums @2xl:block">
          {jumlah}x
        </span>

        <span
          className={cn(
            'text-right text-base font-bold tabular-nums @max-2xl:col-start-2 @max-2xl:row-start-1',
            isIncome ? 'text-emerald-700' : 'text-rose-600',
          )}
        >
          {isIncome ? '+' : '-'}
          {formatRupiah(totalHarga)}
        </span>

        {editable && (
          <div className="flex justify-end @max-2xl:col-start-2 @max-2xl:row-span-2 @max-2xl:row-start-1 @max-2xl:mt-7 @max-2xl:self-end">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                onEdit?.(item)
              }}
              aria-label={`Edit transaksi ${namaItem}`}
              title="Edit transaksi"
              className="grid h-9 w-9 place-items-center pointer-coarse:h-11 pointer-coarse:w-11 rounded-xl border border-border bg-card text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground cursor-pointer"
            >
              <Pencil className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {canExpand && expanded && (
        <div className="mb-3 rounded-xl border border-border bg-background/60 px-4 py-2.5 @2xl:mr-2 @2xl:ml-40">
          <ul className="divide-y divide-border/70 text-sm">
            {subItems.map((sub) => (
              <li
                key={sub.id}
                className="flex items-center justify-between gap-3 py-1.5"
              >
                <span className="truncate font-medium text-foreground">
                  {sub.namaItem}{' '}
                  <span className="text-muted-foreground">× {sub.jumlah}</span>
                </span>
                <span className="shrink-0 font-semibold text-foreground tabular-nums">
                  {formatRupiah(sub.totalHarga)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  )
}

export default TransaksiItem
