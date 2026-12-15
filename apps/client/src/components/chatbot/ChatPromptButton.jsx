import { ArrowUp } from 'lucide-react'
import { useChat } from '@/hooks/useChat'
import { cn } from '@/lib/utils'

// Tampil seperti kolom ketik, tetapi mengetiknya dilakukan di jendela chat.
function ChatPromptButton({ children, arrowClassName = '', className = '' }) {
  const { openChat } = useChat()

  return (
    <button
      type="button"
      onClick={() => openChat()}
      className={cn(
        'flex h-13 w-full min-w-0 items-center gap-3 rounded-xl border border-border bg-card pr-2 pl-4 text-left text-base text-muted-foreground transition-colors hover:border-foreground/30 cursor-text',
        className,
      )}
    >
      <span className="min-w-0 flex-1 truncate">{children}</span>
      <span
        aria-hidden="true"
        className={cn(
          'grid size-9 shrink-0 place-items-center rounded-full bg-foreground text-background',
          arrowClassName,
        )}
      >
        <ArrowUp className="size-4.5" />
      </span>
    </button>
  )
}

export default ChatPromptButton
