import { IsEmail, IsString, Length } from 'class-validator';

// The same rules as validateAuth() in the Vue app. The server checks them again
// because anyone can send a request without using our form.
// `role` is not here: a new account is always a CUSTOMER, a client cannot choose.
export class CreateUserDto {
  @IsEmail()
  email: string;

  @IsString()
  @Length(8, 128)
  password: string;

  @IsString()
  @Length(2, 100)
  fullName: string;
}
