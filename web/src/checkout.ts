import type { CartLine, NewOrderInput, NewOrderItem } from './types'
import type { CheckoutForm } from './validation'

// A cart line as POST /orders wants it. Non-bouquets were stored with '-' in the cart:
// the API refuses '-' (not a valid colour), so those fields are left out instead.
export function toOrderItem(line: CartLine): NewOrderItem {
  const item: NewOrderItem = { productId: line.productId, quantity: line.quantity }
  if (line.wrappingColor === '-') return item
  item.wrappingColor = line.wrappingColor
  item.ribbonColor = line.ribbonColor
  item.cardType = line.cardType
  if (line.customNote) item.customNote = line.customNote
  return item
}

// The checkout form + the cart -> the body of POST /orders
export function toOrderInput(form: CheckoutForm, lines: CartLine[]): NewOrderInput {
  return {
    deliveryMethod: form.deliveryMethod,
    ...(form.deliveryMethod === 'DELIVERY' && { deliveryAddress: form.address.trim() }),
    // <input type="datetime-local"> gives "2026-12-20T10:00" (local time, no zone)
    scheduledTime: new Date(form.scheduledTime).toISOString(),
    items: lines.map(toOrderItem),
  }
}
