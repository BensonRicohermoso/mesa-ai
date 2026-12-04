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
