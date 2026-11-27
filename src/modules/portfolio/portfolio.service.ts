import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RequestActor } from '../../common/guards/auth.guard.js';
import {
  ToggleShowcaseDto,
  UpdatePortfolioProfileDto,
} from './dto/portfolio.dto.js';

@Injectable()
export class PortfolioService {
  constructor(private readonly prisma: PrismaService) {}

  async getPublicShowcase(departmentSlug?: string, trackSlug?: string) {
    const whereClause: any = {
      isPublicShowcase: true,
      student: {
        isActive: true,
        isPortfolioPublic: true,
      },
      department: {
        isPublished: true,
        ...(departmentSlug ? { slug: departmentSlug } : {}),
      },
      track: {
        isPublished: true,
        ...(trackSlug ? { slug: trackSlug } : {}),
      },
    };

    const rows = await this.prisma.projectSubmission.findMany({
      where: whereClause,
      orderBy: { updatedAt: 'desc' },
      take: 30,
      include: {
        student: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
            instituteName: true,
            semester: true,
          },
        },
        department: {
          select: { id: true, name: true, slug: true, code: true },
        },
        track: {
          select: { id: true, title: true, slug: true },
        },
        versions: {
          orderBy: { version: 'desc' },
          take: 1,
        },
        feedbacks: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: {
            reviewer: { select: { id: true, name: true } },
          },
        },
      },
    });

    return rows.map((sub) => {
      const latestVersion = sub.versions[0] || null;
      const latestFeedback = sub.feedbacks[0] || null;
      return {
        id: sub.id,
        title: sub.title || `${sub.track.title} — প্র্যাকটিক্যাল প্রজেক্ট`,
        status: sub.status,
        currentVersion: sub.currentVersion,
        updatedAt: sub.updatedAt,
        student: sub.student,
        department: sub.department,
        track: sub.track,
        projectUrl: latestVersion?.projectUrl || null,
        demoUrl: latestVersion?.demoUrl || null,
        notes: latestVersion?.notes || '',
        verifiedByMentor:
          sub.status === 'APPROVED' && latestFeedback?.reviewer
            ? latestFeedback.reviewer
            : null,
        mentorFeedbackExcerpt: latestFeedback?.body || null,
      };
    });
  }

  async getPublicStudentPortfolio(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        avatarUrl: true,
        bio: true,
        instituteName: true,
        semester: true,
        githubUrl: true,
        isPortfolioPublic: true,
        isActive: true,
        createdAt: true,
        planProgresses: {
          orderBy: { updatedAt: 'desc' },
          include: {
            track: {
              select: {
                id: true,
                title: true,
                slug: true,
                entryRole: true,
                requiredTools: true,
                department: {
                  select: { id: true, name: true, slug: true, code: true },
                },
                steps: {
                  where: { isPublished: true },
                  orderBy: { orderIndex: 'asc' },
                  select: { id: true, title: true, orderIndex: true },
                },
              },
            },
          },
        },
        projectSubmissions: {
          where: { isPublicShowcase: true },
          orderBy: { updatedAt: 'desc' },
          include: {
            department: { select: { id: true, name: true, slug: true, code: true } },
            track: { select: { id: true, title: true, slug: true } },
            versions: {
              orderBy: { version: 'desc' },
              take: 1,
            },
            feedbacks: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              include: {
                reviewer: { select: { id: true, name: true } },
              },
            },
          },
        },
      },
    });

    if (!user || !user.isActive || !user.isPortfolioPublic) {
      throw new NotFoundException('Student portfolio not found or is set to private');
    }

    const tracksProgress = user.planProgresses.map((p) => {
      const completedIds = Array.isArray(p.completedStepIds)
        ? (p.completedStepIds as string[])
        : [];
      const totalSteps = p.track.steps.length;
      const completedSteps = p.track.steps.filter((s) =>
        completedIds.includes(s.id),
      );
      const progressPercent =
        totalSteps > 0
          ? Math.min(100, Math.round((completedSteps.length / totalSteps) * 100))
          : 0;

      return {
        trackId: p.track.id,
        trackTitle: p.track.title,
        trackSlug: p.track.slug,
        entryRole: p.track.entryRole,
        requiredTools: p.track.requiredTools,
        department: p.track.department,
        completedCount: completedSteps.length,
        totalSteps,
        progressPercent,
        completedSteps,
      };
    });

    const showcasedProjects = user.projectSubmissions.map((sub) => {
      const latestVersion = sub.versions[0] || null;
      const latestFeedback = sub.feedbacks[0] || null;
      return {
        id: sub.id,
        title: sub.title || `${sub.track.title} — প্র্যাকটিক্যাল প্রজেক্ট`,
        status: sub.status,
        currentVersion: sub.currentVersion,
        updatedAt: sub.updatedAt,
        department: sub.department,
        track: sub.track,
        projectUrl: latestVersion?.projectUrl || null,
        demoUrl: latestVersion?.demoUrl || null,
        notes: latestVersion?.notes || '',
        verifiedByMentor:
          sub.status === 'APPROVED' && latestFeedback?.reviewer
            ? latestFeedback.reviewer
            : null,
        mentorFeedback: latestFeedback?.body || null,
      };
    });

    return {
      student: {
        id: user.id,
        name: user.name,
        avatarUrl: user.avatarUrl,
        bio: user.bio,
        instituteName: user.instituteName,
        semester: user.semester,
        githubUrl: user.githubUrl,
        createdAt: user.createdAt,
      },
      tracksProgress,
      showcasedProjects,
    };
  }

  async getMyPortfolio(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        bio: true,
        instituteName: true,
        semester: true,
        githubUrl: true,
        isPortfolioPublic: true,
        projectSubmissions: {
          orderBy: { updatedAt: 'desc' },
          include: {
            track: { select: { id: true, title: true, slug: true } },
            department: { select: { id: true, name: true, slug: true } },
            versions: { orderBy: { version: 'desc' }, take: 1 },
            feedbacks: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              include: { reviewer: { select: { id: true, name: true } } },
            },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async updateMyPortfolio(userId: string, dto: UpdatePortfolioProfileDto) {
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.bio !== undefined ? { bio: dto.bio.trim() || null } : {}),
        ...(dto.instituteName !== undefined
          ? { instituteName: dto.instituteName.trim() || null }
          : {}),
        ...(dto.semester !== undefined
          ? { semester: dto.semester.trim() || null }
          : {}),
        ...(dto.githubUrl !== undefined
          ? { githubUrl: dto.githubUrl.trim() || null }
          : {}),
        ...(dto.isPortfolioPublic !== undefined
          ? { isPortfolioPublic: dto.isPortfolioPublic }
          : {}),
      },
      select: {
        id: true,
        name: true,
        bio: true,
        instituteName: true,
        semester: true,
        githubUrl: true,
        isPortfolioPublic: true,
      },
    });
  }

  async toggleSubmissionShowcase(
    actor: RequestActor,
    submissionId: string,
    dto: ToggleShowcaseDto,
  ) {
    const submission = await this.prisma.projectSubmission.findUnique({
      where: { id: submissionId },
    });

    if (!submission) {
      throw new NotFoundException('Project submission not found');
    }

    if (submission.studentId !== actor.userId) {
      throw new ForbiddenException(
        'Only the submission owner can change public showcase visibility',
      );
    }

    return this.prisma.projectSubmission.update({
      where: { id: submissionId },
      data: {
        isPublicShowcase: dto.isPublicShowcase,
        ...(dto.title !== undefined ? { title: dto.title.trim() || null } : {}),
      },
    });
  }
}
