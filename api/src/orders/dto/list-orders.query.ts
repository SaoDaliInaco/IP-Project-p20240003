import { Type } from 'class-transformer';
import { PickType } from '@nestjs/mapped-types';
import { IsIn, IsInt, IsOptional, Min } from 'class-validator';
import { ORDER_STATUSES, type OrderStatus } from '../../common/enums.js';

// GET /orders?userId=1&status=PENDING (admin only)
export class ListOrdersQuery {
  @IsOptional()
  @Type(() => Number) // query strings are text: turn "1" into the number 1
  @IsInt()
  @Min(1)
  userId?: number;

  @IsOptional()
  @IsIn(ORDER_STATUSES)
  status?: OrderStatus;
}

// GET /orders/my-orders?status=PENDING: no userId, it always comes from the token
export class MyOrdersQuery extends PickType(ListOrdersQuery, [
  'status',
] as const) {}
