import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { CurrentActor, type RequestActor } from '../../common/guards/auth.guard.js';
import { RateLimit } from '../../common/guards/rate-limit.guard.js';
import {
  CreateMentorApplicationDto,
  CreateSubmissionDto,
  CreateSubmissionFeedbackDto,
  DecideMentorApplicationDto,
  ResubmitProjectDto,
} from './dto/mentorship.dto.js';
import { MentorshipService } from './mentorship.service.js';

@Controller()
export class MentorshipController {
  constructor(private readonly mentorshipService: MentorshipService) {}

  // Mentor Applications
  @RateLimit(5, 60_000)
  @Post('mentor-applications')
  async applyForMentor(
    @CurrentActor() actor: RequestActor,
    @Body() dto: CreateMentorApplicationDto,
  ) {
    return this.mentorshipService.applyForMentor(actor, dto);
  }

  @Get('mentor-applications/me')
  async getMyApplications(@CurrentActor() actor: RequestActor) {
    return this.mentorshipService.getMyApplications(actor.userId);
  }

  @Get('staff/mentor-applications')
  async getApplicationsQueue(
    @CurrentActor() actor: RequestActor,
    @Query('departmentId') departmentId?: string,
  ) {
    return this.mentorshipService.getApplicationsQueue(actor, departmentId);
  }

  @Post('staff/mentor-applications/:id/decide')
  async decideApplication(
    @CurrentActor() actor: RequestActor,
    @Param('id') id: string,
    @Body() dto: DecideMentorApplicationDto,
  ) {
    return this.mentorshipService.decideApplication(actor, id, dto);
  }

  // Project Submissions & Feedback
  @RateLimit(10, 60_000)
  @Post('submissions')
  async createSubmission(
    @CurrentActor() actor: RequestActor,
    @Body() dto: CreateSubmissionDto,
  ) {
    return this.mentorshipService.createSubmission(actor, dto);
  }

  @Get('submissions/me')
  async getMySubmissions(@CurrentActor() actor: RequestActor) {
    return this.mentorshipService.getMySubmissions(actor.userId);
  }

  @Get('submissions/:id')
  async getSubmissionById(
    @CurrentActor() actor: RequestActor,
    @Param('id') id: string,
  ) {
    return this.mentorshipService.getSubmissionById(actor, id);
  }

  @RateLimit(10, 60_000)
  @Post('submissions/:id/resubmit')
  async resubmitProject(
    @CurrentActor() actor: RequestActor,
    @Param('id') id: string,
    @Body() dto: ResubmitProjectDto,
  ) {
    return this.mentorshipService.resubmitProject(actor, id, dto);
  }

  @Get('staff/submissions')
  async getSubmissionsReviewQueue(
    @CurrentActor() actor: RequestActor,
    @Query('departmentId') departmentId?: string,
  ) {
    return this.mentorshipService.getSubmissionsReviewQueue(actor, departmentId);
  }

  @Post('staff/submissions/:id/feedback')
  async addSubmissionFeedback(
    @CurrentActor() actor: RequestActor,
    @Param('id') id: string,
    @Body() dto: CreateSubmissionFeedbackDto,
  ) {
    return this.mentorshipService.addSubmissionFeedback(actor, id, dto);
  }
}
