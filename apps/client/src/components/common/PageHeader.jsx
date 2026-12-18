function PageHeader({ title, actions, children }) {
  return (
    <section className="flex shrink-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="min-w-0 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {title}
        </h1>
        {actions}
      </div>
      {children}
    </section>
  )
}

export default PageHeader
