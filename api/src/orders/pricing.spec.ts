import { fromCents, toCents, unitPriceCents } from './pricing.js';

// A unit test: no database, no HTTP, just the pricing rules.
describe('pricing', () => {
  const bouquet = { basePriceCents: 2400, category: 'BOUQUET' as const };

  it('a plain bouquet costs its base price', () => {
    expect(
      unitPriceCents({ ...bouquet, ribbonColor: 'None', cardType: 'NONE' }),
    ).toBe(2400);
  });

  it('a ribbon adds 1.50 and a card adds 1.00 or 2.50', () => {
    expect(
      unitPriceCents({ ...bouquet, ribbonColor: 'Pink', cardType: 'NONE' }),
    ).toBe(2550);
    expect(
      unitPriceCents({ ...bouquet, ribbonColor: 'None', cardType: 'STANDARD' }),
    ).toBe(2500);
    expect(
      unitPriceCents({ ...bouquet, ribbonColor: 'Navy', cardType: 'PREMIUM' }),
    ).toBe(2800);
  });

  it('only bouquets can be customised: other products keep their base price', () => {
    for (const category of ['SINGLE_STEM', 'ADD_ON'] as const) {
      expect(
        unitPriceCents({
          basePriceCents: 300,
          category,
          ribbonColor: 'Pink',
          cardType: 'PREMIUM',
        }),
      ).toBe(300);
    }
  });

  it('works in whole cents, so decimals do not drift', () => {
    expect(toCents(18.5)).toBe(1850);
    expect(toCents(0.1 + 0.2)).toBe(30);
    expect(fromCents(2650)).toBe(26.5);
  });
});
