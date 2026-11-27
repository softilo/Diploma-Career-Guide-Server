import { IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';

export class CreateDepartmentDto {
  @IsString()
  @IsNotEmpty({ message: 'ডিপার্টমেন্টের নাম লিখুন' })
  name: string;

  @IsString()
  @IsNotEmpty({ message: 'ডিপার্টমেন্টের কোড লিখুন (যেমন: CSE)' })
  code: string;

  @IsString()
  @IsNotEmpty({ message: 'স্লাগ লিখুন (যেমন: computer)' })
  @Matches(/^[a-z0-9-]+$/, { message: 'স্লাগ শুধু ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও হাইফেন হতে পারে' })
  slug: string;

  @IsString()
  @IsOptional()
  description?: string;
}
