import { useState } from 'react'
import { Trash2, X } from 'lucide-react'
import FormField from '@/components/auth/FormField'
import TextInput from '@/components/auth/TextInput'
import DropdownSelect from '@/components/common/DropdownSelect'
import Modal from '@/components/common/Modal'
import { cn } from '@/lib/utils'

const OTHER_CATEGORY = '__lainnya__'

function MenuFormModal({
  menu = null,
  categories = [],
  onClose,
  onSave,
  onRequestDelete,
}) {
  const isEditing = Boolean(menu)

  const initialCategory = menu?.kategori ?? categories[0] ?? ''
  const startsAsOther =
    !initialCategory || !categories.includes(initialCategory)

  const [name, setName] = useState(menu?.name ?? '')
  const [categoryChoice, setCategoryChoice] = useState(
    startsAsOther ? OTHER_CATEGORY : initialCategory,
  )
  const [customCategory, setCustomCategory] = useState(
    startsAsOther ? initialCategory : '',
  )
  const [price, setPrice] = useState(
    menu?.price !== undefined ? String(menu.price) : '',
  )
  const [aktif, setAktif] = useState(menu ? menu.aktif !== false : true)
  const [errors, setErrors] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  const isOtherCategory = categoryChoice === OTHER_CATEGORY
  const kategori = isOtherCategory ? customCategory : categoryChoice

  const categoryOptions = [
    ...categories.map((cat) => ({ label: cat, value: cat })),
    { label: 'Lainnya…', value: OTHER_CATEGORY },
  ]

  const clearError = (field) =>
    setErrors((prev) => ({ ...prev, [field]: undefined }))

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isSubmitting) return

    const nextErrors = {}
    if (!name.trim()) {
      nextErrors.name = 'Nama menu wajib diisi.'
    } else if (name.trim().length > 100) {
      nextErrors.name = 'Nama menu maksimal 100 karakter.'
    }

    if (!kategori.trim()) {
      nextErrors.kategori = 'Kategori wajib diisi.'
    } else if (kategori.trim().length > 50) {
      nextErrors.kategori = 'Kategori maksimal 50 karakter.'
    }

    const parsedPrice = Number(price)
    if (price === '' || !Number.isFinite(parsedPrice) || parsedPrice < 0) {
      nextErrors.price = 'Masukkan harga valid (minimal Rp0).'
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    setIsSubmitting(true)
    const result = await onSave?.({
      id: menu?.id,
      name: name.trim(),
      kategori: kategori.trim(),
      price: Math.round(parsedPrice),
      aktif,
    })
    setIsSubmitting(false)

    if (result && !result.ok && result.error) {
      setErrors({ name: result.error })
    }
  }

  return (
    <Modal labelledBy="menu-modal-title" onClose={onClose}>
      <div className="flex shrink-0 items-center justify-between border-b border-border px-5 py-3.5 sm:px-6 sm:py-4">
        <div>
          <h2
            id="menu-modal-title"
            className="text-xl font-bold text-foreground"
          >
            {isEditing ? 'Edit Menu' : 'Tambah Menu Baru'}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {isEditing
              ? 'Perbarui nama, kategori, atau harga menu.'
              : 'Menu baru otomatis tersedia di kasir.'}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup form menu"
          className="touch-target relative -mr-2 grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted-foreground sm:mr-0 transition-colors hover:bg-secondary hover:text-foreground cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6 sm:py-5">
          <FormField id="menu-name" label="Nama menu" error={errors.name}>
            <TextInput
              id="menu-name"
              type="text"
              value={name}
              onChange={(event) => {
                setName(event.target.value)
                clearError('name')
              }}
              placeholder="Contoh: Soto Ayam"
              maxLength={100}
              aria-invalid={Boolean(errors.name)}
              autoFocus
            />
          </FormField>

          <FormField
            id="menu-category"
            label="Kategori"
            error={errors.kategori}
          >
            <DropdownSelect
              value={categoryChoice}
              onChange={(value) => {
                setCategoryChoice(value)
                clearError('kategori')
              }}
              options={categoryOptions}
              ariaLabel="Pilih kategori menu"
              align="start"
              className="w-full"
            />

            {isOtherCategory && (
              <TextInput
                id="menu-category-custom"
                type="text"
                value={customCategory}
                onChange={(event) => {
                  setCustomCategory(event.target.value)
                  clearError('kategori')
                }}
                placeholder="Tulis kategori baru, mis. Gorengan"
                maxLength={50}
                aria-label="Kategori baru"
                aria-invalid={Boolean(errors.kategori)}
              />
            )}
          </FormField>

          <FormField id="menu-price" label="Harga" error={errors.price}>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-base font-medium text-muted-foreground">
                Rp
              </span>
              <input
                id="menu-price"
                type="number"
                min="0"
                step="500"
                inputMode="numeric"
                value={price}
                onChange={(event) => {
                  setPrice(event.target.value)
                  clearError('price')
                }}
                placeholder="10000"
                aria-invalid={Boolean(errors.price)}
                className="w-full rounded-xl border border-border bg-card py-3 pr-4 pl-11 text-base text-foreground tabular-nums placeholder:text-muted-foreground/70 focus:border-foreground/50 focus:outline-none aria-invalid:border-destructive"
              />
            </div>
          </FormField>

          {isEditing && (
            <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-background/60 px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Tersedia di kasir
                </p>
                <p className="text-xs text-muted-foreground">
                  {aktif ? 'Menu tampil di kasir.' : 'Ditandai habis.'}
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={aktif}
                aria-label="Status ketersediaan menu"
                onClick={() => setAktif((prev) => !prev)}
                className={cn(
                  'touch-target relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer',
                  aktif ? 'bg-emerald-600' : 'bg-secondary',
                )}
              >
                <span
                  className={cn(
                    'inline-block h-5 w-5 rounded-full bg-card shadow-xs transition-transform',
                    aktif ? 'translate-x-5.5' : 'translate-x-0.5',
                  )}
                />
              </button>
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border px-5 py-3.5 sm:px-6 sm:py-4">
          {isEditing ? (
            <button
              type="button"
              onClick={() => onRequestDelete?.(menu)}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-rose-600 transition-colors hover:bg-rose-50 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
              <span>Hapus</span>
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-border bg-card px-4 py-2.5 text-base font-semibold text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
            >
              Batal
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-primary px-5 py-2.5 text-base font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  )
}

export default MenuFormModal
