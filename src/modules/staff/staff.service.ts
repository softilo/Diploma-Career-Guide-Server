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
  CreateEscalationDto,
  CreateRevisionDto,
  CreateTrackDto,
  HandleEscalationDto,
  MarkDuplicateQuestionDto,
  PublishRevisionDto,
  RequestChangesDto,
  ResolveReportDto,
  SpamQuestionDto,
} from './dto/staff.dto.js';

@Injectable()
export class StaffService {
  constructor(private readonly prisma: PrismaService) {}

  // 1. Revisions Management (supports V3 editorial date filter & stale reminders)
  async getRevisionsQueue(
    actor: RequestActor,
    filters?: { departmentId?: string; reviewedBefore?: string; staleDays?: number },
  ) {
    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const allowedDeptIds = isPlatformAdmin
      ? null
      : actor.memberships.map((m) => m.departmentId);

    if (
      filters?.departmentId &&
      allowedDeptIds &&
      !allowedDeptIds.includes(filters.departmentId)
    ) {
      throw new ForbiddenException('Department is outside your assigned scope');
    }

    const whereDept = filters?.departmentId
      ? { id: filters.departmentId }
      : allowedDeptIds
        ? { id: { in: allowedDeptIds } }
        : {};

    const whereClause: any = {
      track: {
        department: whereDept,
      },
    };

    if (filters?.reviewedBefore) {
      whereClause.publishedAt = {
        lte: new Date(filters.reviewedBefore),
      };
    }

    const staleThresholdDays = filters?.staleDays ?? 90;
    const nowMs = Date.now();

    const rows = await this.prisma.guideRevision.findMany({
      where: whereClause,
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

    const enriched = rows.map((r) => {
      const refDate = r.publishedAt || r.updatedAt;
      const daysSinceReview = Math.floor(
        (nowMs - new Date(refDate).getTime()) / (1000 * 60 * 60 * 24),
      );
      const isStale =
        r.status === RevisionStatus.PUBLISHED && daysSinceReview >= staleThresholdDays;
      return {
        ...r,
        daysSinceReview,
        isStale,
      };
    });

    if (filters?.staleDays !== undefined) {
      return enriched.filter((r) => r.isStale);
    }

    return enriched;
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

    if (departmentId && allowedDeptIds && !allowedDeptIds.includes(departmentId)) {
      throw new ForbiddenException('Department is outside your assigned scope');
    }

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

    if (departmentId && allowedDeptIds && !allowedDeptIds.includes(departmentId)) {
      throw new ForbiddenException('Department is outside your assigned scope');
    }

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

    if (departmentId && allowedDeptIds && !allowedDeptIds.includes(departmentId)) {
      throw new ForbiddenException('Department is outside your assigned scope');
    }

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

    if (departmentId && allowedDeptIds && !allowedDeptIds.includes(departmentId)) {
      throw new ForbiddenException('Department is outside your assigned scope');
    }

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

  // ==================== V3: MULTI-DEPARTMENT ONBOARDING, METRICS & ESCALATIONS ====================

  async getAllDepartmentsForStaff(actor: RequestActor) {
    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const allowedDeptIds = actor.memberships.map((m) => m.departmentId);

    return this.prisma.department.findMany({
      where: isPlatformAdmin ? {} : { id: { in: allowedDeptIds } },
      orderBy: { createdAt: 'asc' },
      include: {
        tracks: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            title: true,
            slug: true,
            isPublished: true,
            publishedRevisionId: true,
          },
        },
      },
    });
  }

  async createTrack(actor: RequestActor, dto: CreateTrackDto) {
    const dept = await this.prisma.department.findUnique({
      where: { id: dto.departmentId },
    });

    if (!dept) {
      throw new NotFoundException('Department not found');
    }

    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const isDeptAdmin = actor.memberships.some(
      (m) =>
        m.departmentId === dto.departmentId &&
        m.role === DepartmentRole.DEPARTMENT_ADMIN,
    );

    if (!isPlatformAdmin && !isDeptAdmin) {
      throw new ForbiddenException('Department Admin or Platform Admin permission required');
    }

    const existingSlug = await this.prisma.track.findUnique({
      where: { slug: dto.slug.trim().toLowerCase() },
    });

    if (existingSlug) {
      throw new ConflictException(`Track with slug '${dto.slug}' already exists`);
    }

    return this.prisma.track.create({
      data: {
        departmentId: dto.departmentId,
        title: dto.title.trim(),
        slug: dto.slug.trim().toLowerCase(),
        summary: dto.summary.trim(),
        dailyWork: dto.dailyWork.trim(),
        entryRole: dto.entryRole.trim(),
        requiredTools: dto.requiredTools.trim(),
        salaryRange: dto.salaryRange?.trim() || null,
        isPublished: dept.isPublished,
      },
    });
  }

  async launchDepartment(actor: RequestActor, departmentId: string) {
    const dept = await this.prisma.department.findUnique({
      where: { id: departmentId },
      include: {
        tracks: {
          include: {
            revisions: {
              where: { status: RevisionStatus.PUBLISHED },
              take: 1,
            },
          },
        },
      },
    });

    if (!dept) {
      throw new NotFoundException('Department not found');
    }

    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const isDeptAdmin = actor.memberships.some(
      (m) =>
        m.departmentId === departmentId &&
        m.role === DepartmentRole.DEPARTMENT_ADMIN,
    );

    if (!isPlatformAdmin && !isDeptAdmin) {
      throw new ForbiddenException('Department Admin or Platform Admin permission required');
    }

    if (dept.tracks.length === 0) {
      throw new ConflictException(
        'Cannot launch department without at least one track and reviewed published guide',
      );
    }

    const unreviewedTracks = dept.tracks.filter((t) => t.revisions.length === 0);
    if (unreviewedTracks.length > 0) {
      throw new ConflictException(
        `Launch blocked: all tracks must have a reviewed & published guide (${unreviewedTracks.map((t) => t.title).join(', ')})`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.track.updateMany({
        where: { departmentId },
        data: { isPublished: true },
      });

      return tx.department.update({
        where: { id: departmentId },
        data: {
          isPublished: true,
          launchedAt: new Date(),
        },
      });
    });
  }

  async getDepartmentMetrics(
    actor: RequestActor,
    departmentId: string,
    windowDays = 30,
  ) {
    if (!departmentId) {
      throw new ConflictException('departmentId query parameter is required');
    }

    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const hasDeptAccess = actor.memberships.some(
      (m) => m.departmentId === departmentId,
    );

    if (!isPlatformAdmin && !hasDeptAccess) {
      throw new ForbiddenException(
        'Metrics are strictly scoped to your assigned departments',
      );
    }

    const windowStart = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000);
    const nowMs = Date.now();

    // 1. Unanswered Question Age (current OPEN or ASSIGNED questions with 0 answers)
    const unansweredQuestions = await this.prisma.question.findMany({
      where: {
        departmentId,
        status: { in: [QuestionStatus.OPEN, QuestionStatus.ASSIGNED] },
        answers: { none: {} },
      },
      select: { id: true, title: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });

    const unansweredAgesHours = unansweredQuestions.map(
      (q) => (nowMs - new Date(q.createdAt).getTime()) / (1000 * 60 * 60),
    );
    const oldestUnansweredHours =
      unansweredAgesHours.length > 0
        ? Math.round(Math.max(...unansweredAgesHours) * 10) / 10
        : null;
    const avgUnansweredHours =
      unansweredAgesHours.length > 0
        ? Math.round(
            (unansweredAgesHours.reduce((a, b) => a + b, 0) /
              unansweredAgesHours.length) *
              10,
          ) / 10
        : null;

    // 2. Median Time to First Mentor Answer (within windowDays)
    const questionsInWindow = await this.prisma.question.findMany({
      where: {
        departmentId,
        status: { not: QuestionStatus.SPAM },
        createdAt: { gte: windowStart },
        answers: { some: {} },
      },
      select: {
        id: true,
        createdAt: true,
        answers: {
          orderBy: { createdAt: 'asc' },
          take: 1,
          select: { createdAt: true },
        },
      },
    });

    const responseHoursList = questionsInWindow
      .filter((q) => q.answers.length > 0)
      .map(
        (q) =>
          (new Date(q.answers[0].createdAt).getTime() -
            new Date(q.createdAt).getTime()) /
          (1000 * 60 * 60),
      )
      .sort((a, b) => a - b);

    let medianFirstAnswerHours: number | null = null;
    if (responseHoursList.length > 0) {
      const mid = Math.floor(responseHoursList.length / 2);
      const rawMedian =
        responseHoursList.length % 2 !== 0
          ? responseHoursList[mid]
          : (responseHoursList[mid - 1] + responseHoursList[mid]) / 2;
      medianFirstAnswerHours = Math.round(rawMedian * 10) / 10;
    }

    // 3. Share of Reviewed Submissions That Get Revised (within windowDays)
    const reviewedSubmissions = await this.prisma.projectSubmission.findMany({
      where: {
        departmentId,
        createdAt: { gte: windowStart },
        feedbacks: { some: {} },
      },
      select: { id: true, currentVersion: true },
    });

    const reviewedDenominator = reviewedSubmissions.length;
    const revisedNumerator = reviewedSubmissions.filter(
      (s) => s.currentVersion > 1,
    ).length;
    const revisedSharePercent =
      reviewedDenominator > 0
        ? Math.round((revisedNumerator / reviewedDenominator) * 100)
        : null;

    return {
      departmentId,
      windowDays,
      unansweredQueue: {
        count: unansweredQuestions.length,
        oldestAgeHours: oldestUnansweredHours,
        averageAgeHours: avgUnansweredHours,
        denominatorDescription: 'বর্তমানে উত্তরবিহীন খোলা প্রশ্নসংখ্যা',
        emptyDataBehavior:
          unansweredQuestions.length === 0
            ? 'এই মুহূর্তে কোনো উত্তরবিহীন প্রশ্ন অপেক্ষমাণ নেই।'
            : null,
      },
      firstAnswerMedian: {
        medianHours: medianFirstAnswerHours,
        answeredDenominator: responseHoursList.length,
        windowDays,
        denominatorDescription: `গত ${windowDays} দিনে প্রথম উত্তর পাওয়া প্রশ্নসংখ্যা`,
        emptyDataBehavior:
          responseHoursList.length === 0
            ? `গত ${windowDays} দিনে উত্তর দেওয়া কোনো প্রশ্ন পাওয়া যায়নি।`
            : null,
      },
      submissionRevisionRate: {
        revisedNumerator,
        reviewedDenominator,
        percentage: revisedSharePercent,
        windowDays,
        denominatorDescription: `গত ${windowDays} দিনে মেন্টর রিভিউ পাওয়া মোট সাবমিশন`,
        emptyDataBehavior:
          reviewedDenominator === 0
            ? `গত ${windowDays} দিনে কোনো রিভিউকৃত সাবমিশন পাওয়া যায়নি।`
            : null,
      },
    };
  }

  async createEscalation(actor: RequestActor, dto: CreateEscalationDto) {
    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const hasDeptAccess = actor.memberships.some(
      (m) => m.departmentId === dto.departmentId,
    );

    if (!isPlatformAdmin && !hasDeptAccess) {
      throw new ForbiddenException('Staff membership required for this department');
    }

    return this.prisma.$transaction(async (tx) => {
      const escalation = await tx.escalation.create({
        data: {
          departmentId: dto.departmentId,
          createdById: actor.userId,
          targetType: dto.targetType,
          targetId: dto.targetId,
          title: dto.title.trim(),
          reason: dto.reason.trim(),
        },
      });

      await tx.escalationAuditLog.create({
        data: {
          escalationId: escalation.id,
          actorId: actor.userId,
          action: 'CREATED',
          notes: dto.reason.trim(),
        },
      });

      return escalation;
    });
  }

  async getEscalations(actor: RequestActor, departmentId?: string) {
    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const allowedDeptIds = actor.memberships.map((m) => m.departmentId);

    if (departmentId && !isPlatformAdmin && !allowedDeptIds.includes(departmentId)) {
      throw new ForbiddenException('Department is outside your assigned scope');
    }

    const whereClause = departmentId
      ? { departmentId }
      : isPlatformAdmin
        ? {}
        : { departmentId: { in: allowedDeptIds } };

    return this.prisma.escalation.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      include: {
        department: { select: { id: true, name: true, slug: true } },
        createdBy: { select: { id: true, name: true } },
        handledBy: { select: { id: true, name: true } },
        auditLogs: {
          orderBy: { createdAt: 'asc' },
          include: { actor: { select: { id: true, name: true } } },
        },
      },
    });
  }

  async handleEscalation(
    actor: RequestActor,
    escalationId: string,
    dto: HandleEscalationDto,
  ) {
    const escalation = await this.prisma.escalation.findUnique({
      where: { id: escalationId },
    });

    if (!escalation) {
      throw new NotFoundException('Escalation not found');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.escalation.update({
        where: { id: escalationId },
        data: {
          status: dto.status,
          handledById: actor.userId,
          resolutionNotes: dto.resolutionNotes?.trim() || null,
          resolvedAt:
            dto.status === 'RESOLVED' || dto.status === 'DISMISSED'
              ? new Date()
              : null,
        },
      });

      await tx.escalationAuditLog.create({
        data: {
          escalationId,
          actorId: actor.userId,
          action: `STATUS_${dto.status}`,
          notes: dto.resolutionNotes?.trim() || null,
        },
      });

      return updated;
    });
  }
}
