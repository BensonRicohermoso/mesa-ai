import test from 'node:test'
import assert from 'node:assert/strict'
import { buildStockChange, formatDemandChange, isCountStale, manilaDate, splitEvents } from '../src/features/owner/utils/planningSetupFormat.js'

test('stock change applies the sign the server expects', () => {
  assert.deepEqual(buildStockChange({ reason: 'wastage', quantity: '250', note: ' spoiled ' }), { reason: 'wastage', quantityDelta: -250, note: 'spoiled' })
  assert.equal(buildStockChange({ reason: 'wastage', quantity: '-3' }).quantityDelta, -3)
  assert.equal(buildStockChange({ reason: 'delivery_correction', quantity: 5 }).quantityDelta, 5)
  assert.equal(buildStockChange({ reason: 'manual_correction', quantity: 2, direction: 'add' }).quantityDelta, 2)
  assert.equal(buildStockChange({ reason: 'manual_correction', quantity: 2, direction: 'remove' }).quantityDelta, -2)
  assert.throws(() => buildStockChange({ reason: 'wastage', quantity: '0' }))
  assert.throws(() => buildStockChange({ reason: 'physical_count', quantity: '1' }))
})

test('counts older than seven days are stale', () => {
  const now = new Date('2026-12-01T00:00:00Z')
  assert.equal(isCountStale(null, now), true)
  assert.equal(isCountStale('2026-11-28T00:00:00Z', now), false)
  assert.equal(isCountStale('2026-11-23T00:00:00Z', now), true)
})

test('events split into upcoming and past by end date', () => {
  const events = [
    { id: 'a', startsOn: '2026-11-01', endsOn: '2026-11-02' },
    { id: 'b', startsOn: '2026-12-10', endsOn: '2026-12-10' },
    { id: 'c', startsOn: '2026-11-28', endsOn: '2026-12-02' },
  ]
  const { upcoming, past } = splitEvents(events, '2026-11-30')
  assert.deepEqual(upcoming.map((item) => item.id), ['c', 'b'])
  assert.deepEqual(past.map((item) => item.id), ['a'])
})

test('demand change and Manila date helpers', () => {
  assert.equal(formatDemandChange(-100), 'Closed, no orders expected')
  assert.equal(formatDemandChange(25), '+25% orders')
  assert.equal(formatDemandChange(-10), '−10% orders')
  assert.equal(manilaDate(0, new Date('2026-11-29T17:00:00Z')), '2026-11-30')
  assert.equal(manilaDate(1, new Date('2026-11-29T17:00:00Z')), '2026-12-01')
})
