import { describe, expect, it } from 'vitest'
import { toOrderInput, toOrderItem } from '../checkout'
import type { CartLine } from '../types'

const bouquet: CartLine = {
  productId: 1,
  quantity: 2,
  unitPrice: 28,
  wrappingColor: 'Lavender',
  ribbonColor: 'Navy',
  cardType: 'PREMIUM',
  customNote: 'For Dara',
}
const stem: CartLine = {
  productId: 6,
  quantity: 3,
  unitPrice: 3,
  wrappingColor: '-',
  ribbonColor: '-',
  cardType: 'NONE',
  customNote: '',
}

describe('checkout: the cart as POST /orders wants it', () => {
  it('a bouquet keeps its customisation, but never its price', () => {
    expect(toOrderItem(bouquet)).toEqual({
      productId: 1,
      quantity: 2,
      wrappingColor: 'Lavender',
      ribbonColor: 'Navy',
      cardType: 'PREMIUM',
      customNote: 'For Dara',
    })
  })

  it('a single stem sends only product and quantity (no "-" values)', () => {
    expect(toOrderItem(stem)).toEqual({ productId: 6, quantity: 3 })
  })

  it('builds the order with no userId, status or total, and a full ISO time', () => {
    const input = toOrderInput(
      { deliveryMethod: 'DELIVERY', scheduledTime: '2027-01-10T10:00', address: ' 12 Street 240 ' },
      [bouquet, stem],
    )
    expect(input).not.toHaveProperty('userId')
    expect(input).not.toHaveProperty('totalPrice')
    expect(input).not.toHaveProperty('status')
    expect(input.deliveryAddress).toBe('12 Street 240')
    expect(input.scheduledTime).toBe(new Date('2027-01-10T10:00').toISOString())
    expect(input.items).toHaveLength(2)
  })

  it('a pickup order sends no address', () => {
    const input = toOrderInput(
      { deliveryMethod: 'PICKUP', scheduledTime: '2027-01-10T10:00', address: 'ignored' },
      [stem],
    )
    expect(input).not.toHaveProperty('deliveryAddress')
  })
})
