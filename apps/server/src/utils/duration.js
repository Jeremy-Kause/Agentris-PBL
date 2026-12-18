const DURATION_UNIT_MS = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
}

export const parseDurationToMs = (value, fallbackMs) => {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return value * 1000
  }

  const trimmed = String(value ?? '').trim()
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number(trimmed)
    return seconds > 0 ? seconds * 1000 : fallbackMs
  }

  const match = trimmed.match(/^(\d+)([smhd])$/i)
  if (!match) return fallbackMs

  const amount = Number(match[1])
  if (amount <= 0) return fallbackMs

  return amount * DURATION_UNIT_MS[match[2].toLowerCase()]
}
