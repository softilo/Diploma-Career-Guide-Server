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
import { CurrentActor, type RequestActor } from '../../common/guards/auth.guard.js';
import {
  AppointStaffDto,
  AssignQuestionDto,
  CreateRevisionDto,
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

  // Revisions queue & publishing
  @Get('revisions')
  async getRevisionsQueue(
    @CurrentActor() actor: RequestActor,
    @Query('departmentId') departmentId?: string,
  ) {
    return this.staffService.getRevisionsQueue(actor, departmentId);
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
}
