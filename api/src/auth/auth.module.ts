import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { RolesGuard } from './roles.js';
import { jwtOptions } from './jwt-options.js';
import { UsersModule } from '../users/users.module.js';

// @Global so the users, products and orders modules can use the guards
@Global()
@Module({
  imports: [
    UsersModule,
    JwtModule.registerAsync({
      // A factory runs when the app starts, after .env has been loaded
      useFactory: () => jwtOptions(),
    }),
    // The limit itself is set with @Throttle on the login and register routes
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 5 }]),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtAuthGuard, RolesGuard],
  exports: [JwtModule, JwtAuthGuard, RolesGuard],
})
export class AuthModule {}
