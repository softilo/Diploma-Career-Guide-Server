import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  DepartmentRole,
  FeedbackDecision,
  GlobalRole,
  MentorApplicationStatus,
  SubmissionStatus,
} from '../../generated/prisma/client.js';
import { RequestActor } from '../../common/guards/auth.guard.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import {
  CreateMentorApplicationDto,
  CreateSubmissionDto,
  CreateSubmissionFeedbackDto,
  DecideMentorApplicationDto,
  ResubmitProjectDto,
} from './dto/mentorship.dto.js';

@Injectable()
export class MentorshipService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  // ==================== 1. MENTOR APPLICATIONS ====================

  async applyForMentor(actor: RequestActor, dto: CreateMentorApplicationDto) {
    const department = await this.prisma.department.findUnique({
      where: { id: dto.departmentId },
      select: { id: true, name: true, isPublished: true },
    });

    if (!department || !department.isPublished) {
      throw new NotFoundException('Department not found');
    }

    const existingMembership = await this.prisma.membership.findFirst({
      where: {
        userId: actor.userId,
        departmentId: dto.departmentId,
        role: DepartmentRole.MENTOR,
      },
    });

    if (existingMembership) {
      throw new ConflictException('You are already an active mentor in this department');
    }

    const existingPending = await this.prisma.mentorApplication.findFirst({
      where: {
        userId: actor.userId,
        departmentId: dto.departmentId,
        status: MentorApplicationStatus.PENDING,
      },
    });

    if (existingPending) {
      return existingPending;
    }

    return this.prisma.mentorApplication.create({
      data: {
        userId: actor.userId,
        departmentId: dto.departmentId,
        expertise: dto.expertise.trim(),
        workSampleUrl: dto.workSampleUrl.trim(),
        motivation: dto.motivation.trim(),
        status: MentorApplicationStatus.PENDING,
      },
      include: {
        department: { select: { id: true, name: true, slug: true, code: true } },
      },
    });
  }

  async getMyApplications(userId: string) {
    return this.prisma.mentorApplication.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        department: { select: { id: true, name: true, slug: true, code: true } },
        reviewer: { select: { id: true, name: true } },
      },
    });
  }

  async getApplicationsQueue(actor: RequestActor, departmentId?: string) {
    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const adminDeptIds = actor.memberships
      .filter((m) => m.role === DepartmentRole.DEPARTMENT_ADMIN)
      .map((m) => m.departmentId);

    if (!isPlatformAdmin && adminDeptIds.length === 0) {
      throw new ForbiddenException('Department Admin permission required to review applications');
    }

    if (departmentId && !isPlatformAdmin && !adminDeptIds.includes(departmentId)) {
      throw new ForbiddenException('Department is outside your assigned scope');
    }

    const whereDept = departmentId
      ? { id: departmentId }
      : isPlatformAdmin
        ? {}
        : { id: { in: adminDeptIds } };

    return this.prisma.mentorApplication.findMany({
      where: { department: whereDept },
      orderBy: { createdAt: 'desc' },
      include: {
        applicant: { select: { id: true, name: true, email: true, bio: true } },
        department: { select: { id: true, name: true, slug: true, code: true } },
        reviewer: { select: { id: true, name: true } },
      },
    });
  }

  async decideApplication(
    actor: RequestActor,
    applicationId: string,
    dto: DecideMentorApplicationDto,
  ) {
    if (dto.decision === MentorApplicationStatus.PENDING) {
      throw new BadRequestException('Decision must be APPROVED or REJECTED');
    }

    const existing = await this.prisma.mentorApplication.findUnique({
      where: { id: applicationId },
      include: { department: true },
    });

    if (!existing) {
      throw new NotFoundException('Mentor application not found');
    }

    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const isDeptAdmin = actor.memberships.some(
      (m) =>
        m.departmentId === existing.departmentId &&
        m.role === DepartmentRole.DEPARTMENT_ADMIN,
    );

    if (!isPlatformAdmin && !isDeptAdmin) {
      throw new ForbiddenException('Department Admin permission required for this department');
    }

    const decided = await this.prisma.$transaction(async (tx) => {
      // Atomic conditional transition prevents duplicate approvals on concurrent/replayed requests
      const updated = await tx.mentorApplication.updateMany({
        where: {
          id: applicationId,
          status: MentorApplicationStatus.PENDING,
        },
        data: {
          status: dto.decision,
          reviewerId: actor.userId,
          decisionNotes: dto.decisionNotes?.trim() || null,
          decidedAt: new Date(),
        },
      });

      if (updated.count === 0) {
        const current = await tx.mentorApplication.findUnique({
          where: { id: applicationId },
          include: {
            applicant: { select: { id: true, name: true, email: true } },
            department: { select: { id: true, name: true, slug: true } },
            reviewer: { select: { id: true, name: true } },
          },
        });
        // Idempotent replay with the same decision returns existing without duplicating membership/notification
        if (current && current.status === dto.decision) {
          return { application: current, alreadyDecided: true };
        }
        throw new ConflictException(
          `Application already decided with status '${current?.status}'`,
        );
      }

      if (dto.decision === MentorApplicationStatus.APPROVED) {
        await tx.membership.upsert({
          where: {
            userId_departmentId_role: {
              userId: existing.userId,
              departmentId: existing.departmentId,
              role: DepartmentRole.MENTOR,
            },
          },
          create: {
            userId: existing.userId,
            departmentId: existing.departmentId,
            role: DepartmentRole.MENTOR,
            expertise: existing.expertise,
          },
          update: {
            expertise: existing.expertise,
          },
        });
      }

      const fresh = await tx.mentorApplication.findUnique({
        where: { id: applicationId },
        include: {
          applicant: { select: { id: true, name: true, email: true } },
          department: { select: { id: true, name: true, slug: true } },
          reviewer: { select: { id: true, name: true } },
        },
      });

      return { application: fresh!, alreadyDecided: false };
    });

    if (!decided.alreadyDecided) {
      const approved = dto.decision === MentorApplicationStatus.APPROVED;
      await this.notifications.createIdempotent({
        userId: existing.userId,
        type: 'MENTOR_APPLICATION_DECISION',
        title: approved
          ? 'মেন্টর আবেদন অনুমোদিত হয়েছে!'
          : 'মেন্টর আবেদন পর্যালোচনা সম্পন্ন',
        body: approved
          ? `${existing.department.name} ডিপার্টমেন্টে আপনাকে মেন্টর হিসেবে অনুমোদন দেওয়া হয়েছে।`
          : `${existing.department.name} ডিপার্টমেন্টের মেন্টর আবেদনটি অনুমোদিত হয়নি।`,
        linkUrl: approved ? '/staff' : '/mentor-apply',
        dedupeKey: `mentor-app-decision:${applicationId}`,
      });
    }

    return decided.application;
  }

  // ==================== 2. PROJECT SUBMISSIONS & FEEDBACK ====================

  async createSubmission(actor: RequestActor, dto: CreateSubmissionDto) {
    const track = await this.prisma.track.findUnique({
      where: { id: dto.trackId },
      select: { id: true, departmentId: true, isPublished: true, title: true },
    });

    if (!track || !track.isPublished) {
      throw new NotFoundException('Track not found or not published');
    }

    return this.prisma.$transaction(async (tx) => {
      const submission = await tx.projectSubmission.create({
        data: {
          studentId: actor.userId,
          departmentId: track.departmentId,
          trackId: track.id,
          status: SubmissionStatus.SUBMITTED,
          currentVersion: 1,
        },
      });

      await tx.submissionVersion.create({
        data: {
          submissionId: submission.id,
          version: 1,
          projectUrl: dto.projectUrl.trim(),
          demoUrl: dto.demoUrl?.trim() || null,
          notes: dto.notes.trim(),
        },
      });

      return tx.projectSubmission.findUnique({
        where: { id: submission.id },
        include: {
          track: { select: { id: true, title: true, slug: true } },
          department: { select: { id: true, name: true, slug: true, code: true } },
          versions: { orderBy: { version: 'desc' } },
          feedbacks: {
            orderBy: { createdAt: 'desc' },
            include: {
              reviewer: { select: { id: true, name: true } },
              version: { select: { id: true, version: true } },
            },
          },
        },
      });
    });
  }

  async getMySubmissions(userId: string) {
    return this.prisma.projectSubmission.findMany({
      where: { studentId: userId },
      orderBy: { updatedAt: 'desc' },
      include: {
        track: { select: { id: true, title: true, slug: true } },
        department: { select: { id: true, name: true, slug: true, code: true } },
        versions: { orderBy: { version: 'desc' } },
        feedbacks: {
          orderBy: { createdAt: 'desc' },
          include: {
            reviewer: { select: { id: true, name: true } },
            version: { select: { id: true, version: true } },
          },
        },
      },
    });
  }

  async getSubmissionById(actor: RequestActor, submissionId: string) {
    const submission = await this.prisma.projectSubmission.findUnique({
      where: { id: submissionId },
      include: {
        student: { select: { id: true, name: true, email: true } },
        track: { select: { id: true, title: true, slug: true } },
        department: { select: { id: true, name: true, slug: true, code: true } },
        versions: { orderBy: { version: 'desc' } },
        feedbacks: {
          orderBy: { createdAt: 'desc' },
          include: {
            reviewer: { select: { id: true, name: true } },
            version: { select: { id: true, version: true } },
          },
        },
      },
    });

    if (!submission) {
      throw new NotFoundException('Project submission not found');
    }

    // Strict privacy: visible ONLY to owner or authorized department reviewers
    const isOwner = submission.studentId === actor.userId;
    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const isAuthorizedReviewer = actor.memberships.some(
      (m) =>
        m.departmentId === submission.departmentId &&
        (m.role === DepartmentRole.MENTOR || m.role === DepartmentRole.DEPARTMENT_ADMIN),
    );

    if (!isOwner && !isPlatformAdmin && !isAuthorizedReviewer) {
      throw new ForbiddenException('You do not have permission to view this private submission');
    }

    return submission;
  }

  async resubmitProject(
    actor: RequestActor,
    submissionId: string,
    dto: ResubmitProjectDto,
  ) {
    const submission = await this.prisma.projectSubmission.findUnique({
      where: { id: submissionId },
    });

    if (!submission) {
      throw new NotFoundException('Project submission not found');
    }

    if (submission.studentId !== actor.userId) {
      throw new ForbiddenException('Only the submission owner can resubmit');
    }

    return this.prisma.$transaction(async (tx) => {
      const nextVersion = submission.currentVersion + 1;

      await tx.submissionVersion.create({
        data: {
          submissionId: submission.id,
          version: nextVersion,
          projectUrl: dto.projectUrl.trim(),
          demoUrl: dto.demoUrl?.trim() || null,
          notes: dto.notes.trim(),
        },
      });

      return tx.projectSubmission.update({
        where: { id: submission.id },
        data: {
          currentVersion: nextVersion,
          status: SubmissionStatus.RESUBMITTED,
        },
        include: {
          track: { select: { id: true, title: true, slug: true } },
          department: { select: { id: true, name: true, slug: true, code: true } },
          versions: { orderBy: { version: 'desc' } },
          feedbacks: {
            orderBy: { createdAt: 'desc' },
            include: {
              reviewer: { select: { id: true, name: true } },
              version: { select: { id: true, version: true } },
            },
          },
        },
      });
    });
  }

  async getSubmissionsReviewQueue(actor: RequestActor, departmentId?: string) {
    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const reviewerDeptIds = actor.memberships
      .filter(
        (m) =>
          m.role === DepartmentRole.MENTOR || m.role === DepartmentRole.DEPARTMENT_ADMIN,
      )
      .map((m) => m.departmentId);

    if (!isPlatformAdmin && reviewerDeptIds.length === 0) {
      throw new ForbiddenException('Mentor or Department Admin permission required');
    }

    if (departmentId && !isPlatformAdmin && !reviewerDeptIds.includes(departmentId)) {
      throw new ForbiddenException('Department is outside your assigned scope');
    }

    const whereDept = departmentId
      ? { id: departmentId }
      : isPlatformAdmin
        ? {}
        : { id: { in: reviewerDeptIds } };

    return this.prisma.projectSubmission.findMany({
      where: { department: whereDept },
      orderBy: { updatedAt: 'desc' },
      include: {
        student: { select: { id: true, name: true, email: true } },
        track: { select: { id: true, title: true, slug: true } },
        department: { select: { id: true, name: true, slug: true, code: true } },
        versions: { orderBy: { version: 'desc' } },
        feedbacks: {
          orderBy: { createdAt: 'desc' },
          include: {
            reviewer: { select: { id: true, name: true } },
            version: { select: { id: true, version: true } },
          },
        },
      },
    });
  }

  async addSubmissionFeedback(
    actor: RequestActor,
    submissionId: string,
    dto: CreateSubmissionFeedbackDto,
  ) {
    const submission = await this.prisma.projectSubmission.findUnique({
      where: { id: submissionId },
      include: {
        track: { select: { id: true, title: true } },
      },
    });

    if (!submission) {
      throw new NotFoundException('Project submission not found');
    }

    const isPlatformAdmin = actor.globalRole === GlobalRole.PLATFORM_ADMIN;
    const isAuthorizedReviewer = actor.memberships.some(
      (m) =>
        m.departmentId === submission.departmentId &&
        (m.role === DepartmentRole.MENTOR || m.role === DepartmentRole.DEPARTMENT_ADMIN),
    );

    if (!isPlatformAdmin && !isAuthorizedReviewer) {
      throw new ForbiddenException(
        'Only mentors or department admins in this department can review submissions',
      );
    }

    if (submission.studentId === actor.userId && !isPlatformAdmin) {
      throw new ForbiddenException('You cannot review your own submission');
    }

    const version = await this.prisma.submissionVersion.findFirst({
      where: {
        id: dto.versionId,
        submissionId: submission.id,
      },
    });

    if (!version) {
      throw new NotFoundException('Submission version not found for this submission');
    }

    // Idempotent check: prevent duplicate feedback/notifications if request is replayed
    const existingFeedback = await this.prisma.submissionFeedback.findFirst({
      where: {
        submissionId: submission.id,
        versionId: version.id,
        reviewerId: actor.userId,
        decision: dto.decision,
      },
      include: {
        reviewer: { select: { id: true, name: true } },
        version: { select: { id: true, version: true } },
      },
    });

    if (existingFeedback) {
      return existingFeedback;
    }

    const feedback = await this.prisma.$transaction(async (tx) => {
      const created = await tx.submissionFeedback.create({
        data: {
          submissionId: submission.id,
          versionId: version.id,
          reviewerId: actor.userId,
          decision: dto.decision,
          body: dto.body.trim(),
        },
        include: {
          reviewer: { select: { id: true, name: true } },
          version: { select: { id: true, version: true } },
        },
      });

      await tx.projectSubmission.update({
        where: { id: submission.id },
        data: {
          status:
            dto.decision === FeedbackDecision.APPROVED
              ? SubmissionStatus.APPROVED
              : SubmissionStatus.FEEDBACK_GIVEN,
        },
      });

      return created;
    });

    const approved = dto.decision === FeedbackDecision.APPROVED;
    await this.notifications.createIdempotent({
      userId: submission.studentId,
      type: 'SUBMISSION_FEEDBACK',
      title: approved
        ? `প্রজেক্ট অনুমোদিত হয়েছে (v${version.version})`
        : `প্রজেক্ট ফিডব্যাক পাওয়া গেছে (v${version.version})`,
      body: `${submission.track.title} ট্র্যাকের আপনার প্রজেক্ট সাবমিশন (ভার্সন v${version.version}) পর্যালোচনা করা হয়েছে।`,
      linkUrl: `/submissions/${submission.id}?version=${version.version}`,
      dedupeKey: `submission-feedback:${version.id}:${actor.userId}`,
    });

    return feedback;
  }
}
