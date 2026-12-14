import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from '../users/users.service.js';
import { CreateUserDto } from '../users/dto/create-user.dto.js';
import type { JwtPayload } from './auth-user.js';
import { LoginDto } from './dto/login.dto.js';

// A real Argon2 hash to verify against when the email does not exist, so a wrong
// email takes as long as a wrong password (no timing hint about which emails exist).
const DUMMY_HASH = argon2.hash('not-a-real-password-just-for-timing');

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly jwt: JwtService,
  ) {}

  // Same rules as POST /users: lower-case email, 409 if taken, Argon2 hash,
  // and always the CUSTOMER role (the DTO has no role field).
  register(dto: CreateUserDto) {
    return this.users.create(dto);
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
    });
    const ok = user
      ? await argon2.verify(user.passwordHash, dto.password)
      : (await argon2.verify(await DUMMY_HASH, dto.password), false);
    // The same message for "no such user" and "wrong password", so the
    // response does not tell an attacker which emails have accounts.
    if (!user || !ok) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };
    return {
      accessToken: await this.jwt.signAsync(payload),
      user: await this.users.findOne(user.id), // the public fields only, never the hash
    };
  }

  async me(id: number) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new UnauthorizedException(); // the account was deleted after login
    return this.users.findOne(id);
  }
}
