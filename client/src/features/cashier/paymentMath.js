import { roundCentavos } from '../../shared/utils/money.js'

const ORDER_REF_PATTERN = /ORD-\d{8}-\d{4}/i

// Pull an order reference out of a scanned QR payload, a URL, or typed text.
export function extractOrderRef(value) {
  const match = String(value || '').trim().match(ORDER_REF_PATTERN)
  return match ? match[0].toUpperCase() : null
}

// Exact amount plus the common bills a customer is likely to hand over.
export function quickTenderAmounts(total) {
  const exact = roundCentavos(total)
  if (exact <= 0) return []
  const options = [exact]
  for (const step of [50, 100, 500, 1000]) {
    const rounded = Math.ceil(exact / step) * step
    if (rounded > exact && !options.includes(rounded)) options.push(rounded)
  }
  return options.slice(0, 5)
}

export function changeDue(total, tendered) {
  const value = Number(tendered)
  if (!Number.isFinite(value)) return null
  return roundCentavos(value - total)
}
