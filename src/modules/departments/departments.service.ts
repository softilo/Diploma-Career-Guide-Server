import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateDepartmentDto } from './dto/department.dto.js';

@Injectable()
export class DepartmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllPublished() {
    return this.prisma.department.findMany({
      where: { isPublished: true },
      select: {
        id: true,
        name: true,
        slug: true,
        code: true,
        description: true,
        tracks: {
          where: { isPublished: true },
          select: {
            id: true,
            title: true,
            slug: true,
            summary: true,
            dailyWork: true,
            entryRole: true,
            requiredTools: true,
            salaryRange: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async findBySlug(slug: string) {
    const dept = await this.prisma.department.findUnique({
      where: { slug },
      select: {
        id: true,
        name: true,
        slug: true,
        code: true,
        description: true,
        tracks: {
          where: { isPublished: true },
          select: {
            id: true,
            title: true,
            slug: true,
            summary: true,
            dailyWork: true,
            entryRole: true,
            requiredTools: true,
            salaryRange: true,
          },
          orderBy: { title: 'asc' },
        },
        memberships: {
          where: {
            user: { isActive: true },
          },
          select: {
            id: true,
            role: true,
            expertise: true,
            user: {
              select: {
                id: true,
                name: true,
                avatarUrl: true,
                bio: true,
              },
            },
          },
        },
      },
    });

    if (!dept) {
      throw new NotFoundException(`Department '${slug}' not found`);
    }

    return dept;
  }

  async create(dto: CreateDepartmentDto) {
    const existing = await this.prisma.department.findFirst({
      where: {
        OR: [{ slug: dto.slug }, { code: dto.code }],
      },
    });

    if (existing) {
      throw new ConflictException('Department with this slug or code already exists');
    }

    return this.prisma.department.create({
      data: {
        name: dto.name.trim(),
        code: dto.code.trim().toUpperCase(),
        slug: dto.slug.trim().toLowerCase(),
        description: dto.description?.trim(),
      },
    });
  }
}
