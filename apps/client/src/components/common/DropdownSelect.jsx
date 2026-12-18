import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

function DropdownSelect({
  value,
  onChange,
  options = [],
  ariaLabel,
  icon = null,
  placeholder = 'Pilih...',
  align = 'end',
  disabled = false,
  className = '',
}) {
  const selectedOption = options.find((option) => option.value === value)

  return (
    <Select
      value={value}
      onValueChange={(nextValue) => {
        if (nextValue != null) {
          onChange?.(nextValue)
        }
      }}
      items={options}
      disabled={disabled}
    >
      <SelectTrigger
        aria-label={ariaLabel}
        className={cn('min-w-40', className)}
      >
        <span className="flex min-w-0 items-center gap-2">
          {icon && (
            <span className="shrink-0 text-muted-foreground">{icon}</span>
          )}
          <SelectValue placeholder={placeholder}>
            {selectedOption?.label ?? placeholder}
          </SelectValue>
        </span>
      </SelectTrigger>

      <SelectContent align={align}>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export default DropdownSelect
