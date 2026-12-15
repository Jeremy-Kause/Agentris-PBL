import { useEffect } from 'react'
import { cn } from '@/lib/utils'

const VARIANTS = {
  // Form: menempel di bawah layar pada mobile, di tengah mulai `sm`.
  sheet: {
    overlay: 'z-[45] items-end bg-foreground/40 sm:items-center sm:p-4',
    panel:
      'flex max-h-[92dvh] flex-col overflow-hidden rounded-t-2xl slide-in-from-bottom-8 sm:max-h-[90dvh] sm:rounded-2xl sm:zoom-in-95 sm:slide-in-from-bottom-0',
  },
  // Konfirmasi: selalu di tengah dan berada di atas sheet.
  dialog: {
    overlay: 'z-[46] items-center bg-foreground/50 p-4',
    panel:
      'max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl p-5 zoom-in-95 sm:p-6',
  },
}

function Modal({
  labelledBy,
  onClose,
  variant = 'sheet',
  className = '',
  children,
}) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose?.()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const { overlay, panel } = VARIANTS[variant]

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      data-scroll-lock="modal"
      className={cn(
        'fixed inset-0 flex justify-center backdrop-blur-[2px]',
        overlay,
      )}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose?.()
        }
      }}
    >
      <div
        className={cn(
          'w-full max-w-md overscroll-contain border border-border bg-card shadow-2xl animate-in fade-in duration-150',
          panel,
          className,
        )}
      >
        {children}
      </div>
    </div>
  )
}

export default Modal
