import { request, jsonBody } from './http'
import type { NewOrderInput, Order, OrderStatus } from '../types'

// Every order comes back with its orderItems, sorted by scheduledTime (the API does both).
export const ordersApi = {
  // Only the caller's orders: the server takes the user from the token
  listMine: () => request<Order[]>('/orders/my-orders'),
  // Every customer's orders: ADMIN only (403 for a customer)
  listAll: () => request<Order[]>('/orders'),
  // One request with all the lines. No userId and no prices: the server sets them.
  create: (input: NewOrderInput) =>
    request<Order>('/orders', { method: 'POST', ...jsonBody(input) }),
  setStatus: (id: number, status: OrderStatus) =>
    request<Order>(`/orders/${id}`, { method: 'PATCH', ...jsonBody({ status }) }),
}
