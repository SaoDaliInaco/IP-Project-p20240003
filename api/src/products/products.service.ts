import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Prisma, Product } from '../generated/prisma/client.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { ListProductsQuery } from './dto/list-products.query.js';

// PostgreSQL stores the price as an exact decimal. JSON has plain numbers, and the
// Vue app expects `price: number`, so every product leaves the API through this function.
export function toProductView(p: Product) {
  return { ...p, price: p.price.toNumber() };
}

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: ListProductsQuery = {}) {
    const search = query.search?.trim();
    const where: Prisma.ProductWhereInput = {
      category: query.category,
      isAvailable:
        query.isAvailable === undefined
          ? undefined
          : query.isAvailable === 'true',
      ...(search && {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };
    const products = await this.prisma.product.findMany({
      where,
      orderBy: { id: 'asc' },
    });
    return products.map(toProductView);
  }

  async findOne(id: number) {
    const product = await this.prisma.product.findUnique({ where: { id } });
    if (!product) throw new NotFoundException(`Product ${id} not found`);
    return toProductView(product);
  }

  async create(dto: CreateProductDto) {
    return toProductView(await this.prisma.product.create({ data: dto }));
  }

  async update(id: number, dto: UpdateProductDto) {
    await this.findOne(id);
    return toProductView(
      await this.prisma.product.update({ where: { id }, data: dto }),
    );
  }

  async remove(id: number): Promise<void> {
    await this.findOne(id);
    const used = await this.prisma.orderItem.count({
      where: { productId: id },
    });
    if (used > 0) {
      // Deleting it would erase what customers bought. Hide it from the shop instead.
      throw new ConflictException(
        `Product ${id} is part of ${used} order item(s) and cannot be deleted; set isAvailable to false instead`,
      );
    }
    await this.prisma.product.delete({ where: { id } });
  }
}
