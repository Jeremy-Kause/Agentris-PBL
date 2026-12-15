import Menu from './Menu'

function MenuItems({ items = [], quantities = {}, onAdd }) {
  if (items.length === 0) {
    return (
      <div className="flex h-full min-h-48 items-center justify-center rounded-2xl border border-dashed border-border bg-card/60 p-8 text-center">
        <p className="text-base text-muted-foreground">Menu tidak ditemukan.</p>
      </div>
    )
  }

  const hasAnyImage = items.some((item) => Boolean(item.image))

  return (
    <div className="lg:h-full lg:overflow-y-auto lg:pr-2">
      <div className="grid grid-cols-2 gap-3 pb-4 sm:gap-4 sm:grid-cols-3">
        {items.map((item) => (
          <Menu
            key={item.id}
            name={item.name}
            price={item.price} 
            image={item.image}
            showImage={hasAnyImage}
            quantity={quantities[item.id]}
            onAdd={() => onAdd?.(item.id)}
          />
        ))}
      </div>
    </div>
  )
}

export default MenuItems
