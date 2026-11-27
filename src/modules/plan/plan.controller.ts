import { Body, Controller, Get, Post, Put } from '@nestjs/common';
import { CurrentActor, type RequestActor } from '../../common/guards/auth.guard.js';
import { MergePlanDto, UpdatePlanDto } from './dto/plan.dto.js';
import { PlanService } from './plan.service.js';

@Controller('me/plan')
export class PlanController {
  constructor(private readonly planService: PlanService) {}

  @Get()
  async getPlan(@CurrentActor() actor: RequestActor) {
    return this.planService.getUserPlan(actor.userId);
  }

  @Put()
  async updatePlan(
    @CurrentActor() actor: RequestActor,
    @Body() dto: UpdatePlanDto,
  ) {
    return this.planService.updateTrackPlan(actor.userId, dto);
  }

  @Post('merge')
  async mergePlans(
    @CurrentActor() actor: RequestActor,
    @Body() dto: MergePlanDto,
  ) {
    return this.planService.mergePlans(actor.userId, dto);
  }
}
