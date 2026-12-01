import type { OrderStatus } from '../common/enums.js';

// Which status an order may move to next. COMPLETED and CANCELLED are final.
// (CANCELLED is also what the daily cron job of the stretch feature will set.)
export const NEXT_STATUSES: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
};
