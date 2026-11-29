// Customer-facing wording for order and payment states.

export const MAX_QUANTITY = 20
export const MAX_LINES = 30
export const ITEM_NOTE_LIMIT = 200
export const ORDER_NOTE_LIMIT = 300

export const TRACKING_STEPS = [
  { key: 'pending', label: 'Placed' },
  { key: 'confirmed', label: 'Paid' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready' },
  { key: 'completed', label: 'Served' },
]

export const TERMINAL_STATUSES = new Set(['completed', 'cancelled', 'expired'])

export function stepIndex(orderStatus) {
  return TRACKING_STEPS.findIndex((step) => step.key === orderStatus)
}

export function describeStatus(order) {
  switch (order.orderStatus) {
    case 'pending':
      return {
        title: 'Pay at the counter',
        body: 'Show this QR code to the cashier. Your order goes to the kitchen once it is paid.',
      }
    case 'confirmed':
      return { title: 'Payment received', body: 'Your order is in the kitchen queue.' }
    case 'preparing':
      return { title: 'Being prepared', body: 'The kitchen is working on your order now.' }
    case 'ready':
      return { title: 'Ready', body: 'Your order is ready and on its way to your table.' }
    case 'completed':
      return { title: 'Enjoy your meal', body: 'Your order has been served. Thank you for dining with us.' }
    case 'cancelled':
      return { title: 'Order cancelled', body: 'This order was cancelled. You can start a new one from the menu.' }
    case 'expired':
      return {
        title: 'Order expired',
        body: 'This order was not paid in time, so it was released. You can place it again from the menu.',
      }
    default:
      return { title: 'Order received', body: '' }
  }
}

// A simple estimate: a base prep time plus a little per item, counted from payment.
export function estimateWaitMinutes(order, now = Date.now()) {
  if (!['confirmed', 'preparing'].includes(order.orderStatus)) return null
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0)
  const totalMinutes = 10 + Math.max(0, itemCount - 1) * 2
  const start = order.confirmedAt ? new Date(order.confirmedAt).getTime() : now
  const elapsed = Math.max(0, (now - start) / 60000)
  return Math.max(2, Math.round(totalMinutes - elapsed))
}

export function formatPeso(value) {
  return new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', minimumFractionDigits: 2 }).format(value || 0)
}
