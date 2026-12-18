import { cn } from '@/lib/utils'

function EmptyState({ message, className = '' }) {
  return (
    <div
      className={cn(
        'flex h-full min-h-40 items-center justify-center px-4 text-center',
        className,
      )}
    >
      <p className="text-base text-muted-foreground">{message}</p>
    </div>
  )
}

export default EmptyState
