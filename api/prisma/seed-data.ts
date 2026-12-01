import argon2 from 'argon2';
import type { PrismaClient } from '../src/generated/prisma/client.js';
import { fromCents, toCents, unitPriceCents } from '../src/orders/pricing.js';

// Demo accounts (password in the comment). Only their Argon2 hashes are stored.
// The hashes are made once when this file is loaded, so the tests stay fast.
const users = [
  { email: 'admin@flower.test', fullName: 'Shop Admin', role: 'ADMIN', password: 'admin123' },
  { email: 'customer@flower.test', fullName: 'Sokha Chan', role: 'CUSTOMER', password: 'customer123' },
  { email: 'mey@flower.test', fullName: 'Mey Lim', role: 'CUSTOMER', password: 'customer456' },
] as const;
const seedUsers = await Promise.all(
  users.map(async ({ password, ...u }) => ({ ...u, passwordHash: await argon2.hash(password) })),
);

// The same ten products as web/db.json (the M1 mock API).
export const seedProducts = [
  { name: 'Blush Garden Bouquet', description: "A soft hand-tied bouquet of pink roses, ranunculus and baby's breath.", price: 24, category: 'BOUQUET', materials: ['Pink roses', 'Ranunculus', "Baby's breath", 'Kraft wrap'] },
  { name: 'Petal Cloud Bouquet', description: 'Airy pastel peonies and lisianthus wrapped like a little cloud.', price: 32, category: 'BOUQUET', materials: ['Peonies', 'Lisianthus', 'Eucalyptus', 'Tissue wrap'] },
  { name: 'Sunrise Tulip Bunch', description: 'Ten tulips in warm peach and coral tones, tied with natural twine.', price: 18.5, category: 'BOUQUET', materials: ['Tulips x10', 'Twine', 'Paper wrap'] },
  { name: 'Lotus Offering Set', description: 'Fresh lotus buds with jasmine garlands, popular for pagoda visits.', price: 15, category: 'BOUQUET', materials: ['Lotus buds', 'Jasmine garland', 'Banana leaf'] },
  { name: 'Everlasting Dried Bouquet', description: 'Handmade dried flowers that last for months, in rose and cream.', price: 28, category: 'BOUQUET', materials: ['Dried roses', 'Pampas grass', 'Cotton wrap'] },
  { name: 'Single Rose Stem', description: 'One long-stem rose, hand-wrapped.', price: 3, category: 'SINGLE_STEM', materials: ['Rose stem'] },
  { name: 'Single Gerbera', description: 'A cheerful gerbera daisy stem.', price: 2, category: 'SINGLE_STEM', materials: ['Gerbera stem'] },
  { name: 'Single Lily Stem', description: 'A fragrant white lily with buds.', price: 4.5, category: 'SINGLE_STEM', materials: ['Lily stem'] },
  { name: 'Satin Ribbon Roll', description: 'Satin ribbon, tied by hand into a bow.', price: 1.5, category: 'ADD_ON', materials: ['Satin ribbon'] },
  { name: 'Mini Vase Gift Box', description: 'A small glass vase in a gift box.', price: 6, category: 'ADD_ON', materials: ['Glass vase', 'Gift box'] },
] as const;

// Four orders (ids 1 to 4). Order 4 is PENDING and in the future, the others are done.
// Prices are calculated with the same function the API uses, so the totals are right.
interface SeedLine {
  product: number; // 1-based, the position in seedProducts
  quantity: number;
  wrappingColor?: string;
  ribbonColor?: string;
  cardType?: 'NONE' | 'STANDARD' | 'PREMIUM';
  customNote?: string;
}
const seedOrders: {
  userId: number;
  status: 'PENDING' | 'COMPLETED';
  deliveryMethod: 'PICKUP' | 'DELIVERY';
  deliveryAddress?: string;
  scheduledTime: string;
  lines: SeedLine[];
}[] = [
  { userId: 2, status: 'COMPLETED', deliveryMethod: 'PICKUP', scheduledTime: '2026-11-02T10:00:00.000Z',
    lines: [{ product: 1, quantity: 1, wrappingColor: 'Blush', ribbonColor: 'White', cardType: 'STANDARD', customNote: 'Happy birthday, Mom!' }] },
  { userId: 2, status: 'COMPLETED', deliveryMethod: 'DELIVERY', deliveryAddress: '12 Street 240, Phnom Penh', scheduledTime: '2026-10-20T15:00:00.000Z',
    lines: [{ product: 2, quantity: 1, wrappingColor: 'Cream', ribbonColor: 'Pink' }] },
  { userId: 3, status: 'COMPLETED', deliveryMethod: 'PICKUP', scheduledTime: '2026-11-01T09:00:00.000Z',
    lines: [{ product: 3, quantity: 1, wrappingColor: 'Kraft', ribbonColor: 'Pink', cardType: 'STANDARD', customNote: 'Congratulations!' }] },
  { userId: 2, status: 'PENDING', deliveryMethod: 'DELIVERY', deliveryAddress: '12 Street 240, Phnom Penh', scheduledTime: '2027-01-10T08:00:00.000Z',
    lines: [{ product: 10, quantity: 1 }, { product: 6, quantity: 2 }] },
];

// Empties every table, restarts the ids at 1, and inserts the seed data.
export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRaw`TRUNCATE "OrderItem", "Order", "Product", "User" RESTART IDENTITY CASCADE`;
  await prisma.user.createMany({ data: seedUsers });
  await prisma.product.createMany({ data: seedProducts.map((p) => ({ ...p, materials: [...p.materials] })) });

  for (const o of seedOrders) {
    let totalCents = 0;
    const orderItems = o.lines.map((line) => {
      const product = seedProducts[line.product - 1];
      const isBouquet = product.category === 'BOUQUET';
      const ribbonColor = isBouquet ? (line.ribbonColor ?? 'None') : '-';
      const cardType = isBouquet ? (line.cardType ?? 'NONE') : 'NONE';
      const unitCents = unitPriceCents({
        basePriceCents: toCents(product.price),
        category: product.category,
        ribbonColor,
        cardType,
      });
      totalCents += unitCents * line.quantity;
      return {
        productId: line.product,
        quantity: line.quantity,
        unitPrice: fromCents(unitCents),
        wrappingColor: isBouquet ? (line.wrappingColor ?? 'Blush') : '-',
        ribbonColor,
        cardType,
        customNote: line.customNote ?? '',
      };
    });
    await prisma.order.create({
      data: {
        userId: o.userId,
        status: o.status,
        deliveryMethod: o.deliveryMethod,
        deliveryAddress: o.deliveryAddress ?? null,
        scheduledTime: o.scheduledTime,
        totalPrice: fromCents(totalCents),
        orderItems: { create: orderItems },
      },
    });
  }
}
