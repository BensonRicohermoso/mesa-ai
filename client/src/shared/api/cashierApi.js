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
