import { Search as SearchIcon, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { handleInputChange } from '@/utils/handleInputChange'

function Search({
  value = '',
  onChange,
  placeholder = 'Cari menu...',
  className = '',
}) {
  return (
    <div className={cn('relative w-full sm:w-72 md:w-80', className)}>
      <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
      <input
        type="text"
        value={value}
        onChange={handleInputChange(onChange)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full rounded-xl border border-border bg-card py-2.5 pr-10 pl-11 text-base text-ellipsis text-foreground placeholder:text-muted-foreground/70 focus:border-foreground/50 focus:outline-none"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange?.('')}
          aria-label="Hapus pencarian"
          className="touch-target absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-background hover:text-foreground cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}

export default Search
