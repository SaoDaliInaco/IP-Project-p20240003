import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import type { AuthUser } from '../auth/auth-user.js';
import { assertOwnerOrAdmin } from '../auth/roles.js';

// What the API may show about a user. passwordHash is left out on purpose:
// it never leaves the server, not even hashed.
const publicUser = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  createdAt: true,
} as const;

const normalise = (email: string): string => email.trim().toLowerCase();

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.user.findMany({
      select: publicUser,
      orderBy: { id: 'asc' },
    });
  }

  async findOne(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: publicUser,
    });
    if (!user) throw new NotFoundException(`User ${id} not found`);
    return user;
  }

  // GET /users/:id: 404 if it does not exist, then 403 if it is someone else
  async findOneFor(id: number, caller: AuthUser) {
    const user = await this.findOne(id);
    assertOwnerOrAdmin(caller, id, 'You can only see your own account');
    return user;
  }

  async create(dto: CreateUserDto) {
    const email = normalise(dto.email);
    await this.assertEmailFree(email);
    return this.prisma.user.create({
      data: {
        email,
        fullName: dto.fullName.trim(),
        // argon2 adds a random salt and stores it inside the hash string
        passwordHash: await argon2.hash(dto.password),
      },
      select: publicUser,
    });
  }

  async update(id: number, dto: UpdateUserDto, caller: AuthUser) {
    await this.findOne(id);
    assertOwnerOrAdmin(caller, id, 'You can only change your own account');
    const email = dto.email === undefined ? undefined : normalise(dto.email);
    if (email !== undefined) await this.assertEmailFree(email, id);
    return this.prisma.user.update({
      where: { id },
      data: {
        email,
        fullName: dto.fullName?.trim(),
        passwordHash:
          dto.password === undefined
            ? undefined
            : await argon2.hash(dto.password),
      },
      select: publicUser,
    });
  }

  async remove(id: number): Promise<void> {
    await this.findOne(id);
    const orders = await this.prisma.order.count({ where: { userId: id } });
    if (orders > 0) {
      throw new ConflictException(
        `User ${id} has ${orders} order(s) and cannot be deleted`,
      );
    }
    await this.prisma.user.delete({ where: { id } });
  }

  // 409 when another account already uses this email (ignoring the user being edited)
  private async assertEmailFree(
    email: string,
    exceptId?: number,
  ): Promise<void> {
    const taken = await this.prisma.user.findUnique({ where: { email } });
    if (taken && taken.id !== exceptId) {
      throw new ConflictException('An account with this email already exists');
    }
  }
}
