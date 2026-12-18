import { cn } from '@/lib/utils'

function Panel({
  title,
  action,
  children,
  className = '',
  contentClassName = '',
  as: Tag = 'section',
}) {
  return (
    <Tag
      className={cn(
        'flex h-full flex-col rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6',
        className,
      )}
    >
      {(title || action) && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          {title && (
            <h2 className="text-xl font-bold text-foreground">{title}</h2>
          )}
          {action}
        </div>
      )}
      <div className={cn('mt-4 flex-1 min-h-0', contentClassName)}>
        {children}
      </div>
    </Tag>
  )
}

export default Panel
