import { MessageCircle, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

function ChatToggleButton({
  isOpen = false,
  onClick,
  label = 'Catat lewat chat',
  controlsId,
  className = '',
}) {
  return (
    <Button
      type="button"
      onClick={onClick}
      aria-expanded={isOpen}
      aria-controls={controlsId}
      aria-label={isOpen ? 'Tutup jendela chat' : label}
      className={cn(
        // Menciut jadi ikon di layar pendek dan saat bar pesanan tampil di HP/tablet.
        'short:w-14 short:px-0 in-[html:has([data-basket-bar])]:max-lg:w-14 in-[html:has([data-basket-bar])]:max-lg:px-0',
        'relative h-14 gap-2 rounded-full bg-primary px-4 text-base font-semibold text-primary-foreground shadow-lg shadow-primary/30 transition-all duration-200 hover:scale-105 hover:bg-primary/90 active:scale-95 cursor-pointer',
        isOpen && 'w-14 px-0',
        className,
      )}
    >
      <MessageCircle
        className={cn(
          'size-6 transition-all duration-200',
          isOpen ? 'scale-0 rotate-90 opacity-0' : 'scale-100 rotate-0 opacity-100',
        )}
      />
      {!isOpen && (
        <span className="pr-1 short:hidden in-[html:has([data-basket-bar])]:max-lg:hidden">
          {label}
        </span>
      )}
      <X
        className={cn(
          'absolute size-6 transition-all duration-200',
          isOpen ? 'scale-100 rotate-0 opacity-100' : 'scale-0 -rotate-90 opacity-0',
        )}
      />
    </Button>
  )
}

export default ChatToggleButton
