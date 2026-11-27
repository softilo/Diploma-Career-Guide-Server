import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  MinLength,
} from 'class-validator';

export class CreateQuestionDto {
  @IsString()
  @IsNotEmpty({ message: 'ট্র্যাক নির্বাচন করুন' })
  trackId: string;

  @IsString()
  @IsNotEmpty({ message: 'প্রশ্নের শিরোনাম লিখুন' })
  @MinLength(5, { message: 'শিরোনাম অন্তত ৫ অক্ষরের হতে হবে' })
  title: string;

  @IsString()
  @IsNotEmpty({ message: 'প্রশ্নের বিস্তারিত লিখুন' })
  @MinLength(10, { message: 'বিস্তারিত অন্তত ১০ অক্ষরের হতে হবে' })
  body: string;

  @IsOptional()
  @IsUrl({}, { message: 'সঠিক প্রজেক্ট URL দিন (যেমন: GitHub বা Live Link)' })
  projectUrl?: string;
}

export class CreateAnswerDto {
  @IsString()
  @IsNotEmpty({ message: 'উত্তরের বিবরণ লিখুন' })
  @MinLength(5, { message: 'উত্তর অন্তত ৫ অক্ষরের হতে হবে' })
  body: string;
}

export class ReportContentDto {
  @IsString()
  @IsNotEmpty({ message: 'রিপোর্টের কারণ লিখুন' })
  @MinLength(5, { message: 'রিপোর্টের কারণ অন্তত ৫ অক্ষরের হতে হবে' })
  reason: string;
}
