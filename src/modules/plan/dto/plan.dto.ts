import { IsArray, IsNotEmpty, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class UpdatePlanDto {
  @IsString()
  @IsNotEmpty({ message: 'ট্র্যাক নির্বাচন করুন' })
  trackId: string;

  @IsArray()
  @IsString({ each: true })
  completedStepIds: string[];
}

export class MergePlanItemDto {
  @IsString()
  @IsNotEmpty()
  trackId: string;

  @IsArray()
  @IsString({ each: true })
  completedStepIds: string[];
}

export class MergePlanDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MergePlanItemDto)
  items: MergePlanItemDto[];
}
