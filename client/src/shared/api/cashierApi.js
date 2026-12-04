import { createApiClient } from './apiClient.js'

const request = createApiClient('/api/payments')

export function listPendingPayments() {
  return request('/pending')
}

export function lookupOrder(orderRef) {
  return request(`/orders/${encodeURIComponent(orderRef)}`)
}

export function confirmPayment({ orderRef, method, amountTendered, referenceNumber, scannedAt }) {
  return request('', {
    method: 'POST',
    body: JSON.stringify({ orderRef, method, amountTendered, referenceNumber, scannedAt }),
  })
}

// Cancel an order that has not been paid yet. reason is optional.
export function cancelOrder(orderRef, reason) {
  return request(`/orders/${encodeURIComponent(orderRef)}/cancel`, {
    method: 'POST',
    body: JSON.stringify(reason ? { reason } : {}),
  })
}

// Active tables and the orderable menu for a manual (counter) order.
export function getManualOrderOptions() {
  return request('/manual-order/options')
}

// Create an unpaid order for a walk-in customer. Returns { order, scannedAt },
// the same shape as lookupOrder, so it goes straight to the payment form.
export function createManualOrder({ tableCode, idempotencyKey, customerNotes, items }) {
  return request('/orders', {
    method: 'POST',
    body: JSON.stringify({
      tableCode,
      idempotencyKey,
      ...(customerNotes ? { customerNotes } : {}),
      items,
    }),
  })
}
