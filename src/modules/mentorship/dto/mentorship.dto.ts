import {
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { FeedbackDecision, MentorApplicationStatus } from '../../../generated/prisma/client.js';

export class CreateMentorApplicationDto {
  @IsUUID()
  departmentId!: string;

  @IsString()
  @MinLength(3)
  @MaxLength(200)
  expertise!: string;

  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  workSampleUrl!: string;

  @IsString()
  @MinLength(15)
  @MaxLength(2000)
  motivation!: string;
}

export class DecideMentorApplicationDto {
  @IsEnum(MentorApplicationStatus)
  decision!: MentorApplicationStatus;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  decisionNotes?: string;
}

export class CreateSubmissionDto {
  @IsUUID()
  trackId!: string;

  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  projectUrl!: string;

  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  demoUrl?: string;

  @IsString()
  @MinLength(10)
  @MaxLength(3000)
  notes!: string;
}

export class ResubmitProjectDto {
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  projectUrl!: string;

  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  demoUrl?: string;

  @IsString()
  @MinLength(10)
  @MaxLength(3000)
  notes!: string;
}

export class CreateSubmissionFeedbackDto {
  @IsUUID()
  versionId!: string;

  @IsEnum(FeedbackDecision)
  decision!: FeedbackDecision;

  @IsString()
  @MinLength(10)
  @MaxLength(3000)
  body!: string;
}
