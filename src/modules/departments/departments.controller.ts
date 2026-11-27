import {
  Body,
  Controller,
  Get,
  Param,
  Post,
} from '@nestjs/common';
import { Public, Roles } from '../../common/guards/auth.guard.js';
import { GlobalRole } from '../../generated/prisma/client.js';
import { DepartmentsService } from './departments.service.js';
import { CreateDepartmentDto } from './dto/department.dto.js';

@Controller('departments')
export class DepartmentsController {
  constructor(private readonly departmentsService: DepartmentsService) {}

  @Public()
  @Get()
  async findAll() {
    return this.departmentsService.findAllPublished();
  }

  @Public()
  @Get('mentors/:id')
  async findMentorProfile(@Param('id') id: string) {
    return this.departmentsService.findMentorProfile(id);
  }

  @Public()
  @Get(':slug')
  async findOne(@Param('slug') slug: string) {
    return this.departmentsService.findBySlug(slug);
  }

  @Roles(GlobalRole.PLATFORM_ADMIN)
  @Post()
  async create(@Body() dto: CreateDepartmentDto) {
    return this.departmentsService.create(dto);
  }
}
