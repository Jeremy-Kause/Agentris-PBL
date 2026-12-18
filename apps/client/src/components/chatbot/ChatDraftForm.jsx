import { useId, useState } from 'react'
import { NotebookPen, Plus } from 'lucide-react'
import DateInput from '@/components/common/DateInput'
import DropdownSelect from '@/components/common/DropdownSelect'
import { Button } from '@/components/ui/button'
import { useChatDraft } from '@/hooks/useChatDraft'
import { useMenus } from '@/hooks/useMenus'
import { CHANNEL_OPTIONS } from '@/utils/channels'
import { formatRupiah } from '@/utils/formatRupiah'
import DraftExpenseRow from './DraftExpenseRow'
import DraftIncomeRow from './DraftIncomeRow'

const NO_MENUS = []
const EXPENSE_MENUS = { ready: true }

const ACTION_BUTTON = 'pointer-coarse:h-11 pointer-coarse:flex-1 cursor-pointer'

function DraftForm({ tool, title, payload, status, menus, menuState, onSave, onReject }) {
  const fieldId = useId()
  const draft = useChatDraft(tool, payload, menus)
  const [error, setError] = useState('')
  const isProcessing = status === 'processing'

  const usedMenuIds = new Set(draft.lines.map((line) => line.menuId).filter(Boolean))
  // Menu yang sudah dipakai baris lain tidak ditawarkan lagi; jumlahnya diubah di baris itu.
  const optionsFor = (line) =>
    menus
      .filter((menu) => menu.id === line.menuId || !usedMenuIds.has(menu.id))
      .map((menu) => ({
        value: menu.id,
        label: `${menu.name} · ${formatRupiah(menu.price)}`,
      }))

  const hasFlagged =
    draft.isIncome &&
    menuState.ready &&
    draft.lines.some((line) => !line.menu && (line.unknownName || line.menuId))

  let hint = ''
  if (draft.isIncome && menuState.error) {
    hint = 'Daftar menu belum bisa dimuat.'
  } else if (hasFlagged) {
    hint = 'Pilih menu untuk item yang ditandai, atau hapus item itu, sebelum menyimpan.'
  } else if (draft.lines.length === 0) {
    hint = draft.isIncome ? 'Tambahkan minimal satu menu.' : 'Tambahkan minimal satu barang.'
  }

  const canSave = draft.canSave && menuState.ready && !isProcessing

  const handleSave = async () => {
    setError('')
    const result = await onSave?.(draft.toPayload())
    if (result && !result.ok && result.message) {
      setError(result.message)
      // Harga menu berubah: muat ulang supaya total di form sama dengan hitungan server.
      if (result.status === 409) menuState.reload?.()
    }
  }

  return (
    <section
      aria-labelledby={`${fieldId}-judul`}
      className="space-y-3 rounded-xl border border-border bg-card p-3"
    >
      <h3
        id={`${fieldId}-judul`}
        className="flex items-center gap-2 text-sm font-semibold text-foreground"
      >
        <NotebookPen className="size-4 shrink-0" aria-hidden="true" />
        {title}
      </h3>

      {draft.lines.length > 0 && (
        <ul className="space-y-2">
          {draft.lines.map((line, index) =>
            draft.isIncome ? (
              <DraftIncomeRow
                key={line.key}
                index={index}
                line={line}
                options={optionsFor(line)}
                menusReady={menuState.ready}
                disabled={isProcessing}
                onSelectMenu={(menuId) =>
                  draft.updateRow(line.key, { menuId, unknownName: null })
                }
                onQuantityChange={(quantity) =>
                  draft.updateRow(line.key, { quantity: Math.max(1, quantity) })
                }
                onRemove={() => draft.removeRow(line.key)}
              />
            ) : (
              <DraftExpenseRow
                key={line.key}
                index={index}
                line={line}
                disabled={isProcessing}
                onItemChange={(item) => draft.updateRow(line.key, { item })}
                onHargaChange={(harga) => draft.updateRow(line.key, { harga })}
                onRemove={() => draft.removeRow(line.key)}
              />
            ),
          )}
        </ul>
      )}

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={draft.addRow}
        disabled={isProcessing || (draft.isIncome && !menuState.ready)}
        className="pointer-coarse:h-11 cursor-pointer"
      >
        <Plus />
        {draft.isIncome ? 'Tambah menu' : 'Tambah barang'}
      </Button>

      <div className="grid gap-3 sm:grid-cols-2">
        <DateInput
          id={`${fieldId}-tanggal`}
          value={draft.tanggal}
          onChange={draft.setTanggal}
          layout="stacked"
        />
        <div className="flex min-w-0 flex-col gap-1.5">
          <span
            id={`${fieldId}-kanal`}
            className="text-base font-semibold text-foreground"
          >
            {draft.isIncome ? 'Pembeli' : 'Kategori'}
          </span>
          <DropdownSelect
            value={draft.channel}
            onChange={draft.setChannel}
            options={CHANNEL_OPTIONS}
            ariaLabel={draft.isIncome ? 'Pembeli' : 'Kategori pengeluaran'}
            align="start"
            disabled={isProcessing}
            className="h-11 w-full min-w-0"
          />
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-border pt-2.5">
        <span className="text-base font-semibold text-foreground">Total</span>
        <span className="text-lg font-extrabold text-foreground">
          {formatRupiah(draft.total)}
        </span>
      </div>

      {hint && (
        <p role="status" className="text-sm text-muted-foreground">
          {hint}
          {draft.isIncome && menuState.error && (
            <button
              type="button"
              onClick={menuState.reload}
              className="ml-1 font-semibold text-foreground underline underline-offset-2 cursor-pointer"
            >
              Coba lagi
            </button>
          )}
        </p>
      )}

      {error && (
        <p role="alert" className="text-sm font-medium text-rose-700">
          {error}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isProcessing}
          onClick={onReject}
          className={ACTION_BUTTON}
        >
          Batal
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={!canSave}
          onClick={handleSave}
          className={ACTION_BUTTON}
        >
          {isProcessing ? 'Menyimpan...' : 'Simpan'}
        </Button>
      </div>
    </section>
  )
}

function IncomeDraftForm(props) {
  const { activeMenus, loading, error, reload } = useMenus()
  const menuState = { ready: !loading && !error, error, reload }

  return <DraftForm {...props} menus={activeMenus} menuState={menuState} />
}

// Form draft dari chat. Tidak ada yang tersimpan sebelum Simpan ditekan.
function ChatDraftForm(props) {
  if (props.tool === 'create_penjualan') {
    return <IncomeDraftForm {...props} />
  }

  return <DraftForm {...props} menus={NO_MENUS} menuState={EXPENSE_MENUS} />
}

export default ChatDraftForm
