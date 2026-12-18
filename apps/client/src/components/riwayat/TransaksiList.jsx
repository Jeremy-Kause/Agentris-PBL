import EmptyState from '@/components/common/EmptyState'
import { cn } from '@/lib/utils'
import TransaksiItem from './TransaksiItem'

function TransaksiList({ items = [], viewMode = 'item', onEdit, emptyMessage }) {
  if (emptyMessage || items.length === 0) {
    return (
      <EmptyState
        message={emptyMessage || 'Belum ada riwayat transaksi pada filter ini.'}
        className="min-h-48"
      />
    )
  }

  const editable = Boolean(onEdit)
  const isNotaMode = viewMode === 'nota'

  return (
    <div className="@container">
      <div
        className={cn(
          'sticky top-0 z-10 hidden gap-4 border-b border-border bg-card px-2 py-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground @2xl:grid',
          editable
            ? '@2xl:grid-cols-[150px_1fr_100px_150px_64px]'
            : '@2xl:grid-cols-[140px_1fr_100px_160px]',
        )}
      >
        <span>Tanggal</span>
        <span>{isNotaMode ? 'Transaksi / Nota' : 'Nama Item'}</span>
        <span className="text-center">{isNotaMode ? 'Item' : 'Jumlah'}</span>
        <span className="text-right">Total</span>
        {editable && <span className="text-right">Aksi</span>}
      </div>

      <ul className="divide-y divide-border">
        {items.map((item) => (
          <TransaksiItem
            key={item.id}
            item={item}
            tanggal={item.tanggal}
            namaItem={item.namaItem}
            jumlah={item.jumlah}
            totalHarga={item.totalHarga}
            tipe={item.tipe}
            viewMode={viewMode}
            onEdit={onEdit}
          />
        ))}
      </ul>
    </div>
  )
}

export default TransaksiList
