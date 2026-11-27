import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';

export class RegisterDto {
  @IsEmail({}, { message: 'সঠিক ইমেইল ঠিকানা দিন' })
  email: string;

  @IsString()
  @IsNotEmpty({ message: 'আপনার নাম লিখুন' })
  @MinLength(2, { message: 'নাম অন্তত ২ অক্ষরের হতে হবে' })
  name: string;

  @IsString()
  @MinLength(6, { message: 'পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে' })
  password: string;
}

export class LoginDto {
  @IsEmail({}, { message: 'সঠিক ইমেইল ঠিকানা দিন' })
  email: string;

  @IsString()
  @IsNotEmpty({ message: 'পাসওয়ার্ড লিখুন' })
  password: string;
}
