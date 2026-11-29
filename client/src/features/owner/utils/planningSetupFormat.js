/**
 * Display and form helpers for the Planning setup screens (suppliers, stock
 * counts, promotions and closures). No business calculations live here: stock
 * balances come from the server's ledger, and the server validates every input.
 */

/** Matches the server's stale_count rule in ai/planning.service.js. */
export const COUNT_STALE_DAYS = 7

export const EVENT_TYPES = [
  { value: 'promotion', label: 'Promotion', defaultPct: 20 },
  { value: 'holiday', label: 'Holiday', defaultPct: 15 },
  { value: 'large_order', label: 'Large order', defaultPct: 30 },
  { value: 'closure', label: 'Closure', defaultPct: -100 },
]

export const STOCK_CHANGE_TYPES = [
  { value: 'wastage', label: 'Wastage or spoilage', sign: -1 },
  { value: 'delivery_correction', label: 'Delivery received', sign: 1 },
  { value: 'manual_correction', label: 'Manual correction', sign: 0 },
]

export const ADJUSTMENT_LABELS = {
  physical_count: 'Physical count',
  wastage: 'Wastage',
  delivery_correction: 'Delivery',
  manual_correction: 'Correction',
}

const quantityFormatter = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 3 })
const dayFormatter = new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric', year: 'numeric' })
const stampFormatter = new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const manilaIso = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' })

export const formatQuantity = (value) => quantityFormatter.format(Number(value) || 0)
export const formatSignedQuantity = (value) => {
  const number = Number(value) || 0
  return (number > 0 ? '+' : number < 0 ? '−' : '±') + quantityFormatter.format(Math.abs(number))
}
export const formatStamp = (value) => (value ? stampFormatter.format(new Date(value)) : 'Never')

/** Today in Asia/Manila as YYYY-MM-DD, optionally shifted by whole days. */
export function manilaDate(offsetDays = 0, now = new Date()) {
  return manilaIso.format(new Date(now.getTime() + offsetDays * 86400000))
}

/** "Dec 5, 2026" or "Dec 5 – Dec 7, 2026" for a YYYY-MM-DD range. */
export function formatDateRange(startsOn, endsOn) {
  const toDate = (value) => new Date(value + 'T12:00:00+08:00')
  if (!startsOn) return ''
  if (!endsOn || endsOn === startsOn) return dayFormatter.format(toDate(startsOn))
  return dayFormatter.format(toDate(startsOn)) + ' – ' + dayFormatter.format(toDate(endsOn))
}

export function formatDemandChange(pct) {
  const number = Number(pct) || 0
  if (number === -100) return 'Closed, no orders expected'
  if (number === 0) return 'Normal demand'
  return (number > 0 ? '+' : '−') + Math.abs(number) + '% orders'
}

/** A count is stale when it never happened or is older than COUNT_STALE_DAYS. */
export function isCountStale(latestPhysicalCountAt, now = new Date()) {
  if (!latestPhysicalCountAt) return true
  return now.getTime() - new Date(latestPhysicalCountAt).getTime() > COUNT_STALE_DAYS * 86400000
}

/**
 * Turns the "other stock change" form into an adjustment payload. The owner
 * types a positive amount for wastage and deliveries; the sign is applied
 * here so the server's sign rules are always met.
 */
export function buildStockChange({ reason, quantity, direction = 'remove', note }) {
  const type = STOCK_CHANGE_TYPES.find((item) => item.value === reason)
  const amount = Math.abs(Number(quantity))
  if (!type) throw new Error('Choose what kind of stock change this is.')
  if (!Number.isFinite(amount) || amount === 0) throw new Error('Enter an amount greater than zero.')
  const sign = type.sign || (direction === 'add' ? 1 : -1)
  return { reason, quantityDelta: sign * amount, note: note?.trim() || undefined }
}

/** Splits events into upcoming (ending today or later) and past, by Manila date. */
export function splitEvents(events, today = manilaDate()) {
  const upcoming = []
  const past = []
  for (const event of events || []) (event.endsOn >= today ? upcoming : past).push(event)
  upcoming.sort((a, b) => a.startsOn.localeCompare(b.startsOn))
  past.sort((a, b) => b.startsOn.localeCompare(a.startsOn))
  return { upcoming, past }
}

export const eventTypeLabel = (value) => EVENT_TYPES.find((item) => item.value === value)?.label || value
