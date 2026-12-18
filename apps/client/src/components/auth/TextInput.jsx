import { cn } from '@/lib/utils'

// Gaya disamakan dengan input form Catatan (ExpenseItemRow, Search).
function TextInput({ className, ...props }) {
  return (
    <input
      className={cn(
        'w-full rounded-xl border border-border bg-card px-4 py-3 text-base text-foreground placeholder:text-muted-foreground/70 focus:border-foreground/50 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-destructive',
        className,
      )}
      {...props}
    />
  )
}

export default TextInput
