import { IsIn, IsOptional, IsString } from 'class-validator';
import { CATEGORIES, type Category } from '../../common/enums.js';

// GET /products?category=BOUQUET&search=rose&isAvailable=true
// Query strings are always text, so isAvailable is the text "true" or "false".
export class ListProductsQuery {
  @IsOptional()
  @IsIn(CATEGORIES)
  category?: Category;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsIn(['true', 'false'])
  isAvailable?: 'true' | 'false';
}
