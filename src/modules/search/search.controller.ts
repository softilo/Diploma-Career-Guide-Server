import { Controller, Get, Query } from '@nestjs/common';
import { Public } from '../../common/guards/auth.guard.js';
import { SearchService } from './search.service.js';

@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Public()
  @Get()
  async search(
    @Query('q') q: string,
    @Query('departmentSlug') departmentSlug?: string,
  ) {
    return this.searchService.searchPublished(q, departmentSlug);
  }
}
