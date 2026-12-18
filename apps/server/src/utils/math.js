export const toPercentage = (count, total) =>
  total > 0 ? Math.round((count / total) * 100) : 0

export const roundToOneDecimal = (value) => Number(value.toFixed(1))
