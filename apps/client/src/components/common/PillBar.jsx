import { NavLink } from 'react-router-dom'

const BASE_ITEM_CLASS =
  'inline-flex flex-auto items-center justify-center whitespace-nowrap rounded-full px-1 py-2 text-sm font-medium leading-tight transition-colors pointer-coarse:min-h-10 sm:flex-none sm:px-5 sm:py-2.5 sm:text-base cursor-pointer'
const ACTIVE_ITEM_CLASS = 'bg-foreground text-background'
const INACTIVE_ITEM_CLASS = 'text-muted-foreground hover:text-foreground'

function PillBar({
  items = [],
  activeValue,
  onChange,
  ariaLabel = 'Navigasi',
  className = '',
}) {
  const isRouteMode = items.some((item) => Boolean(item.to))

  if (isRouteMode) {
    return (
      <nav
        aria-label={ariaLabel}
        className={`flex w-full max-w-full items-center overflow-x-auto no-scrollbar rounded-full bg-secondary p-1 select-none sm:inline-flex sm:w-auto sm:gap-1.5 sm:p-1.5 ${className}`}
      >
        {items.map(({ label, to, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `${BASE_ITEM_CLASS} ${
                isActive ? ACTIVE_ITEM_CLASS : INACTIVE_ITEM_CLASS
              }`
            }
          >
            {label}
          </NavLink>
        ))}
      </nav>
    )
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`flex w-full items-center gap-1 rounded-full border border-border bg-card p-1 select-none sm:inline-flex sm:w-auto sm:gap-1.5 sm:p-1.5 ${className}`}
    >
      {items.map(({ label, value }) => {
        const isActive = activeValue === value
        return (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange?.(value)}
            className={`${BASE_ITEM_CLASS} ${
              isActive ? ACTIVE_ITEM_CLASS : INACTIVE_ITEM_CLASS
            }`}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}

export default PillBar
