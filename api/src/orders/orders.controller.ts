import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { OrdersService } from './orders.service.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { UpdateOrderDto } from './dto/update-order.dto.js';
import { ListOrdersQuery, MyOrdersQuery } from './dto/list-orders.query.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles, RolesGuard } from '../auth/roles.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { AuthUser } from '../auth/auth-user.js';

// The controller maps HTTP to service calls: no business rules here.
// Every orders route needs a login (401 without a token).
@Controller('orders')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  // All orders of every customer: the shop admin's order board
  @Get()
  @Roles(['ADMIN'])
  findAll(@Query() query: ListOrdersQuery) {
    return this.orders.findAll(query);
  }

  // Declared before ':id', otherwise "my-orders" would be read as an id (400)
  @Get('my-orders')
  findMine(@Query() query: MyOrdersQuery, @CurrentUser() user: AuthUser) {
    return this.orders.findAll({ ...query, userId: user.id });
  }

  // 404 if it does not exist, 403 if it is another customer's order
  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.orders.findOneFor(id, user);
  }

  @Post() // 201 Created by default; the order belongs to the caller
  create(@Body() dto: CreateOrderDto, @CurrentUser() user: AuthUser) {
    return this.orders.create(dto, user);
  }

  // Admin: any allowed status change. Customer: only cancel their own PENDING/PREPARING order.
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateOrderDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.orders.update(id, dto, user);
  }

  @Delete(':id')
  @Roles(['ADMIN'])
  @HttpCode(204) // success, nothing to send back
  async remove(@Param('id', ParseIntPipe) id: number) {
    await this.orders.remove(id);
  }
}
