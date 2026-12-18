export function handleInputChange(onValueChange) {
  return (event) => {
    onValueChange?.(event.target.value)
  }
}
