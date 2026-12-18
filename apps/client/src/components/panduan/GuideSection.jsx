import { ChevronDown } from 'lucide-react'
import Emphasis from './Emphasis'

function GuideSection({ section, defaultOpen = false, children }) {
  const { id, icon: Icon, title, summary, image, steps = [], tips = [] } = section

  return (
    <details
      id={id}
      open={defaultOpen}
      className="group scroll-mt-24 rounded-2xl border border-border bg-card shadow-xs"
    >
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-4 sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-foreground">
          <Icon className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-bold text-foreground sm:text-lg">{title}</span>
          <span className="block text-sm text-muted-foreground">{summary}</span>
        </span>
        <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>

      <div className="border-t border-border px-4 py-4 sm:px-5 sm:py-5">
        <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_240px] md:items-start">
          <ol className="space-y-3">
            {steps.map((step, index) => (
              <li key={step} className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-foreground text-sm font-semibold text-background">
                  {index + 1}
                </span>
                <p className="pt-0.5 text-base leading-relaxed text-muted-foreground">
                  <Emphasis text={step} />
                </p>
              </li>
            ))}
          </ol>

          {image && (
            <img
              src={image.src}
              alt={image.alt}
              loading="lazy"
              className="mx-auto w-full max-w-60 rounded-xl border border-border shadow-xs"
            />
          )}
        </div>

        {tips.length > 0 && (
          <ul className="mt-5 space-y-1.5 rounded-xl bg-secondary/60 px-4 py-3 text-sm text-muted-foreground">
            {tips.map((tip) => (
              <li key={tip} className="flex gap-2">
                <span aria-hidden="true">•</span>
                <span>
                  <Emphasis text={tip} />
                </span>
              </li>
            ))}
          </ul>
        )}

        {children}
      </div>
    </details>
  )
}

export default GuideSection
