const pesoFormatter = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', minimumFractionDigits: 2 })

export function formatPeso(value) {
  return pesoFormatter.format(Number(value) || 0)
}

// Round a peso amount to centavos so float noise never shows up as change.
export function roundCentavos(value) {
  return Math.round((Number(value) || 0) * 100) / 100
}
