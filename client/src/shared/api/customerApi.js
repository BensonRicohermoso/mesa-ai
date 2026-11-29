// Public customer ordering API. No staff session is sent from customer phones.
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000'

export class CustomerApiError extends Error {
  constructor(message, { status = 0, code = 'NETWORK_ERROR', details = null } = {}) {
    super(message)
    this.name = 'CustomerApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

async function request(path, options = {}) {
  let response
  try {
    response = await fetch(`${API_URL}/api${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers },
    })
  } catch {
    throw new CustomerApiError('We could not reach the restaurant. Check your connection and try again.')
  }

  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    throw new CustomerApiError(payload?.error?.message || 'Something went wrong. Please try again.', {
      status: response.status,
      code: payload?.error?.code || 'REQUEST_ERROR',
      details: payload?.error?.details || null,
    })
  }
  return payload
}

export function getCustomerTable(tableCode) {
  return request(`/customer/tables/${encodeURIComponent(tableCode)}`)
}

export function getCustomerMenu() {
  return request('/customer/menu')
}

export function submitOrder({ tableCode, idempotencyKey, customerNotes, items }) {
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

export function getTrackedOrder(orderRef, trackingToken) {
  return request(`/orders/${encodeURIComponent(orderRef)}`, {
    headers: { 'X-Order-Tracking-Token': trackingToken },
  })
}

// Cancel the customer's own order before it is paid. The tracking token proves
// this phone placed the order.
export function cancelTrackedOrder(orderRef, trackingToken) {
  return request(`/orders/${encodeURIComponent(orderRef)}/cancel`, {
    method: 'POST',
    headers: { 'X-Order-Tracking-Token': trackingToken },
    body: JSON.stringify({ reason: 'Cancelled by customer' }),
  })
}
