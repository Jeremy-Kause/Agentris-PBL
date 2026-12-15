function AuthLayout({ title, description, children, footer }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <p className="mb-6 text-center font-brand text-3xl font-extrabold tracking-tight text-foreground select-none">
          AGENTRIS
        </p>

        <section className="rounded-2xl border border-border bg-card p-6 shadow-xs sm:p-8">
          <header className="mb-6">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
            {description && (
              <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
            )}
          </header>

          {children}
        </section>

        {footer && (
          <p className="mt-6 text-center text-sm text-muted-foreground">{footer}</p>
        )}
      </div>
    </div>
  )
}

export default AuthLayout
