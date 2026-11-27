import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Put,
  Query,
} from '@nestjs/common';
import {
  CurrentActor,
  Public,
  type RequestActor,
} from '../../common/guards/auth.guard.js';
import {
  ToggleShowcaseDto,
  UpdatePortfolioProfileDto,
} from './dto/portfolio.dto.js';
import { PortfolioService } from './portfolio.service.js';

@Controller()
export class PortfolioController {
  constructor(private readonly portfolioService: PortfolioService) {}

  @Public()
  @Get('portfolio/showcase')
  async getPublicShowcase(
    @Query('departmentSlug') departmentSlug?: string,
    @Query('trackSlug') trackSlug?: string,
  ) {
    return this.portfolioService.getPublicShowcase(departmentSlug, trackSlug);
  }

  @Public()
  @Get('portfolio/students/:id')
  async getPublicStudentPortfolio(@Param('id') id: string) {
    return this.portfolioService.getPublicStudentPortfolio(id);
  }

  @Get('me/portfolio')
  async getMyPortfolio(@CurrentActor() actor: RequestActor) {
    return this.portfolioService.getMyPortfolio(actor.userId);
  }

  @Put('me/portfolio')
  async updateMyPortfolio(
    @CurrentActor() actor: RequestActor,
    @Body() dto: UpdatePortfolioProfileDto,
  ) {
    return this.portfolioService.updateMyPortfolio(actor.userId, dto);
  }

  @Patch('submissions/:id/showcase')
  async toggleSubmissionShowcase(
    @CurrentActor() actor: RequestActor,
    @Param('id') id: string,
    @Body() dto: ToggleShowcaseDto,
  ) {
    return this.portfolioService.toggleSubmissionShowcase(actor, id, dto);
  }
}
