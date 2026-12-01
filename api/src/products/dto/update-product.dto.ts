import { PartialType } from '@nestjs/mapped-types';
import { CreateProductDto } from './create-product.dto.js';

// Every field of CreateProductDto, all optional, with the same validation rules
export class UpdateProductDto extends PartialType(CreateProductDto) {}
