// Must match the enums in prisma/schema.prisma.
// The DTOs use these lists to validate input before it reaches the database.
export const ROLES = ['CUSTOMER', 'ADMIN'] as const;
export type Role = (typeof ROLES)[number];

export const CATEGORIES = ['BOUQUET', 'SINGLE_STEM', 'ADD_ON'] as const;
export type Category = (typeof CATEGORIES)[number];

export const ORDER_STATUSES = [
  'PENDING',
  'PREPARING',
  'READY',
  'COMPLETED',
  'CANCELLED',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const DELIVERY_METHODS = ['PICKUP', 'DELIVERY'] as const;
export type DeliveryMethod = (typeof DELIVERY_METHODS)[number];

export const CARD_TYPES = ['NONE', 'STANDARD', 'PREMIUM'] as const;
export type CardType = (typeof CARD_TYPES)[number];

// The same choices as the customisation form in the Vue app (web/src/types.ts).
export const WRAPPING_COLORS = ['Blush', 'Cream', 'Kraft', 'Lavender'] as const;
export const RIBBON_COLORS = ['None', 'Pink', 'White', 'Navy'] as const;
export const NOTE_MAX = 250;
export const QUANTITY_MAX = 20;
