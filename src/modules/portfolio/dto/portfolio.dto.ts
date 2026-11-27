import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
} from 'class-validator';

export class UpdatePortfolioProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  instituteName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  semester?: string;

  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  githubUrl?: string;

  @IsOptional()
  @IsBoolean()
  isPortfolioPublic?: boolean;
}

export class ToggleShowcaseDto {
  @IsBoolean()
  isPublicShowcase!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  title?: string;
}
