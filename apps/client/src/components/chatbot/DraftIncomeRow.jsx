import { Minus, Plus, Trash2, TriangleAlert } from 'lucide-react'
import DropdownSelect from '@/components/common/DropdownSelect'
import { cn } from '@/lib/utils'
import { formatRupiah } from '@/utils/formatRupiah'

const ICON_BUTTON =
  'grid size-8 shrink-0 place-items-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40 pointer-coarse:size-11 cursor-pointer'

function DraftIncomeRow({
  index,
  line,
  options,
  menusReady,
  disabled,
  onSelectMenu,
  onQuantityChange,
  onRemove,
}) {
  // Disorot bila AI tidak mengenali menunya, atau menunya sudah dinonaktifkan.
  const needsAttention =
    menusReady && !line.menu && Boolean(line.unknownName || line.menuId)
  const label = line.menu?.name ?? line.unknownName ?? `item ${index + 1}`

  return (
    <li
      className={cn(
        'space-y-2 rounded-lg border p-2.5',
        needsAttention ? 'border-amber-400 bg-amber-50' : 'border-border',
      )}
    >
      {needsAttention && (
        <p className="flex items-start gap-1.5 text-sm text-amber-900">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {line.unknownName
            ? `“${line.unknownName}” belum dikenali. Pilih menu yang sesuai atau hapus.`
            : 'Menu ini sudah tidak tersedia. Pilih menu lain atau hapus.'}
        </p>
      )}

      <DropdownSelect
        value={line.menu ? line.menuId : null}
        onChange={onSelectMenu}
        options={options}
        ariaLabel={`Menu untuk ${label}`}
        placeholder={menusReady ? 'Pilih menu' : 'Memuat menu…'}
        align="start"
        disabled={disabled || !menusReady}
        className="w-full min-w-0 bg-card"
      />

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onQuantityChange(line.quantity - 1)}
          disabled={disabled || line.quantity <= 1}
          aria-label={`Kurangi jumlah ${label}`}
          className={ICON_BUTTON}
        >
          <Minus className="size-4" />
        </button>
        <span className="min-w-6 text-center text-base font-bold text-foreground">
          {line.quantity}
        </span>
        <button
          type="button"
          onClick={() => onQuantityChange(line.quantity + 1)}
          disabled={disabled}
          aria-label={`Tambah jumlah ${label}`}
          className={cn(ICON_BUTTON, 'border-transparent bg-secondary')}
        >
          <Plus className="size-4" />
        </button>

        <span className="ml-auto truncate text-sm font-semibold text-foreground">
          {line.menu ? formatRupiah(line.subtotal) : '–'}
        </span>

        <button
          type="button"
          onClick={onRemove}
          disabled={disabled}
          aria-label={`Hapus ${label}`}
          className={cn(ICON_BUTTON, 'rounded-lg text-muted-foreground hover:text-rose-600')}
        >
          <Trash2 className="size-4" />
        </button>
      </div>
    </li>
  )
}

export default DraftIncomeRow
