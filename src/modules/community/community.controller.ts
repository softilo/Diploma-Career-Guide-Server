import {
  Body,
  Controller,
  Get,
  Param,
  Post,
} from '@nestjs/common';
import { CurrentActor, Public, type RequestActor } from '../../common/guards/auth.guard.js';
import { RateLimit } from '../../common/guards/rate-limit.guard.js';
import { CommunityService } from './community.service.js';
import {
  CreateAnswerDto,
  CreateQuestionDto,
  ReportContentDto,
} from './dto/community.dto.js';

@Controller('questions')
export class CommunityController {
  constructor(private readonly communityService: CommunityService) {}

  @RateLimit(10, 60_000)
  @Post()
  async createQuestion(
    @CurrentActor() actor: RequestActor,
    @Body() dto: CreateQuestionDto,
  ) {
    return this.communityService.createQuestion(actor, dto);
  }

  @Public()
  @Get(':id')
  async getQuestion(@Param('id') id: string) {
    return this.communityService.getQuestionById(id);
  }

  @RateLimit(20, 60_000)
  @Post(':id/answers')
  async addAnswer(
    @CurrentActor() actor: RequestActor,
    @Param('id') id: string,
    @Body() dto: CreateAnswerDto,
  ) {
    return this.communityService.addAnswer(actor, id, dto);
  }

  @Get('my/threads')
  async getMyQuestions(@CurrentActor() actor: RequestActor) {
    return this.communityService.getMyQuestions(actor.userId);
  }

  @RateLimit(10, 60_000)
  @Post(':id/report')
  async reportQuestion(
    @CurrentActor() actor: RequestActor,
    @Param('id') id: string,
    @Body() dto: ReportContentDto,
  ) {
    return this.communityService.reportQuestion(actor, id, dto);
  }
}
