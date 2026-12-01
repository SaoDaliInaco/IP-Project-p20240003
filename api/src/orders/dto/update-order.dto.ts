import { IsIn } from 'class-validator';
import { ORDER_STATUSES, type OrderStatus } from '../../common/enums.js';

// The only thing that changes on an existing order is its status
// (the shop admin moves it forward). Items and prices are fixed once ordered.
export class UpdateOrderDto {
  @IsIn(ORDER_STATUSES)
  status: OrderStatus;
}
