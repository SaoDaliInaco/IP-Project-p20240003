import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import OrderCard from '../components/OrderCard.vue'

// Week 9, A03: text that users write (a card note, an address) must be shown as text.
describe('XSS', () => {
  const attack = '<img src=x onerror="alert(document.cookie)">'

  it('a custom note with HTML is shown as text, not run', () => {
    const wrapper = mount(OrderCard, {
      props: {
        nameOf: () => 'Blush Garden Bouquet',
        order: {
          id: 9,
          userId: 2,
          status: 'PENDING',
          deliveryMethod: 'DELIVERY',
          deliveryAddress: attack,
          scheduledTime: '2027-01-10T08:00:00.000Z',
          totalPrice: 26.5,
          createdAt: '',
          orderItems: [
            {
              id: 1,
              orderId: 9,
              productId: 1,
              quantity: 1,
              unitPrice: 26.5,
              wrappingColor: 'Blush',
              ribbonColor: 'None',
              cardType: 'STANDARD',
              customNote: attack,
            },
          ],
        },
      },
    })
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.text()).toContain(attack)
  })

  it('no component uses v-html', () => {
    const root = join(__dirname, '..')
    const files = ['components', 'pages'].flatMap((dir) =>
      readdirSync(join(root, dir)).map((f) => join(root, dir, f)),
    )
    for (const file of files.concat(join(root, 'App.vue'))) {
      expect(readFileSync(file, 'utf8')).not.toMatch(/v-html/)
    }
  })
})
