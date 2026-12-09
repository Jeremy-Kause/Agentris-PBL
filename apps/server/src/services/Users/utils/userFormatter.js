export const getInitials = (nama = '') => {
  const words = nama.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return '?'
  return words
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('')
}

export const formatUser = (user, { includeCreatedAt = false } = {}) => {
  const formatted = {
    id: user.id,
    nama: user.nama,
    initials: getInitials(user.nama),
    email: user.email,
    role: user.role,
  }

  if (includeCreatedAt) {
    formatted.createdAt = user.createdAt
  }

  return formatted
}

export const generateNextUserId = (latestId) => {
  if (!latestId) return 'USR-001'
  const numeric = Number.parseInt(latestId.replace(/^USR-/i, ''), 10)
  const next = Number.isNaN(numeric) ? 1 : numeric + 1
  return `USR-${String(next).padStart(3, '0')}`
}
