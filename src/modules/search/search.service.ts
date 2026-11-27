import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { QuestionStatus, RevisionStatus } from '../../generated/prisma/client.js';

@Injectable()
export class SearchService {
  constructor(private readonly prisma: PrismaService) {}

  async searchPublished(query: string, departmentSlug?: string) {
    const q = (query || '').trim();
    if (!q) {
      return { query: '', tracks: [], guides: [], questions: [] };
    }

    const deptFilter = departmentSlug
      ? { isPublished: true, slug: departmentSlug }
      : { isPublished: true };

    const [tracks, guides, questions] = await Promise.all([
      this.prisma.track.findMany({
        where: {
          isPublished: true,
          department: deptFilter,
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { summary: { contains: q, mode: 'insensitive' } },
            { dailyWork: { contains: q, mode: 'insensitive' } },
            { entryRole: { contains: q, mode: 'insensitive' } },
            { requiredTools: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: {
          id: true,
          title: true,
          slug: true,
          summary: true,
          entryRole: true,
          department: { select: { name: true, slug: true, code: true } },
        },
        take: 15,
      }),
      // Strictly PUBLISHED guide revisions in published departments/tracks (drafts never leak)
      this.prisma.guideRevision.findMany({
        where: {
          status: RevisionStatus.PUBLISHED,
          track: {
            isPublished: true,
            department: deptFilter,
          },
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { summary: { contains: q, mode: 'insensitive' } },
            { taskTitle: { contains: q, mode: 'insensitive' } },
            { taskDescription: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: {
          id: true,
          version: true,
          title: true,
          summary: true,
          taskTitle: true,
          publishedAt: true,
          track: {
            select: {
              slug: true,
              title: true,
              department: { select: { name: true, slug: true, code: true } },
            },
          },
        },
        take: 15,
      }),
      this.prisma.question.findMany({
        where: {
          status: { not: QuestionStatus.SPAM },
          department: deptFilter,
          track: { isPublished: true },
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { body: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: {
          id: true,
          title: true,
          body: true,
          status: true,
          createdAt: true,
          department: { select: { name: true, slug: true } },
          track: { select: { title: true, slug: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
    ]);

    return {
      query: q,
      tracks,
      guides,
      questions,
    };
  }
}
