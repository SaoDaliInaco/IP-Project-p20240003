import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsISO8601,
  IsString,
  Length,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { DELIVERY_METHODS, type DeliveryMethod } from '../../common/enums.js';
import { OrderItemInput } from './order-item-input.dto.js';

// What a client may send to place an order. `id`, `userId`, `status`, `totalPrice` and
// `createdAt` are not here: the server decides them (a new order is always PENDING,
// and it belongs to the logged-in user from the token). Sending any of them is 400.
export class CreateOrderDto {
  @IsIn(DELIVERY_METHODS)
  deliveryMethod: DeliveryMethod;

  // Only checked when the order is for DELIVERY
  @ValidateIf((o: CreateOrderDto) => o.deliveryMethod === 'DELIVERY')
  @IsString()
  @Length(5, 200)
  deliveryAddress?: string;

  @IsISO8601({ strict: true })
  scheduledTime: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => OrderItemInput)
  items: OrderItemInput[];
}
