import { Controller, Get, Param } from '@nestjs/common';
import { Public } from '../../common/guards/auth.guard.js';
import { TracksService } from './tracks.service.js';

@Controller('departments/:slug/tracks')
export class TracksController {
  constructor(private readonly tracksService: TracksService) {}

  @Public()
  @Get(':trackSlug')
  async getTrackGuide(
    @Param('slug') slug: string,
    @Param('trackSlug') trackSlug: string,
  ) {
    return this.tracksService.getPublishedTrackWithGuide(slug, trackSlug);
  }
}
