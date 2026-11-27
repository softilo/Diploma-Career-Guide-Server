import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { MergePlanDto, UpdatePlanDto } from './dto/plan.dto.js';

@Injectable()
export class PlanService {
  constructor(private readonly prisma: PrismaService) {}

  async getUserPlan(userId: string) {
    const plans = await this.prisma.planProgress.findMany({
      where: { userId },
      include: {
        track: {
          select: {
            id: true,
            title: true,
            slug: true,
            department: {
              select: {
                id: true,
                name: true,
                slug: true,
                code: true,
              },
            },
            steps: {
              where: { isPublished: true },
              orderBy: { orderIndex: 'asc' },
              select: {
                id: true,
                stepKey: true,
                orderIndex: true,
                title: true,
                estimatedHours: true,
              },
            },
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return plans.map((p) => {
      const completedIds = Array.isArray(p.completedStepIds)
        ? (p.completedStepIds as string[])
        : [];
      const totalSteps = p.track.steps.length;
      const completedCount = completedIds.length;
      const progressPercent = totalSteps > 0 ? Math.round((completedCount / totalSteps) * 100) : 0;

      return {
        trackId: p.trackId,
        trackTitle: p.track.title,
        trackSlug: p.track.slug,
        department: p.track.department,
        completedStepIds: completedIds,
        totalSteps,
        completedCount,
        progressPercent,
        isCompleted: p.isCompleted,
        savedAt: p.savedAt,
        updatedAt: p.updatedAt,
      };
    });
  }

  async updateTrackPlan(userId: string, dto: UpdatePlanDto) {
    const track = await this.prisma.track.findUnique({
      where: { id: dto.trackId },
      include: {
        steps: { where: { isPublished: true } },
      },
    });

    if (!track) {
      throw new NotFoundException('Track not found');
    }

    const uniqueSteps = Array.from(new Set(dto.completedStepIds));
    const isCompleted = track.steps.length > 0 && uniqueSteps.length >= track.steps.length;

    const progress = await this.prisma.planProgress.upsert({
      where: {
        userId_trackId: {
          userId,
          trackId: dto.trackId,
        },
      },
      create: {
        userId,
        trackId: dto.trackId,
        completedStepIds: uniqueSteps,
        isCompleted,
      },
      update: {
        completedStepIds: uniqueSteps,
        isCompleted,
      },
    });

    return {
      success: true,
      trackId: progress.trackId,
      completedStepIds: progress.completedStepIds,
      isCompleted: progress.isCompleted,
      updatedAt: progress.updatedAt,
    };
  }

  async mergePlans(userId: string, dto: MergePlanDto) {
    const results = [];

    for (const item of dto.items) {
      const existing = await this.prisma.planProgress.findUnique({
        where: {
          userId_trackId: {
            userId,
            trackId: item.trackId,
          },
        },
      });

      const existingIds = Array.isArray(existing?.completedStepIds)
        ? (existing.completedStepIds as string[])
        : [];

      // Union: retain existing progress and add new device steps without duplicates
      const mergedSet = new Set([...existingIds, ...item.completedStepIds]);
      const mergedArray = Array.from(mergedSet);

      const track = await this.prisma.track.findUnique({
        where: { id: item.trackId },
        include: { steps: { where: { isPublished: true } } },
      });

      const isCompleted =
        track && track.steps.length > 0 && mergedArray.length >= track.steps.length;

      const updated = await this.prisma.planProgress.upsert({
        where: {
          userId_trackId: {
            userId,
            trackId: item.trackId,
          },
        },
        create: {
          userId,
          trackId: item.trackId,
          completedStepIds: mergedArray,
          isCompleted: Boolean(isCompleted),
        },
        update: {
          completedStepIds: mergedArray,
          isCompleted: Boolean(isCompleted),
        },
      });

      results.push(updated);
    }

    return {
      success: true,
      mergedCount: results.length,
      plans: await this.getUserPlan(userId),
    };
  }
}
