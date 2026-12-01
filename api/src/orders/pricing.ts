import type { CardType, Category } from '../common/enums.js';

// The same prices as web/src/types.ts. The server calculates every price itself:
// a client that sends its own unitPrice or totalPrice is refused (400).
export const RIBBON_PRICE_CENTS = 150;
export const CARD_PRICE_CENTS: Record<CardType, number> = {
  NONE: 0,
  STANDARD: 100,
  PREMIUM: 250,
};

// Money is calculated in whole cents (integers) so 0.1 + 0.2 style errors cannot happen.
export const toCents = (dollars: number): number => Math.round(dollars * 100);
export const fromCents = (cents: number): number => cents / 100;

export interface PriceInput {
  basePriceCents: number;
  category: Category;
  ribbonColor: string;
  cardType: CardType;
}

// Only bouquets can be customised: a ribbon and a card add to the price.
export function unitPriceCents({
  basePriceCents,
  category,
  ribbonColor,
  cardType,
}: PriceInput): number {
  if (category !== 'BOUQUET') return basePriceCents;
  const ribbon = ribbonColor !== 'None' ? RIBBON_PRICE_CENTS : 0;
  return basePriceCents + ribbon + CARD_PRICE_CENTS[cardType];
}
