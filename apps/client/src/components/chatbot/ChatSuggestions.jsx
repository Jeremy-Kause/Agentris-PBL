import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

function ChatSuggestions({ items = [], onSelect, className = '' }) {
  if (items.length === 0) return null

  return (
    <div
      className={cn(
        'flex scroll-fade-x no-scrollbar gap-2 overflow-x-auto overscroll-x-contain pb-0.5',
        className,
      )}
    >
      {items.map((suggestion) => (
        <Button
          key={suggestion}
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0 rounded-full border-border bg-card text-foreground hover:bg-muted pointer-coarse:h-10 pointer-coarse:px-4 cursor-pointer"
          onClick={() => onSelect?.(suggestion)}
        >
          {suggestion}
        </Button>
      ))}
    </div>
  )
}

export default ChatSuggestions
