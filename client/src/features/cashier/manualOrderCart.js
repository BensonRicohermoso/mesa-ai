import { roundCentavos } from '../../shared/utils/money.js'

// Limits mirror the server's order validator and create_order().
export const MAX_ITEM_QUANTITY = 20
export const MAX_ORDER_LINES = 30
export const MAX_LINE_NOTE_LENGTH = 200
export const MAX_ORDER_NOTE_LENGTH = 300

// Cart is a plain array of { menuItemId, quantity, notes } kept in insertion order.

export function addItem(cart, menuItemId) {
  const existing = cart.find((line) => line.menuItemId === menuItemId)
  if (existing) return setQuantity(cart, menuItemId, existing.quantity + 1)
  if (cart.length >= MAX_ORDER_LINES) return cart
  return [...cart, { menuItemId, quantity: 1, notes: '' }]
}

// A quantity of 0 or less removes the line; anything above the cap is clamped.
export function setQuantity(cart, menuItemId, quantity) {
  if (quantity <= 0) return cart.filter((line) => line.menuItemId !== menuItemId)
  const capped = Math.min(Math.floor(quantity), MAX_ITEM_QUANTITY)
  return cart.map((line) => (line.menuItemId === menuItemId ? { ...line, quantity: capped } : line))
}

export function setNotes(cart, menuItemId, notes) {
  const trimmed = String(notes ?? '').slice(0, MAX_LINE_NOTE_LENGTH)
  return cart.map((line) => (line.menuItemId === menuItemId ? { ...line, notes: trimmed } : line))
}

// Index every menu item from the categories payload by id.
export function indexMenu(categories) {
  const byId = new Map()
  for (const category of categories || []) {
    for (const item of category.items || []) byId.set(item.id, item)
  }
  return byId
}

// Join the cart with menu data for display. Prices here are only a preview:
// the server prices the order again from the database when it is created.
export function priceCart(cart, menuById) {
  const lines = cart
    .filter((line) => menuById.has(line.menuItemId))
    .map((line) => {
      const item = menuById.get(line.menuItemId)
      return { ...line, name: item.name, unitPrice: item.price, lineTotal: roundCentavos(item.price * line.quantity) }
    })
  return {
    lines,
    itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
    total: roundCentavos(lines.reduce((sum, line) => sum + line.lineTotal, 0)),
  }
}

// Shape the cart for POST /api/payments/orders.
export function toOrderItems(cart) {
  return cart.map(({ menuItemId, quantity, notes }) => {
    const note = String(notes || '').trim()
    return note ? { menuItemId, quantity, notes: note } : { menuItemId, quantity }
  })
}

// Case-insensitive name filter that keeps category grouping and drops empty groups.
export function filterMenu(categories, query) {
  const needle = String(query || '').trim().toLowerCase()
  if (!needle) return categories || []
  return (categories || [])
    .map((category) => ({ ...category, items: (category.items || []).filter((item) => item.name.toLowerCase().includes(needle)) }))
    .filter((category) => category.items.length > 0)
}
