// Menghubungkan input dengan pesan error/petunjuk milik FormField untuk pembaca layar.
export function fieldA11yProps(id, error, hint) {
  return {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? `${id}-error` : hint ? `${id}-hint` : undefined,
  }
}
