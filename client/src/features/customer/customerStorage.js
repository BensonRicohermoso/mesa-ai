// Per-table storage for the customer's cart and their latest submitted order.
// Browser storage can be unavailable (private mode), so every access is guarded.

const CART_PREFIX = 'mesa-ai.cart.'
const ORDER_PREFIX = 'mesa-ai.order.'

function read(key) {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function write(key, value) {
  try {
    if (value === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage is a convenience only; the flow still works without it.
  }
}

export function loadCart(tableCode) {
  const cart = read(CART_PREFIX + tableCode)
  return cart && typeof cart === 'object' && !Array.isArray(cart) ? cart : {}
}

export function saveCart(tableCode, cart) {
  write(CART_PREFIX + tableCode, Object.keys(cart).length ? cart : null)
}

export function loadActiveOrder(tableCode) {
  const order = read(ORDER_PREFIX + tableCode)
  return order?.orderRef && order?.trackingToken ? order : null
}

export function saveActiveOrder(tableCode, order) {
  write(ORDER_PREFIX + tableCode, order)
}

export function createIdempotencyKey() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID()
  return `order-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
}
