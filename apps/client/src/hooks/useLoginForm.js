import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { getErrorMessage } from '@/apis/axiosClient'
import { useAuth } from '@/hooks/useAuth'
import { validateLogin } from '@/utils/authValidation'

export function useLoginForm() {
  const location = useLocation()
  const navigate = useNavigate()
  const { login, sessionExpired, clearSessionExpired } = useAuth()

  const [values, setValues] = useState({
    email: '',
    password: '',
  })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const notice = sessionExpired
    ? { type: 'error', message: 'Sesi kamu sudah berakhir. Silakan masuk kembali.' }
    : null

  const handleChange = (event) => {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: undefined }))
    setFormError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    const validationErrors = validateLogin(values)
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors)
      return
    }

    setSubmitting(true)
    setFormError('')
    try {
      await login({
        email: values.email.trim().toLowerCase(),
        password: values.password,
      })
      clearSessionExpired()
      navigate(location.state?.from?.pathname || '/', { replace: true })
    } catch (error) {
      setFormError(getErrorMessage(error, 'Gagal masuk. Silakan coba lagi.'))
      setSubmitting(false)
    }
  }

  return {
    values,
    errors,
    formError,
    notice,
    submitting,
    handleChange,
    handleSubmit,
  }
}
