import { createApiClient } from './apiClient.js'

const request = createApiClient('/api/kitchen')

export function listKitchenOrders() {
  return request('/orders')
}

export function updateKitchenStatus(orderRef, status) {
  return request(`/${encodeURIComponent(orderRef)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}
