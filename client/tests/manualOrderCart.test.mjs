import assert from 'node:assert/strict'
import test from 'node:test'
import {
  MAX_ITEM_QUANTITY,
  MAX_ORDER_LINES,
  addItem,
  filterMenu,
  indexMenu,
  priceCart,
  setNotes,
  setQuantity,
  toOrderItems,
} from '../src/features/cashier/manualOrderCart.js'

const categories = [
  { id: 'c1', name: 'Mains', items: [{ id: 'adobo', name: 'Chicken Adobo', price: 185, isAvailable: true }] },
  { id: 'c2', name: 'Drinks', items: [{ id: 'tea', name: 'Iced Tea', price: 59.5, isAvailable: true }] },
]

test('adding the same item twice raises its quantity instead of adding a line', () => {
  let cart = addItem([], 'adobo')
  cart = addItem(cart, 'adobo')
  cart = addItem(cart, 'tea')
  assert.deepEqual(cart, [
    { menuItemId: 'adobo', quantity: 2, notes: '' },
    { menuItemId: 'tea', quantity: 1, notes: '' },
  ])
})

test('quantities are capped and zero removes the line', () => {
  let cart = setQuantity([{ menuItemId: 'adobo', quantity: 1, notes: '' }], 'adobo', 99)
  assert.equal(cart[0].quantity, MAX_ITEM_QUANTITY)
  cart = setQuantity(cart, 'adobo', 0)
  assert.deepEqual(cart, [])
})

test('the cart stops at the server line limit', () => {
  let cart = []
  for (let i = 0; i < MAX_ORDER_LINES + 5; i += 1) cart = addItem(cart, `item-${i}`)
  assert.equal(cart.length, MAX_ORDER_LINES)
})

test('prices and totals are previewed from the menu in centavos', () => {
  const cart = [{ menuItemId: 'adobo', quantity: 2, notes: '' }, { menuItemId: 'tea', quantity: 3, notes: '' }]
  const priced = priceCart(cart, indexMenu(categories))
  assert.equal(priced.total, 548.5)
  assert.equal(priced.itemCount, 5)
  assert.equal(priced.lines[1].lineTotal, 178.5)
})

test('request items drop empty notes and never carry prices', () => {
  const cart = setNotes([{ menuItemId: 'adobo', quantity: 1, notes: '' }, { menuItemId: 'tea', quantity: 2, notes: '' }], 'adobo', '  no onions ')
  assert.deepEqual(toOrderItems(cart), [
    { menuItemId: 'adobo', quantity: 1, notes: 'no onions' },
    { menuItemId: 'tea', quantity: 2 },
  ])
})

test('menu search keeps categories that still have matches', () => {
  assert.deepEqual(filterMenu(categories, 'tea').map((category) => category.name), ['Drinks'])
  assert.equal(filterMenu(categories, '').length, 2)
})
