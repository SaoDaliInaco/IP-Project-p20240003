import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  CARD_TYPES,
  NOTE_MAX,
  QUANTITY_MAX,
  RIBBON_COLORS,
  WRAPPING_COLORS,
  type CardType,
} from '../../common/enums.js';

// One line of an order, as the client sends it. There is no unitPrice here:
// the server reads the product's price and calculates the line itself.
// wrappingColor, ribbonColor and cardType only apply to bouquets; for any other
// product the server ignores them and stores "-" / "-" / NONE.
export class OrderItemInput {
  @IsInt()
  @Min(1)
  productId: number;

  @IsInt()
  @Min(1)
  @Max(QUANTITY_MAX)
  quantity: number;

  @IsOptional()
  @IsIn(WRAPPING_COLORS)
  wrappingColor?: string;

  @IsOptional()
  @IsIn(RIBBON_COLORS)
  ribbonColor?: string;

  @IsOptional()
  @IsIn(CARD_TYPES)
  cardType?: CardType;

  @IsOptional()
  @IsString()
  @MaxLength(NOTE_MAX)
  customNote?: string;
}
