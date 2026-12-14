import { ref } from 'vue'
import { defineStore } from 'pinia'
import { ordersApi } from '../api/orders'
import type { LoadStatus, NewOrderInput, Order, OrderStatus } from '../types'

function messageOf(e: unknown) {
  return e instanceof Error ? e.message : 'Something went wrong.'
}

export const useOrdersStore = defineStore('orders', () => {
  const orders = ref<Order[]>([])
  const status = ref<LoadStatus>('idle')
  const error = ref<string | null>(null)

  async function load(fetcher: () => Promise<Order[]>) {
    status.value = 'loading'
    error.value = null
    try {
      orders.value = await fetcher()
      status.value = 'success'
    } catch (e) {
      error.value = messageOf(e)
      status.value = 'error'
    }
  }

  // The server decides whose orders these are (from the token): no userId is sent.
  const fetchMine = () => load(() => ordersApi.listMine())
  const fetchAll = () => load(() => ordersApi.listAll())

  // One request: the order and all its lines are created together (or not at all)
  const place = (input: NewOrderInput) => ordersApi.create(input)

  async function setStatus(id: number, next: OrderStatus) {
    const updated = await ordersApi.setStatus(id, next)
    const target = orders.value.find((o) => o.id === id)
    if (target) target.status = updated.status
  }

  function reset() {
    orders.value = []
    status.value = 'idle'
    error.value = null
  }

  return { orders, status, error, fetchMine, fetchAll, place, setStatus, reset }
})
