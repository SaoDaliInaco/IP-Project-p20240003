import { IsEmail, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  @MaxLength(128) // argon2 would happily hash a 10 MB "password": do not let it
  password: string;
}
