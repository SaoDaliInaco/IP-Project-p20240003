import { request } from './http'
import type { Product } from '../types'

export const productsApi = {
  // Public: no login needed to browse
  list: () => request<Product[]>('/products?isAvailable=true'),
}
