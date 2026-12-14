import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '../generated/prisma/client.js';
import type { AuthUser } from './auth-user.js';

// @Roles(['ADMIN']) on a route: only users with one of these roles may call it
export const Roles = Reflector.createDecorator<Role[]>();

// Authorisation by role. Use after JwtAuthGuard, which sets request.user:
//   @UseGuards(JwtAuthGuard, RolesGuard)
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.get(Roles, context.getHandler());
    if (!roles) return true; // no @Roles on this route
    const { user } = context.switchToHttp().getRequest<{ user?: AuthUser }>();
    if (!user || !roles.includes(user.role)) {
      throw new ForbiddenException('You are not allowed to do this');
    }
    return true;
  }
}

// Ownership: logged in is not enough when the data belongs to someone.
// Services call this after they have loaded the record (so a missing record is 404 first).
export function assertOwnerOrAdmin(
  user: AuthUser,
  ownerId: number,
  message = 'You can only access your own data',
): void {
  if (user.role !== 'ADMIN' && user.id !== ownerId) {
    throw new ForbiddenException(message);
  }
}
