function TerlarisItem({ rank, name, sold = 0, percentage = 0 }) {
  const safePercent = Math.min(100, Math.max(0, percentage))

  return (
    <li className="space-y-2 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-secondary text-sm font-bold text-foreground">
            {rank}
          </span>
          <span className="truncate text-base font-semibold text-foreground">
            {name}
          </span>
        </div>

        <span className="shrink-0 text-sm font-semibold text-foreground tabular-nums">
          {sold} terjual
        </span>
      </div>

      <div className="h-2.5 w-full overflow-hidden rounded-full bg-background">
        <div
          className="h-full rounded-full bg-foreground/80 transition-all duration-300"
          style={{ width: `${safePercent}%` }}
        />
      </div>
    </li>
  )
}

export default TerlarisItem
