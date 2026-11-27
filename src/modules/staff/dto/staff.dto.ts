import {
  IsArray,
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  DepartmentRole,
  EscalationStatus,
  ReportStatus,
} from '../../../generated/prisma/client.js';

export class PublishRevisionDto {
  @IsInt()
  @Min(1)
  expectedVersion: number;
}

export class RevisionStepInputDto {
  @IsString()
  @IsNotEmpty()
  stepKey: string;

  @IsInt()
  orderIndex: number;

  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  description: string;

  @IsString()
  @IsNotEmpty()
  resourceTitle: string;

  @IsString()
  @IsNotEmpty()
  resourceUrl: string;
}

export class CreateRevisionDto {
  @IsString()
  @IsNotEmpty()
  trackId: string;

  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  summary: string;

  @IsString()
  @IsNotEmpty()
  taskTitle: string;

  @IsString()
  @IsNotEmpty()
  taskDescription: string;

  @IsString()
  @IsNotEmpty()
  taskVerificationCriteria: string;

  @IsString()
  @IsNotEmpty()
  portfolioOutcome: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RevisionStepInputDto)
  steps: RevisionStepInputDto[];
}

export class RequestChangesDto {
  @IsString()
  @IsNotEmpty()
  reviewNotes: string;
}

export class AssignQuestionDto {
  @IsString()
  @IsNotEmpty()
  mentorId: string;
}

export class SpamQuestionDto {
  @IsString()
  @IsNotEmpty()
  spamReason: string;
}

export class AppointStaffDto {
  @IsString()
  @IsNotEmpty()
  departmentId: string;

  @IsEmail()
  email: string;

  @IsEnum(DepartmentRole)
  role: DepartmentRole;

  @IsOptional()
  @IsString()
  expertise?: string;
}

export class MarkDuplicateQuestionDto {
  @IsString()
  @IsNotEmpty()
  duplicateOfId: string;
}

export class ResolveReportDto {
  @IsEnum(ReportStatus)
  status: ReportStatus;

  @IsOptional()
  @IsString()
  resolutionNotes?: string;
}

export class CreateTrackDto {
  @IsString()
  @IsNotEmpty()
  departmentId: string;

  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  slug: string;

  @IsString()
  @IsNotEmpty()
  summary: string;

  @IsString()
  @IsNotEmpty()
  dailyWork: string;

  @IsString()
  @IsNotEmpty()
  entryRole: string;

  @IsString()
  @IsNotEmpty()
  requiredTools: string;

  @IsOptional()
  @IsString()
  salaryRange?: string;
}

export class CreateEscalationDto {
  @IsString()
  @IsNotEmpty()
  departmentId: string;

  @IsString()
  @IsNotEmpty()
  targetType: string;

  @IsString()
  @IsNotEmpty()
  targetId: string;

  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  reason: string;
}

export class HandleEscalationDto {
  @IsEnum(EscalationStatus)
  status: EscalationStatus;

  @IsOptional()
  @IsString()
  resolutionNotes?: string;
}
