import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  DepartmentRole,
  GlobalRole,
  QuestionStatus,
  ReportTargetType,
} from '../../generated/prisma/client.js';
import { RequestActor } from '../../common/guards/auth.guard.js';
import {
  CreateAnswerDto,
  CreateQuestionDto,
  ReportContentDto,
} from './dto/community.dto.js';

@Injectable()
export class CommunityService {
  constructor(private readonly prisma: PrismaService) {}

  async createQuestion(actor: RequestActor, dto: CreateQuestionDto) {
    const track = await this.prisma.track.findUnique({
      where: { id: dto.trackId },
      select: { id: true, departmentId: true, isPublished: true },
    });

    if (!track || !track.isPublished) {
      throw new NotFoundException('Selected track is not found or not published');
    }

    const question = await this.prisma.question.create({
      data: {
        departmentId: track.departmentId,
        trackId: track.id,
        studentId: actor.userId,
        title: dto.title.trim(),
        body: dto.body.trim(),
        projectUrl: dto.projectUrl?.trim() || null,
        status: QuestionStatus.OPEN,
      },
      select: {
        id: true,
        title: true,
        createdAt: true,
      },
    });

    return { id: question.id, message: 'Question created successfully' };
  }

  async getQuestionById(id: string) {
    const question = await this.prisma.question.findUnique({
      where: { id },
      include: {
        department: {
          select: { id: true, name: true, slug: true, code: true },
        },
        track: {
          select: { id: true, title: true, slug: true },
        },
        student: {
          select: { id: true, name: true, avatarUrl: true },
        },
        assignedMentor: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
            bio: true,
            memberships: {
              select: { role: true, expertise: true, departmentId: true },
            },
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
                bio: true,
                memberships: {
                  select: { role: true, expertise: true, departmentId: true },
                },
              },
            },
          },
        },
      },
    });

    if (!question || question.status === QuestionStatus.SPAM) {
      throw new NotFoundException('Question not found');
    }

    return question;
  }

  async addAnswer(actor: RequestActor, questionId: string, dto: CreateAnswerDto) {
    const question = await this.prisma.question.findUnique({
      where: { id: questionId },
      include: {
        department: true,
      },
    });

    if (!question) {
      throw new NotFoundException('Question not found');
    }

    // Role check: unrelated department mentor cannot change/answer the thread!
    // Allowed:
    // 1. Platform Admin
    // 2. Members with DEPARTMENT_ADMIN, MENTOR, or MODERATOR in THIS question's department
    // 3. The student who originally asked the question (for follow-up clarifications)
    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const isOriginalStudent = question.studentId === actor.userId;
    const hasDeptStaffRole = actor.memberships.some(
      (m) =>
        m.departmentId === question.departmentId &&
        (m.role === DepartmentRole.MENTOR ||
          m.role === DepartmentRole.DEPARTMENT_ADMIN ||
          m.role === DepartmentRole.MODERATOR),
    );

    if (!isPlatformAdmin && !hasDeptStaffRole && !isOriginalStudent) {
      throw new ForbiddenException(
        'Only mentors from this department, staff, or the original student can reply to this thread',
      );
    }

    const answer = await this.prisma.answer.create({
      data: {
        questionId: question.id,
        authorId: actor.userId,
        body: dto.body.trim(),
      },
      include: {
        author: {
          select: {
            id: true,
            name: true,
            avatarUrl: true,
            bio: true,
          },
        },
      },
    });

    // If answered by a mentor or staff, transition question status to ANSWERED
    if (hasDeptStaffRole || isPlatformAdmin) {
      await this.prisma.question.update({
        where: { id: question.id },
        data: { status: QuestionStatus.ANSWERED },
      });
    }

    return {
      id: answer.id,
      body: answer.body,
      author: answer.author,
      createdAt: answer.createdAt,
    };
  }

  async getMyQuestions(studentId: string) {
    return this.prisma.question.findMany({
      where: { studentId },
      orderBy: { createdAt: 'desc' },
      include: {
        track: { select: { id: true, title: true, slug: true } },
        department: { select: { id: true, name: true, slug: true, code: true } },
        assignedMentor: { select: { id: true, name: true } },
        duplicateOf: { select: { id: true, title: true } },
        answers: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            body: true,
            createdAt: true,
            author: { select: { id: true, name: true } },
          },
        },
      },
    });
  }

  async reportQuestion(
    actor: RequestActor,
    questionId: string,
    dto: ReportContentDto,
  ) {
    const question = await this.prisma.question.findUnique({
      where: { id: questionId },
      select: { id: true, departmentId: true },
    });

    if (!question) {
      throw new NotFoundException('Question not found');
    }

    return this.prisma.contentReport.create({
      data: {
        departmentId: question.departmentId,
        reporterId: actor.userId,
        targetType: ReportTargetType.QUESTION,
        questionId: question.id,
        reason: dto.reason.trim(),
      },
    });
  }
}
