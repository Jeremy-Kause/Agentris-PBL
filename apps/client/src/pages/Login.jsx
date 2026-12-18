import { Loader2 } from 'lucide-react'
import AuthLayout from '@/components/auth/AuthLayout'
import FormField from '@/components/auth/FormField'
import PasswordInput from '@/components/auth/PasswordInput'
import TextInput from '@/components/auth/TextInput'
import Alert from '@/components/common/Alert'
import { useLoginForm } from '@/hooks/useLoginForm'
import { fieldA11yProps } from '@/utils/fieldA11y'

function Login() {
  const { values, errors, formError, notice, submitting, handleChange, handleSubmit } =
    useLoginForm()

  return (
    <AuthLayout
      title="Masuk"
      description="Masuk untuk mencatat dan melihat transaksi warungmu."
      footer="Belum punya akun? Minta pemilik warung membuatkan akun untukmu."
    >
      {(formError || notice) && (
        <Alert
          type={formError ? 'error' : notice.type}
          message={formError || notice.message}
          className="mb-5 text-sm"
        />
      )}

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <FormField id="email" label="Email" error={errors.email}>
          <TextInput
            {...fieldA11yProps('email', errors.email)}
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="nama@email.com"
            value={values.email}
            onChange={handleChange}
            disabled={submitting}
          />
        </FormField>

        <FormField id="password" label="Password" error={errors.password}>
          <PasswordInput
            {...fieldA11yProps('password', errors.password)}
            name="password"
            autoComplete="current-password"
            placeholder="Masukkan password"
            value={values.password}
            onChange={handleChange}
            disabled={submitting}
          />
        </FormField>

        <button
          type="submit"
          disabled={submitting}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-8 py-3 text-base font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitting ? 'Memproses...' : 'Masuk'}
        </button>
      </form>
    </AuthLayout>
  )
}

export default Login
