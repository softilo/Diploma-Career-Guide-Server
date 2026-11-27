import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { QuestionStatus, RevisionStatus } from '../../generated/prisma/client.js';

@Injectable()
export class TracksService {
  constructor(private readonly prisma: PrismaService) {}

  async getPublishedTrackWithGuide(deptSlug: string, trackSlug: string) {
    const track = await this.prisma.track.findFirst({
      where: {
        slug: trackSlug,
        isPublished: true,
        department: {
          slug: deptSlug,
          isPublished: true,
        },
      },
      include: {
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
            description: true,
            estimatedHours: true,
            resourceTitle: true,
            resourceUrl: true,
          },
        },
        revisions: {
          where: { status: RevisionStatus.PUBLISHED },
          orderBy: { version: 'desc' },
          take: 1,
          include: {
            author: {
              select: {
                id: true,
                name: true,
                avatarUrl: true,
                bio: true,
              },
            },
            reviewer: {
              select: {
                id: true,
                name: true,
                avatarUrl: true,
                bio: true,
              },
            },
            revisionSteps: {
              orderBy: { orderIndex: 'asc' },
            },
          },
        },
        questions: {
          where: {
            status: { not: QuestionStatus.SPAM },
          },
          orderBy: { createdAt: 'desc' },
          take: 20,
          include: {
            student: {
              select: {
                id: true,
                name: true,
                avatarUrl: true,
              },
            },
            assignedMentor: {
              select: {
                id: true,
                name: true,
                avatarUrl: true,
              },
            },
            duplicateOf: {
              select: {
                id: true,
                title: true,
                track: { select: { slug: true } },
              },
            },
            answers: {
              orderBy: { createdAt: 'asc' },
              include: {
                author: {
                  select: {
                    id: true,
                    name: true,
                    avatarUrl: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!track) {
      throw new NotFoundException(
        `Track '${trackSlug}' in department '${deptSlug}' not found or not published`,
      );
    }

    const publishedRevision = track.revisions[0] ?? null;

    return {
      id: track.id,
      title: track.title,
      slug: track.slug,
      summary: track.summary,
      dailyWork: track.dailyWork,
      entryRole: track.entryRole,
      requiredTools: track.requiredTools,
      salaryRange: track.salaryRange,
      department: track.department,
      steps: track.steps,
      guide: publishedRevision
        ? {
            id: publishedRevision.id,
            version: publishedRevision.version,
            title: publishedRevision.title,
            summary: publishedRevision.summary,
            taskTitle: publishedRevision.taskTitle,
            taskDescription: publishedRevision.taskDescription,
            taskVerificationCriteria: publishedRevision.taskVerificationCriteria,
            portfolioOutcome: publishedRevision.portfolioOutcome,
            author: publishedRevision.author,
            reviewer: publishedRevision.reviewer,
            reviewNotes: publishedRevision.reviewNotes,
            publishedAt: publishedRevision.publishedAt,
            steps: publishedRevision.revisionSteps,
          }
        : null,
      questions: track.questions,
    };
  }

  async findById(id: string) {
    const track = await this.prisma.track.findUnique({
      where: { id },
      include: {
        department: true,
        steps: { orderBy: { orderIndex: 'asc' } },
      },
    });

    if (!track) {
      throw new NotFoundException(`Track with id '${id}' not found`);
    }

    return track;
  }
}
