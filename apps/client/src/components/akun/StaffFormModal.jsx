import { useState } from 'react'
import { X } from 'lucide-react'
import FormField from '@/components/auth/FormField'
import PasswordInput from '@/components/auth/PasswordInput'
import TextInput from '@/components/auth/TextInput'
import Alert from '@/components/common/Alert'
import Modal from '@/components/common/Modal'
import { validateNewAccount } from '@/utils/authValidation'
import { fieldA11yProps } from '@/utils/fieldA11y'

const INITIAL_VALUES = { nama: '', email: '', password: '', confirmPassword: '' }
const PASSWORD_HINT = 'Minimal 8 karakter. Berikan langsung ke staf, jangan lewat grup.'

function StaffFormModal({ onClose, onSave }) {
  const [values, setValues] = useState(INITIAL_VALUES)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleChange = (event) => {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: undefined }))
    setFormError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (submitting) return

    const validationErrors = validateNewAccount(values)
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      return
    }

    setSubmitting(true)
    const result = await onSave?.({
      nama: values.nama.trim(),
      email: values.email.trim().toLowerCase(),
      password: values.password,
    })

    if (result && !result.ok) {
      setFormError(result.error)
      setSubmitting(false)
    }
  }

  return (
    <Modal labelledBy="staff-modal-title" onClose={onClose}>
      <div className="flex shrink-0 items-center justify-between border-b border-border px-5 py-3.5 sm:px-6 sm:py-4">
        <div>
          <h2 id="staff-modal-title" className="text-xl font-bold text-foreground">
            Tambah Akun Staf
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Staf masuk memakai email dan password ini.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup form akun staf"
          className="touch-target relative -mr-2 grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted-foreground sm:mr-0 transition-colors hover:bg-secondary hover:text-foreground cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6 sm:py-5">
          {formError && <Alert type="error" message={formError} className="text-sm" />}

          <FormField id="staff-nama" label="Nama" error={errors.nama}>
            <TextInput
              {...fieldA11yProps('staff-nama', errors.nama)}
              name="nama"
              autoComplete="off"
              placeholder="Nama staf"
              value={values.nama}
              onChange={handleChange}
              disabled={submitting}
              autoFocus
            />
          </FormField>

          <FormField id="staff-email" label="Email" error={errors.email}>
            <TextInput
              {...fieldA11yProps('staff-email', errors.email)}
              name="email"
              type="email"
              autoComplete="off"
              inputMode="email"
              placeholder="nama@email.com"
              value={values.email}
              onChange={handleChange}
              disabled={submitting}
            />
          </FormField>

          <FormField
            id="staff-password"
            label="Password"
            error={errors.password}
            hint={PASSWORD_HINT}
          >
            <PasswordInput
              {...fieldA11yProps('staff-password', errors.password, PASSWORD_HINT)}
              name="password"
              autoComplete="new-password"
              placeholder="Buat password"
              value={values.password}
              onChange={handleChange}
              disabled={submitting}
            />
          </FormField>

          <FormField id="staff-confirm" label="Ulangi password" error={errors.confirmPassword}>
            <PasswordInput
              {...fieldA11yProps('staff-confirm', errors.confirmPassword)}
              name="confirmPassword"
              autoComplete="new-password"
              placeholder="Ketik ulang password"
              value={values.confirmPassword}
              onChange={handleChange}
              disabled={submitting}
            />
          </FormField>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-border px-5 py-3.5 sm:px-6 sm:py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-border bg-card px-4 py-2.5 text-base font-semibold text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
          >
            Batal
          </button>

          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-primary px-5 py-2.5 text-base font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export default StaffFormModal
