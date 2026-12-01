import { PartialType } from '@nestjs/mapped-types';
import { CreateUserDto } from './create-user.dto.js';

// Every field of CreateUserDto, all optional, with the same validation rules
export class UpdateUserDto extends PartialType(CreateUserDto) {}
