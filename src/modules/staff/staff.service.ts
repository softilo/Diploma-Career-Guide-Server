import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  DepartmentRole,
  GlobalRole,
  QuestionStatus,
  ReportStatus,
  RevisionStatus,
} from '../../generated/prisma/client.js';
import { RequestActor } from '../../common/guards/auth.guard.js';
import {
  AppointStaffDto,
  AssignQuestionDto,
  CreateRevisionDto,
  MarkDuplicateQuestionDto,
  PublishRevisionDto,
  RequestChangesDto,
  ResolveReportDto,
  SpamQuestionDto,
} from './dto/staff.dto.js';

@Injectable()
export class StaffService {
  constructor(private readonly prisma: PrismaService) {}

  // 1. Revisions Management
  async getRevisionsQueue(actor: RequestActor, departmentId?: string) {
    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const allowedDeptIds = isPlatformAdmin
      ? null
      : actor.memberships.map((m) => m.departmentId);

    const whereDept = departmentId
      ? { id: departmentId }
      : allowedDeptIds
        ? { id: { in: allowedDeptIds } }
        : {};

    return this.prisma.guideRevision.findMany({
      where: {
        track: {
          department: whereDept,
        },
      },
      orderBy: { updatedAt: 'desc' },
      include: {
        track: {
          select: {
            id: true,
            title: true,
            slug: true,
            department: { select: { id: true, name: true, slug: true } },
          },
        },
        author: { select: { id: true, name: true, email: true } },
        reviewer: { select: { id: true, name: true, email: true } },
        revisionSteps: { orderBy: { orderIndex: 'asc' } },
      },
    });
  }

  async createRevision(actor: RequestActor, dto: CreateRevisionDto) {
    const track = await this.prisma.track.findUnique({
      where: { id: dto.trackId },
      include: { department: true },
    });

    if (!track) {
      throw new NotFoundException('Track not found');
    }

    // Check staff permissions for this department
    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const hasDeptRole = actor.memberships.some(
      (m) =>
        m.departmentId === track.departmentId &&
        (m.role === DepartmentRole.MENTOR || m.role === DepartmentRole.DEPARTMENT_ADMIN),
    );

    if (!isPlatformAdmin && !hasDeptRole) {
      throw new ForbiddenException('Staff permissions required for this department');
    }

    // Get the latest version number
    const latest = await this.prisma.guideRevision.findFirst({
      where: { trackId: track.id },
      orderBy: { version: 'desc' },
      select: { version: true },
    });

    const nextVersion = (latest?.version ?? 0) + 1;

    return this.prisma.$transaction(async (tx) => {
      const revision = await tx.guideRevision.create({
        data: {
          trackId: track.id,
          version: nextVersion,
          status: RevisionStatus.DRAFT,
          title: dto.title.trim(),
          summary: dto.summary.trim(),
          taskTitle: dto.taskTitle.trim(),
          taskDescription: dto.taskDescription.trim(),
          taskVerificationCriteria: dto.taskVerificationCriteria.trim(),
          portfolioOutcome: dto.portfolioOutcome.trim(),
          authorId: actor.userId,
        },
      });

      if (dto.steps && dto.steps.length > 0) {
        await tx.revisionStep.createMany({
          data: dto.steps.map((s) => ({
            revisionId: revision.id,
            stepKey: s.stepKey,
            orderIndex: s.orderIndex,
            title: s.title,
            description: s.description,
            resourceTitle: s.resourceTitle,
            resourceUrl: s.resourceUrl,
          })),
        });
      }

      return revision;
    });
  }

  async submitRevision(actor: RequestActor, id: string) {
    const revision = await this.prisma.guideRevision.findUnique({
      where: { id },
      include: { track: true },
    });

    if (!revision) {
      throw new NotFoundException('Revision not found');
    }

    if (revision.authorId !== actor.userId && actor.globalRole !== GlobalRole.PLATFORM_ADMIN) {
      throw new ForbiddenException('Only the author can submit this revision');
    }

    return this.prisma.guideRevision.update({
      where: { id },
      data: { status: RevisionStatus.SUBMITTED },
    });
  }

  async requestChanges(actor: RequestActor, id: string, dto: RequestChangesDto) {
    const revision = await this.prisma.guideRevision.findUnique({
      where: { id },
      include: { track: true },
    });

    if (!revision) {
      throw new NotFoundException('Revision not found');
    }

    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const isDeptAdmin = actor.memberships.some(
      (m) =>
        m.departmentId === revision.track.departmentId &&
        m.role === DepartmentRole.DEPARTMENT_ADMIN,
    );

    if (!isPlatformAdmin && !isDeptAdmin) {
      throw new ForbiddenException('Department Admin permission required to review drafts');
    }

    return this.prisma.guideRevision.update({
      where: { id },
      data: {
        status: RevisionStatus.CHANGES_REQUESTED,
        reviewerId: actor.userId,
        reviewNotes: dto.reviewNotes.trim(),
      },
    });
  }

  async publishRevision(actor: RequestActor, id: string, dto: PublishRevisionDto) {
    const revision = await this.prisma.guideRevision.findUnique({
      where: { id },
      include: {
        track: true,
        revisionSteps: { orderBy: { orderIndex: 'asc' } },
      },
    });

    if (!revision) {
      throw new NotFoundException('Revision not found');
    }

    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const isDeptAdmin = actor.memberships.some(
      (m) =>
        m.departmentId === revision.track.departmentId &&
        m.role === DepartmentRole.DEPARTMENT_ADMIN,
    );

    if (!isPlatformAdmin && !isDeptAdmin) {
      throw new ForbiddenException(
        'Department Admin permission required to publish revisions',
      );
    }

    // Optimistic concurrency check
    if (revision.version !== dto.expectedVersion) {
      throw new ConflictException(
        `Version conflict: expected version ${dto.expectedVersion}, but current is ${revision.version}`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      // 1. Archive previous published revision for this track
      await tx.guideRevision.updateMany({
        where: {
          trackId: revision.trackId,
          status: RevisionStatus.PUBLISHED,
        },
        data: { status: RevisionStatus.ARCHIVED },
      });

      // 2. Mark this revision as PUBLISHED
      const published = await tx.guideRevision.update({
        where: { id: revision.id },
        data: {
          status: RevisionStatus.PUBLISHED,
          reviewerId: actor.userId,
          publishedAt: new Date(),
        },
      });

      // 3. Update the track's publishedRevisionId
      await tx.track.update({
        where: { id: revision.trackId },
        data: {
          publishedRevisionId: published.id,
          title: revision.title,
          summary: revision.summary,
        },
      });

      // 4. Synchronize stable track steps from the revision steps
      if (revision.revisionSteps.length > 0) {
        for (const rStep of revision.revisionSteps) {
          await tx.trackStep.upsert({
            where: {
              trackId_stepKey: {
                trackId: revision.trackId,
                stepKey: rStep.stepKey,
              },
            },
            create: {
              trackId: revision.trackId,
              stepKey: rStep.stepKey,
              orderIndex: rStep.orderIndex,
              title: rStep.title,
              description: rStep.description,
              resourceTitle: rStep.resourceTitle,
              resourceUrl: rStep.resourceUrl,
              isPublished: true,
            },
            update: {
              orderIndex: rStep.orderIndex,
              title: rStep.title,
              description: rStep.description,
              resourceTitle: rStep.resourceTitle,
              resourceUrl: rStep.resourceUrl,
              isPublished: true,
            },
          });
        }
      }

      return published;
    });
  }

  // 2. Community Moderation & Triage
  async getQuestionsQueue(actor: RequestActor, departmentId?: string) {
    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const allowedDeptIds = isPlatformAdmin
      ? null
      : actor.memberships.map((m) => m.departmentId);

    const whereDept = departmentId
      ? { id: departmentId }
      : allowedDeptIds
        ? { id: { in: allowedDeptIds } }
        : {};

    return this.prisma.question.findMany({
      where: {
        department: whereDept,
      },
      orderBy: { createdAt: 'desc' },
      include: {
        department: { select: { id: true, name: true, slug: true } },
        track: { select: { id: true, title: true, slug: true } },
        student: { select: { id: true, name: true, email: true } },
        assignedMentor: { select: { id: true, name: true, email: true } },
        answers: {
          select: { id: true, author: { select: { name: true } }, createdAt: true },
        },
      },
    });
  }

  async assignQuestion(actor: RequestActor, questionId: string, dto: AssignQuestionDto) {
    const question = await this.prisma.question.findUnique({
      where: { id: questionId },
    });

    if (!question) {
      throw new NotFoundException('Question not found');
    }

    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const isModeratorOrAdmin = actor.memberships.some(
      (m) =>
        m.departmentId === question.departmentId &&
        (m.role === DepartmentRole.MODERATOR ||
          m.role === DepartmentRole.DEPARTMENT_ADMIN),
    );

    if (!isPlatformAdmin && !isModeratorOrAdmin) {
      throw new ForbiddenException(
        'Department moderator or admin permissions required to assign questions',
      );
    }

    // Verify assigned mentor belongs to this department
    const mentorMembership = await this.prisma.membership.findFirst({
      where: {
        userId: dto.mentorId,
        departmentId: question.departmentId,
        role: DepartmentRole.MENTOR,
      },
    });

    if (!mentorMembership && !isPlatformAdmin) {
      throw new ConflictException(
        'Selected user is not an active mentor in this department',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.question.update({
        where: { id: questionId },
        data: {
          assignedMentorId: dto.mentorId,
          status: QuestionStatus.ASSIGNED,
        },
      });

      await tx.moderationLog.create({
        data: {
          departmentId: question.departmentId,
          actorId: actor.userId,
          action: 'ASSIGN_MENTOR',
          targetType: 'QUESTION',
          targetId: questionId,
          details: `Assigned mentor ${dto.mentorId}`,
        },
      });

      return updated;
    });
  }

  async flagSpam(actor: RequestActor, questionId: string, dto: SpamQuestionDto) {
    const question = await this.prisma.question.findUnique({
      where: { id: questionId },
    });

    if (!question) {
      throw new NotFoundException('Question not found');
    }

    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const isModeratorOrAdmin = actor.memberships.some(
      (m) =>
        m.departmentId === question.departmentId &&
        (m.role === DepartmentRole.MODERATOR ||
          m.role === DepartmentRole.DEPARTMENT_ADMIN),
    );

    if (!isPlatformAdmin && !isModeratorOrAdmin) {
      throw new ForbiddenException(
        'Department moderator or admin permissions required to moderate questions',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.question.update({
        where: { id: questionId },
        data: {
          status: QuestionStatus.SPAM,
          spamReason: dto.spamReason.trim(),
        },
      });

      await tx.moderationLog.create({
        data: {
          departmentId: question.departmentId,
          actorId: actor.userId,
          action: 'FLAG_SPAM',
          targetType: 'QUESTION',
          targetId: questionId,
          details: dto.spamReason.trim(),
        },
      });

      return updated;
    });
  }

  async markDuplicate(
    actor: RequestActor,
    questionId: string,
    dto: MarkDuplicateQuestionDto,
  ) {
    if (questionId === dto.duplicateOfId) {
      throw new ConflictException('A question cannot be marked as duplicate of itself');
    }

    const [question, target] = await Promise.all([
      this.prisma.question.findUnique({ where: { id: questionId } }),
      this.prisma.question.findUnique({ where: { id: dto.duplicateOfId } }),
    ]);

    if (!question || !target) {
      throw new NotFoundException('Question or target duplicate question not found');
    }

    if (question.departmentId !== target.departmentId) {
      throw new ConflictException('Duplicate target must be in the same department');
    }

    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const isModeratorOrAdmin = actor.memberships.some(
      (m) =>
        m.departmentId === question.departmentId &&
        (m.role === DepartmentRole.MODERATOR ||
          m.role === DepartmentRole.DEPARTMENT_ADMIN),
    );

    if (!isPlatformAdmin && !isModeratorOrAdmin) {
      throw new ForbiddenException(
        'Department moderator or admin permissions required',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.question.update({
        where: { id: questionId },
        data: { duplicateOfId: target.id },
        include: { duplicateOf: { select: { id: true, title: true } } },
      });

      await tx.moderationLog.create({
        data: {
          departmentId: question.departmentId,
          actorId: actor.userId,
          action: 'MARK_DUPLICATE',
          targetType: 'QUESTION',
          targetId: questionId,
          details: `Marked duplicate of ${target.id} (${target.title})`,
        },
      });

      return updated;
    });
  }

  async getReportsQueue(actor: RequestActor, departmentId?: string) {
    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const allowedDeptIds = isPlatformAdmin
      ? null
      : actor.memberships
          .filter(
            (m) =>
              m.role === DepartmentRole.MODERATOR ||
              m.role === DepartmentRole.DEPARTMENT_ADMIN,
          )
          .map((m) => m.departmentId);

    const whereDept = departmentId
      ? { id: departmentId }
      : allowedDeptIds
        ? { id: { in: allowedDeptIds } }
        : {};

    return this.prisma.contentReport.findMany({
      where: { department: whereDept },
      orderBy: { createdAt: 'desc' },
      include: {
        reporter: { select: { id: true, name: true, email: true } },
        resolvedBy: { select: { id: true, name: true } },
        question: { select: { id: true, title: true, status: true } },
        department: { select: { id: true, name: true } },
      },
    });
  }

  async resolveReport(
    actor: RequestActor,
    reportId: string,
    dto: ResolveReportDto,
  ) {
    const report = await this.prisma.contentReport.findUnique({
      where: { id: reportId },
    });

    if (!report) {
      throw new NotFoundException('Report not found');
    }

    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const isModeratorOrAdmin = actor.memberships.some(
      (m) =>
        m.departmentId === report.departmentId &&
        (m.role === DepartmentRole.MODERATOR ||
          m.role === DepartmentRole.DEPARTMENT_ADMIN),
    );

    if (!isPlatformAdmin && !isModeratorOrAdmin) {
      throw new ForbiddenException(
        'Department moderator or admin permissions required',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.contentReport.update({
        where: { id: reportId },
        data: {
          status: dto.status,
          resolvedById: actor.userId,
          resolutionNotes: dto.resolutionNotes?.trim() || null,
          resolvedAt: new Date(),
        },
      });

      await tx.moderationLog.create({
        data: {
          departmentId: report.departmentId,
          actorId: actor.userId,
          action:
            dto.status === ReportStatus.RESOLVED
              ? 'RESOLVE_REPORT'
              : 'DISMISS_REPORT',
          targetType: report.targetType,
          targetId: report.questionId || report.answerId || report.id,
          details: dto.resolutionNotes?.trim() || report.reason,
        },
      });

      return updated;
    });
  }

  async getModerationLogs(actor: RequestActor, departmentId?: string) {
    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const allowedDeptIds = isPlatformAdmin
      ? null
      : actor.memberships.map((m) => m.departmentId);

    const whereDept = departmentId
      ? { id: departmentId }
      : allowedDeptIds
        ? { id: { in: allowedDeptIds } }
        : {};

    return this.prisma.moderationLog.findMany({
      where: { department: whereDept },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        actor: { select: { id: true, name: true } },
        department: { select: { id: true, name: true } },
      },
    });
  }

  // 3. Department & Membership Administration
  async getMemberships(actor: RequestActor, departmentId?: string) {
    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const allowedDeptIds = isPlatformAdmin
      ? null
      : actor.memberships.map((m) => m.departmentId);

    const whereDept = departmentId
      ? { id: departmentId }
      : allowedDeptIds
        ? { id: { in: allowedDeptIds } }
        : {};

    return this.prisma.membership.findMany({
      where: {
        department: whereDept,
      },
      include: {
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
        department: { select: { id: true, name: true, slug: true, code: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async appointStaff(actor: RequestActor, dto: AppointStaffDto) {
    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const isDeptAdmin = actor.memberships.some(
      (m) =>
        m.departmentId === dto.departmentId &&
        m.role === DepartmentRole.DEPARTMENT_ADMIN,
    );

    // Platform admin can appoint any role including DEPARTMENT_ADMIN
    // Department admin can appoint MENTOR and MODERATOR in their department
    if (dto.role === DepartmentRole.DEPARTMENT_ADMIN && !isPlatformAdmin) {
      throw new ForbiddenException(
        'Only Platform Admin can appoint Department Admins',
      );
    }

    if (!isPlatformAdmin && !isDeptAdmin) {
      throw new ForbiddenException(
        'Staff appointment permissions required for this department',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase().trim() },
    });

    if (!user) {
      throw new NotFoundException(`User with email '${dto.email}' not found. Ask them to register first.`);
    }

    return this.prisma.membership.upsert({
      where: {
        userId_departmentId_role: {
          userId: user.id,
          departmentId: dto.departmentId,
          role: dto.role,
        },
      },
      create: {
        userId: user.id,
        departmentId: dto.departmentId,
        role: dto.role,
        expertise: dto.expertise?.trim() || null,
      },
      update: {
        expertise: dto.expertise?.trim() || null,
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        department: { select: { id: true, name: true, slug: true } },
      },
    });
  }

  async removeStaff(actor: RequestActor, membershipId: string) {
    const membership = await this.prisma.membership.findUnique({
      where: { id: membershipId },
    });

    if (!membership) {
      throw new NotFoundException('Membership not found');
    }

    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const isDeptAdmin = actor.memberships.some(
      (m) =>
        m.departmentId === membership.departmentId &&
        m.role === DepartmentRole.DEPARTMENT_ADMIN,
    );

    if (membership.role === DepartmentRole.DEPARTMENT_ADMIN && !isPlatformAdmin) {
      throw new ForbiddenException(
        'Only Platform Admin can remove Department Admins',
      );
    }

    if (!isPlatformAdmin && !isDeptAdmin) {
      throw new ForbiddenException('Staff permissions required');
    }

    return this.prisma.membership.delete({
      where: { id: membershipId },
    });
  }
}
