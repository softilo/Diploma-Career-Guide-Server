import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentActor, Roles, type RequestActor } from '../../common/guards/auth.guard.js';
import { GlobalRole } from '../../generated/prisma/client.js';
import {
  AppointStaffDto,
  AssignQuestionDto,
  CreateEscalationDto,
  CreateRevisionDto,
  CreateTrackDto,
  HandleEscalationDto,
  MarkDuplicateQuestionDto,
  PublishRevisionDto,
  RequestChangesDto,
  ResolveReportDto,
  SpamQuestionDto,
} from './dto/staff.dto.js';
import { StaffService } from './staff.service.js';

@Controller('staff')
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  // Revisions queue & publishing (supports V3 stale-guide & review date filters)
  @Get('revisions')
  async getRevisionsQueue(
    @CurrentActor() actor: RequestActor,
    @Query('departmentId') departmentId?: string,
    @Query('reviewedBefore') reviewedBefore?: string,
    @Query('staleDays') staleDays?: string,
  ) {
    return this.staffService.getRevisionsQueue(actor, {
      departmentId,
      reviewedBefore,
      staleDays: staleDays ? Number(staleDays) : undefined,
    });
  }

  @Post('revisions')
  async createRevision(
    @CurrentActor() actor: RequestActor,
    @Body() dto: CreateRevisionDto,
  ) {
    return this.staffService.createRevision(actor, dto);
  }

  @Post('revisions/:id/submit')
  async submitRevision(
    @CurrentActor() actor: RequestActor,
    @Param('id') id: string,
  ) {
    return this.staffService.submitRevision(actor, id);
  }

  @Post('revisions/:id/request-changes')
  async requestChanges(
    @CurrentActor() actor: RequestActor,
    @Param('id') id: string,
    @Body() dto: RequestChangesDto,
  ) {
    return this.staffService.requestChanges(actor, id, dto);
  }

  @Post('revisions/:id/publish')
  async publishRevision(
    @CurrentActor() actor: RequestActor,
    @Param('id') id: string,
    @Body() dto: PublishRevisionDto,
  ) {
    return this.staffService.publishRevision(actor, id, dto);
  }

  // Questions queue & moderation
  @Get('questions')
  async getQuestionsQueue(
    @CurrentActor() actor: RequestActor,
    @Query('departmentId') departmentId?: string,
  ) {
    return this.staffService.getQuestionsQueue(actor, departmentId);
  }

  @Patch('questions/:id/assign')
  async assignQuestion(
    @CurrentActor() actor: RequestActor,
    @Param('id') id: string,
    @Body() dto: AssignQuestionDto,
  ) {
    return this.staffService.assignQuestion(actor, id, dto);
  }

  @Patch('questions/:id/spam')
  async flagSpam(
    @CurrentActor() actor: RequestActor,
    @Param('id') id: string,
    @Body() dto: SpamQuestionDto,
  ) {
    return this.staffService.flagSpam(actor, id, dto);
  }

  @Patch('questions/:id/duplicate')
  async markDuplicate(
    @CurrentActor() actor: RequestActor,
    @Param('id') id: string,
    @Body() dto: MarkDuplicateQuestionDto,
  ) {
    return this.staffService.markDuplicate(actor, id, dto);
  }

  @Get('reports')
  async getReportsQueue(
    @CurrentActor() actor: RequestActor,
    @Query('departmentId') departmentId?: string,
  ) {
    return this.staffService.getReportsQueue(actor, departmentId);
  }

  @Patch('reports/:id/resolve')
  async resolveReport(
    @CurrentActor() actor: RequestActor,
    @Param('id') id: string,
    @Body() dto: ResolveReportDto,
  ) {
    return this.staffService.resolveReport(actor, id, dto);
  }

  @Get('moderation-logs')
  async getModerationLogs(
    @CurrentActor() actor: RequestActor,
    @Query('departmentId') departmentId?: string,
  ) {
    return this.staffService.getModerationLogs(actor, departmentId);
  }

  // Memberships administration
  @Get('memberships')
  async getMemberships(
    @CurrentActor() actor: RequestActor,
    @Query('departmentId') departmentId?: string,
  ) {
    return this.staffService.getMemberships(actor, departmentId);
  }

  @Post('memberships')
  async appointStaff(
    @CurrentActor() actor: RequestActor,
    @Body() dto: AppointStaffDto,
  ) {
    return this.staffService.appointStaff(actor, dto);
  }

  @Delete('memberships/:id')
  async removeStaff(
    @CurrentActor() actor: RequestActor,
    @Param('id') id: string,
  ) {
    return this.staffService.removeStaff(actor, id);
  }

  // V3: Multi-department onboarding, tracks, launch gate, metrics & escalations
  @Get('departments')
  async getAllDepartmentsForStaff(@CurrentActor() actor: RequestActor) {
    return this.staffService.getAllDepartmentsForStaff(actor);
  }

  @Post('tracks')
  async createTrack(
    @CurrentActor() actor: RequestActor,
    @Body() dto: CreateTrackDto,
  ) {
    return this.staffService.createTrack(actor, dto);
  }

  @Post('departments/:id/launch')
  async launchDepartment(
    @CurrentActor() actor: RequestActor,
    @Param('id') id: string,
  ) {
    return this.staffService.launchDepartment(actor, id);
  }

  @Get('metrics')
  async getDepartmentMetrics(
    @CurrentActor() actor: RequestActor,
    @Query('departmentId') departmentId: string,
    @Query('windowDays') windowDays?: string,
  ) {
    return this.staffService.getDepartmentMetrics(
      actor,
      departmentId,
      windowDays ? Number(windowDays) : 30,
    );
  }

  @Post('escalations')
  async createEscalation(
    @CurrentActor() actor: RequestActor,
    @Body() dto: CreateEscalationDto,
  ) {
    return this.staffService.createEscalation(actor, dto);
  }

  @Get('escalations')
  async getEscalations(
    @CurrentActor() actor: RequestActor,
    @Query('departmentId') departmentId?: string,
  ) {
    return this.staffService.getEscalations(actor, departmentId);
  }

  @Roles(GlobalRole.PLATFORM_ADMIN)
  @Patch('escalations/:id/handle')
  async handleEscalation(
    @CurrentActor() actor: RequestActor,
    @Param('id') id: string,
    @Body() dto: HandleEscalationDto,
  ) {
    return this.staffService.handleEscalation(actor, id, dto);
  }
}
