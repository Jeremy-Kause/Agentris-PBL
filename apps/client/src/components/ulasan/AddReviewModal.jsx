import { useState } from 'react'
import { X } from 'lucide-react'
import FormField from '@/components/auth/FormField'
import TextInput from '@/components/auth/TextInput'
import DateInput from '@/components/common/DateInput'
import DropdownSelect from '@/components/common/DropdownSelect'
import Modal from '@/components/common/Modal'
import { getTodayLocalDate } from '@/utils/date'
import { SOURCE_OPTIONS } from '@/utils/reviews'
import StarRating from './StarRating'

const RATING_LABELS = {
  1: 'Sangat kurang',
  2: 'Kurang puas',
  3: 'Cukup baik',
  4: 'Puas',
  5: 'Sangat puas',
}

function AddReviewModal({ onClose, onSubmit }) {
  const [sumber, setSumber] = useState('google_maps')
  const [namaPelanggan, setNamaPelanggan] = useState('')
  const [rating, setRating] = useState(5)
  const [tanggal, setTanggal] = useState(getTodayLocalDate)
  const [isiUlasan, setIsiUlasan] = useState('')
  const [errors, setErrors] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isSubmitting) return

    const nextErrors = {}
    if (isiUlasan.trim().length < 5) {
      nextErrors.isiUlasan = 'Isi ulasan minimal 5 karakter.'
    }
    if (!tanggal) {
      nextErrors.tanggal = 'Tanggal ulasan wajib diisi.'
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    setIsSubmitting(true)
    const result = await onSubmit?.({
      sumber,
      namaPelanggan,
      rating,
      isiUlasan,
      tanggal,
    })
    setIsSubmitting(false)

    if (result && !result.ok) {
      setErrors({ isiUlasan: result.error })
    }
  }

  return (
    <Modal labelledBy="add-review-title" onClose={onClose}>
      <div className="flex shrink-0 items-center justify-between border-b border-border px-5 py-3.5 sm:px-6 sm:py-4">
        <div>
          <h2
            id="add-review-title"
            className="text-xl font-bold text-foreground"
          >
            Tambah Ulasan
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Sentimen ulasan dianalisis otomatis oleh AI.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup form ulasan"
          className="touch-target relative -mr-2 grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted-foreground sm:mr-0 transition-colors hover:bg-secondary hover:text-foreground cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex flex-1 min-h-0 flex-col"
      >
        <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6 sm:py-5">
          <FormField id="review-source" label="Sumber ulasan">
            <DropdownSelect
              value={sumber}
              onChange={setSumber}
              options={SOURCE_OPTIONS}
              ariaLabel="Sumber ulasan"
              align="start"
              className="w-full"
            />
          </FormField>

          <FormField
            id="review-customer"
            label="Nama pelanggan"
            hint="Opsional — kosongkan untuk menjaga anonimitas pengulas."
          >
            <TextInput
              id="review-customer"
              type="text"
              value={namaPelanggan}
              onChange={(event) => setNamaPelanggan(event.target.value)}
              placeholder="Kosongkan jika anonim"
              maxLength={100}
            />
          </FormField>

          <FormField
            id="review-rating"
            label="Rating bintang"
            hint="Opsional — klik Kosongkan jika ulasan tidak mencantumkan rating."
          >
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-xl border border-border bg-background/60 px-3 py-2.5 sm:px-4">
              <StarRating
                value={rating ?? 0}
                size="lg"
                interactive
                onChange={(nextStar) => setRating(nextStar)}
              />
              {rating !== null ? (
                <div className="flex items-center gap-3 px-1 sm:gap-2 sm:px-0">
                  <span className="text-sm font-semibold text-foreground">
                    {RATING_LABELS[rating]}
                  </span>
                  <button
                    type="button"
                    onClick={() => setRating(null)}
                    className="touch-target relative text-xs font-medium text-muted-foreground underline hover:text-foreground cursor-pointer"
                  >
                    Kosongkan
                  </button>
                </div>
              ) : (
                <span className="text-sm text-muted-foreground">
                  Tanpa rating
                </span>
              )}
            </div>
          </FormField>

          <DateInput
            id="review-date"
            label="Tanggal ulasan"
            layout="stacked"
            value={tanggal}
            onChange={(value) => {
              setTanggal(value)
              setErrors((prev) => ({ ...prev, tanggal: undefined }))
            }}
          />
          {errors.tanggal && (
            <p className="text-sm text-destructive">{errors.tanggal}</p>
          )}

          <FormField
            id="review-content"
            label="Isi ulasan"
            error={errors.isiUlasan}
          >
            <textarea
              id="review-content"
              rows={4}
              maxLength={2000}
              value={isiUlasan}
              onChange={(event) => {
                setIsiUlasan(event.target.value)
                setErrors((prev) => ({ ...prev, isiUlasan: undefined }))
              }}
              placeholder="Salin atau tulis teks ulasan pelanggan di sini..."
              aria-invalid={Boolean(errors.isiUlasan)}
              className="w-full resize-none rounded-xl border border-border bg-card px-4 py-3 text-base text-foreground placeholder:text-muted-foreground/70 focus:border-foreground/50 focus:outline-none aria-invalid:border-destructive"
            />
          </FormField>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-3 border-t border-border px-5 py-3.5 sm:px-6 sm:py-4">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-border bg-card px-5 py-3 text-base sm:flex-none font-semibold text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
          >
            Batal
          </button>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex-[2] rounded-xl bg-primary px-6 py-3 text-base sm:flex-none font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
          >
            {isSubmitting ? 'Menyimpan...' : 'Simpan Ulasan'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export default AddReviewModal
