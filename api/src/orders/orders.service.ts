import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { CardType } from '../common/enums.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { UpdateOrderDto } from './dto/update-order.dto.js';
import { ListOrdersQuery } from './dto/list-orders.query.js';
import { NEXT_STATUSES } from './order-status.js';
import type { AuthUser } from '../auth/auth-user.js';
import { assertOwnerOrAdmin } from '../auth/roles.js';
import { fromCents, toCents, unitPriceCents } from './pricing.js';

// Every order is returned together with its items, like the Vue app expects.
const withItems = {
  orderItems: { orderBy: { id: 'asc' } },
} satisfies Prisma.OrderInclude;
type OrderWithItems = Prisma.OrderGetPayload<{ include: typeof withItems }>;

// Exact decimals in PostgreSQL, plain numbers in JSON (see toProductView).
function toOrderView(o: OrderWithItems) {
  return {
    ...o,
    totalPrice: o.totalPrice.toNumber(),
    orderItems: o.orderItems.map((i) => ({
      ...i,
      unitPrice: i.unitPrice.toNumber(),
    })),
  };
}

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListOrdersQuery = {}) {
    const orders = await this.prisma.order.findMany({
      where: { userId: query.userId, status: query.status },
      include: withItems,
      orderBy: { scheduledTime: 'asc' },
    });
    return orders.map(toOrderView);
  }

  async findOne(id: number) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: withItems,
    });
    if (!order) throw new NotFoundException(`Order ${id} not found`);
    return toOrderView(order);
  }

  // 404 first (the order does not exist), then 403 (it is not yours).
  async findOneFor(id: number, caller: AuthUser) {
    const order = await this.findOne(id);
    assertOwnerOrAdmin(
      caller,
      order.userId,
      'You can only see your own orders',
    );
    return order;
  }

  // Checks everything first, then creates the order and all its items in ONE database
  // operation: either the whole order exists, or nothing does.
  // The owner is always the logged-in user: the client cannot place an order for someone else.
  async create(dto: CreateOrderDto, caller: AuthUser) {
    const user = await this.prisma.user.findUnique({
      where: { id: caller.id },
    });
    if (!user) throw new NotFoundException(`User ${caller.id} not found`);

    const scheduledTime = new Date(dto.scheduledTime);
    if (scheduledTime.getTime() <= Date.now()) {
      throw new BadRequestException(['scheduledTime must be in the future']);
    }

    const productIds = [...new Set(dto.items.map((item) => item.productId))];
    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds } },
    });
    const byId = new Map(products.map((p) => [p.id, p]));

    let totalCents = 0;
    const items = dto.items.map((item) => {
      const product = byId.get(item.productId);
      if (!product)
        throw new NotFoundException(`Product ${item.productId} not found`);
      if (!product.isAvailable) {
        throw new ConflictException(
          `Product ${product.id} (${product.name}) is not available`,
        );
      }

      const isBouquet = product.category === 'BOUQUET';
      const ribbonColor = isBouquet ? (item.ribbonColor ?? 'None') : '-';
      const cardType: CardType = isBouquet ? (item.cardType ?? 'NONE') : 'NONE';
      const customNote = isBouquet ? (item.customNote?.trim() ?? '') : '';
      if (customNote && cardType === 'NONE') {
        throw new BadRequestException([
          'customNote needs a card: choose STANDARD or PREMIUM',
        ]);
      }

      const unitCents = unitPriceCents({
        basePriceCents: toCents(product.price.toNumber()),
        category: product.category,
        ribbonColor,
        cardType,
      });
      totalCents += unitCents * item.quantity;

      return {
        productId: product.id,
        quantity: item.quantity,
        unitPrice: fromCents(unitCents),
        wrappingColor: isBouquet ? (item.wrappingColor ?? 'Blush') : '-',
        ribbonColor,
        cardType,
        customNote,
      };
    });

    const order = await this.prisma.order.create({
      data: {
        userId: user.id,
        deliveryMethod: dto.deliveryMethod,
        deliveryAddress:
          dto.deliveryMethod === 'DELIVERY'
            ? dto.deliveryAddress!.trim()
            : null,
        scheduledTime,
        totalPrice: fromCents(totalCents),
        orderItems: { create: items },
      },
      include: withItems,
    });
    return toOrderView(order);
  }

  async update(id: number, dto: UpdateOrderDto, caller: AuthUser) {
    const order = await this.findOne(id);
    if (caller.role !== 'ADMIN') {
      assertOwnerOrAdmin(
        caller,
        order.userId,
        'You can only change your own orders',
      );
      // A customer may only cancel; preparing and completing is the shop's job
      if (dto.status !== 'CANCELLED') {
        throw new ForbiddenException('Customers can only cancel an order');
      }
    }
    if (!NEXT_STATUSES[order.status].includes(dto.status)) {
      const allowed =
        NEXT_STATUSES[order.status].join(', ') || 'none (final status)';
      throw new ConflictException(
        `An order that is ${order.status} cannot become ${dto.status}. Allowed next: ${allowed}`,
      );
    }
    const updated = await this.prisma.order.update({
      where: { id },
      data: { status: dto.status },
      include: withItems,
    });
    return toOrderView(updated);
  }

  async remove(id: number): Promise<void> {
    await this.findOne(id);
    await this.prisma.order.delete({ where: { id } }); // its items are deleted too (Cascade)
  }
}
