<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useOrdersStore } from '../stores/orders'
import { useProductsStore } from '../stores/products'
import AsyncState from '../components/AsyncState.vue'
import OrderCard from '../components/OrderCard.vue'
import type { OrderStatus } from '../types'

const store = useOrdersStore()
const products = useProductsStore()
const { orders, status, error } = storeToRefs(store)
const actionError = ref<string | null>(null)

// A customer may cancel their own order while the shop has not finished it (the API checks it too)
const canCancel = (s: OrderStatus) => s === 'PENDING' || s === 'PREPARING'
async function cancel(id: number) {
  actionError.value = null
  if (!confirm(`Cancel order #${id}?`)) return
  try {
    await store.setStatus(id, 'CANCELLED')
  } catch (e) {
    actionError.value = e instanceof Error ? e.message : 'Could not cancel the order.'
  }
}

const nameOf = (id: number) => products.byId(id)?.name ?? `Product #${id}`

function load() {
  void store.fetchMine()
  if (products.status !== 'success') void products.fetchAll()
}
onMounted(load)
</script>

<template>
  <h1>My orders</h1>
  <p v-if="actionError" class="error" role="alert">{{ actionError }}</p>
  <AsyncState
    skeleton="list"
    :status="status"
    :error="error"
    :is-empty="orders.length === 0"
    empty-text="You have no orders yet."
    @retry="load"
  >
    <template #empty>
      <RouterLink :to="{ name: 'products' }" class="btn btn-primary">Start shopping</RouterLink>
    </template>
    <div class="list">
      <OrderCard v-for="o in orders" :key="o.id" :order="o" :name-of="nameOf">
        <button
          v-if="canCancel(o.status)"
          class="btn btn-ghost"
          type="button"
          @click="cancel(o.id)"
        >
          Cancel order
        </button>
      </OrderCard>
    </div>
  </AsyncState>
</template>
