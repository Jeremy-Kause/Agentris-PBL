import { AlertCircle, CheckCircle2, X } from 'lucide-react'

const ALERT_STYLES = {
  success: {
    container: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    icon: CheckCircle2,
    iconClass: 'text-emerald-600',
  },
  error: {
    container: 'border-rose-200 bg-rose-50 text-rose-800',
    icon: AlertCircle,
    iconClass: 'text-rose-600',
  },
}

function Alert({ type = 'success', title, message, onClose, className = '' }) {
  if (!message) return null

  const style = ALERT_STYLES[type] ?? ALERT_STYLES.success
  const Icon = style.icon

  return (
    <div
      role="alert"
      className={`flex items-center gap-2.5 rounded-xl border px-4 py-2.5 text-base shadow-xs ${style.container} ${className}`}
    >
      <Icon className={`h-5 w-5 shrink-0 ${style.iconClass}`} />

      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold leading-tight">{title}</p>}
        <p className={`leading-snug ${title ? 'mt-0.5 text-sm' : 'font-medium'}`}>
          {message}
        </p>
      </div>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup notifikasi"
          className="touch-target relative rounded-lg p-0.5 opacity-70 transition-opacity hover:opacity-100 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}

export default Alert
