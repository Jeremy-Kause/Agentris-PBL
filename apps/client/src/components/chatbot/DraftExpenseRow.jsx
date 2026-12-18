import { Trash2 } from 'lucide-react'
import { handleInputChange } from '@/utils/handleInputChange'

const INPUT =
  'w-full rounded-lg border border-border bg-card text-base text-foreground placeholder:text-muted-foreground/70 focus:border-foreground/50 focus:outline-none aria-invalid:border-rose-400 disabled:opacity-60'

function DraftExpenseRow({
  index,
  line,
  disabled,
  onItemChange,
  onHargaChange,
  onRemove,
}) {
  const label = line.item.trim() || `barang ${index + 1}`

  return (
    <li className="space-y-2 rounded-lg border border-border p-2.5">
      <input
        type="text"
        value={line.item}
        onChange={handleInputChange(onItemChange)}
        placeholder="Nama barang"
        maxLength={150}
        disabled={disabled}
        aria-label={`Nama barang ${index + 1}`}
        aria-invalid={!line.validName}
        className={`${INPUT} px-3 py-2`}
      />

      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-base font-medium text-muted-foreground">
            Rp
          </span>
          <input
            type="number"
            min="1"
            step="500"
            inputMode="numeric"
            value={line.harga}
            onChange={handleInputChange(onHargaChange)}
            placeholder="50000"
            disabled={disabled}
            aria-label={`Harga ${label}`}
            aria-invalid={!line.validHarga}
            className={`${INPUT} py-2 pr-3 pl-10`}
          />
        </div>

        <button
          type="button"
          onClick={onRemove}
          disabled={disabled}
          aria-label={`Hapus ${label}`}
          className="grid size-8 shrink-0 place-items-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-secondary hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40 pointer-coarse:size-11 cursor-pointer"
        >
          <Trash2 className="size-4" />
        </button>
      </div>
    </li>
  )
}

export default DraftExpenseRow
