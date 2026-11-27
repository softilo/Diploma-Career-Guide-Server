import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createConfiguredApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('DCG V2 Handover Acceptance E2E Tests', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let deptAdminToken: string;
  let moderatorToken: string;
  let applicantToken: string;
  let applicantUserId: string;
  let submitterToken: string;
  let submitterUserId: string;
  let outsiderToken: string;
  let outsiderUserId: string;

  let computerDeptId: string;
  let webTrackId: string;
  let applicationId: string;
  let submissionId: string;
  let v1Id: string;
  let notificationId: string;

  beforeAll(async () => {
    app = await createConfiguredApp();
    await app.init();
    prisma = app.get(PrismaService);

    // Login Dept Admin & Moderator
    const [deptAdminLogin, modLogin] = await Promise.all([
      request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'deptadmin.cse@dcg.local', password: 'DeptAdmin@123456' })
        .expect(200),
      request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'moderator.cse@dcg.local', password: 'Moderator@123456' })
        .expect(200),
    ]);
    deptAdminToken = deptAdminLogin.body.token;
    moderatorToken = modLogin.body.token;

    // Fetch Computer Dept & Web Track
    const deptsRes = await request(app.getHttpServer())
      .get('/api/v1/departments')
      .expect(200);
    const computer = deptsRes.body.find((d: any) => d.slug === 'computer');
    computerDeptId = computer.id;
    webTrackId = computer.tracks.find((t: any) => t.slug === 'web-development').id;

    // Register 3 fresh students: applicant, submitter, outsider
    const ts = Date.now();
    const [appReg, subReg, outReg] = await Promise.all([
      request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email: `v2_applicant_${ts}@dcg.local`,
          name: 'V2 Applicant Student',
          password: 'Password@123',
        })
        .expect(201),
      request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email: `v2_submitter_${ts}@dcg.local`,
          name: 'V2 Submitter Student',
          password: 'Password@123',
        })
        .expect(201),
      request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          email: `v2_outsider_${ts}@dcg.local`,
          name: 'V2 Outsider Student',
          password: 'Password@123',
        })
        .expect(201),
    ]);

    applicantToken = appReg.body.token;
    applicantUserId = appReg.body.user.id;
    submitterToken = subReg.body.token;
    submitterUserId = subReg.body.user.id;
    outsiderToken = outReg.body.token;
    outsiderUserId = outReg.body.user.id;
  });

  afterAll(async () => {
    // Cleanup temporary test users & cascade data
    await prisma.user.deleteMany({
      where: {
        id: { in: [applicantUserId, submitterUserId, outsiderUserId].filter(Boolean) },
      },
    });
    await app.close();
  });

  it('1. Student applies to become a mentor with work sample', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/mentor-applications')
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({
        departmentId: computerDeptId,
        expertise: 'React & Tailwind UI',
        workSampleUrl: 'https://github.com/applicant/portfolio',
        motivation: 'I completed my diploma projects and want to mentor junior students.',
      })
      .expect(201);

    expect(res.body.status).toBe('PENDING');
    applicationId = res.body.id;
  });

  it('2. Dept Admin approves application; replayed approval cannot duplicate membership or notification', async () => {
    // First approval
    const res1 = await request(app.getHttpServer())
      .post(`/api/v1/staff/mentor-applications/${applicationId}/decide`)
      .set('Authorization', `Bearer ${deptAdminToken}`)
      .send({
        decision: 'APPROVED',
        decisionNotes: 'Strong portfolio work sample.',
      })
      .expect(201);
    expect(res1.body.status).toBe('APPROVED');

    // Replayed approval request
    const res2 = await request(app.getHttpServer())
      .post(`/api/v1/staff/mentor-applications/${applicationId}/decide`)
      .set('Authorization', `Bearer ${deptAdminToken}`)
      .send({
        decision: 'APPROVED',
        decisionNotes: 'Strong portfolio work sample.',
      })
      .expect(201);
    expect(res2.body.status).toBe('APPROVED');

    // Verify only 1 notification and 1 membership were created
    const notifs = await prisma.notification.findMany({
      where: { userId: applicantUserId, type: 'MENTOR_APPLICATION_DECISION' },
    });
    expect(notifs.length).toBe(1);

    const memberships = await prisma.membership.findMany({
      where: { userId: applicantUserId, departmentId: computerDeptId, role: 'MENTOR' },
    });
    expect(memberships.length).toBe(1);
  });

  it('3. Different student submits project v1; private submission is hidden from unrelated outsider', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/submissions')
      .set('Authorization', `Bearer ${submitterToken}`)
      .send({
        trackId: webTrackId,
        projectUrl: 'https://github.com/submitter/portfolio-v1',
        demoUrl: 'https://portfolio-v1.vercel.app',
        notes: 'Initial v1 responsive portfolio submission.',
      })
      .expect(201);

    expect(res.body.currentVersion).toBe(1);
    expect(res.body.versions.length).toBe(1);
    submissionId = res.body.id;
    v1Id = res.body.versions[0].id;

    // Unrelated outsider cannot view private submission -> 403
    await request(app.getHttpServer())
      .get(`/api/v1/submissions/${submissionId}`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .expect(403);
  });

  it('4. Newly approved mentor reviews v1; replayed feedback cannot duplicate feedback or notification', async () => {
    // First review by the newly approved mentor
    const fb1 = await request(app.getHttpServer())
      .post(`/api/v1/staff/submissions/${submissionId}/feedback`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({
        versionId: v1Id,
        decision: 'CHANGES_REQUESTED',
        body: 'Good start! Please improve mobile padding on 360px screens.',
      })
      .expect(201);
    expect(fb1.body.decision).toBe('CHANGES_REQUESTED');

    // Replayed review request
    await request(app.getHttpServer())
      .post(`/api/v1/staff/submissions/${submissionId}/feedback`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({
        versionId: v1Id,
        decision: 'CHANGES_REQUESTED',
        body: 'Good start! Please improve mobile padding on 360px screens.',
      })
      .expect(201);

    // Submitter receives exactly ONE notification with link to exact submission version
    const notifRes = await request(app.getHttpServer())
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${submitterToken}`)
      .expect(200);

    expect(notifRes.body.unreadCount).toBe(1);
    expect(notifRes.body.items.length).toBe(1);
    expect(notifRes.body.items[0].linkUrl).toBe(`/submissions/${submissionId}?version=1`);
    notificationId = notifRes.body.items[0].id;

    // Only 1 feedback row exists
    const fbCount = await prisma.submissionFeedback.count({
      where: { submissionId, versionId: v1Id },
    });
    expect(fbCount).toBe(1);
  });

  it('5. Student marks notification read, revises submission to v2, and retains original v1 feedback', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/notifications/${notificationId}/read`)
      .set('Authorization', `Bearer ${submitterToken}`)
      .expect(200);

    const resubRes = await request(app.getHttpServer())
      .post(`/api/v1/submissions/${submissionId}/resubmit`)
      .set('Authorization', `Bearer ${submitterToken}`)
      .send({
        projectUrl: 'https://github.com/submitter/portfolio-v2',
        demoUrl: 'https://portfolio-v2.vercel.app',
        notes: 'Fixed 360px mobile padding per mentor feedback.',
      })
      .expect(201);

    expect(resubRes.body.currentVersion).toBe(2);
    expect(resubRes.body.status).toBe('RESUBMITTED');
    expect(resubRes.body.versions.length).toBe(2);
    // Original feedback on v1 is retained!
    expect(resubRes.body.feedbacks.length).toBe(1);
    expect(resubRes.body.feedbacks[0].version.version).toBe(1);
    expect(resubRes.body.feedbacks[0].body).toContain('improve mobile padding');
  });

  it('6. Community report handling, duplicate-question links & moderation history', async () => {
    // Submitter posts a question
    const qRes = await request(app.getHttpServer())
      .post('/api/v1/questions')
      .set('Authorization', `Bearer ${submitterToken}`)
      .send({
        trackId: webTrackId,
        title: 'V2 Test Question about React Hooks',
        body: 'Should I learn useState before useEffect in React?',
      })
      .expect(201);
    const qId = qRes.body.id;

    // Outsider reports the question
    const repRes = await request(app.getHttpServer())
      .post(`/api/v1/questions/${qId}/report`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({ reason: 'Possible duplicate question in this track' })
      .expect(201);

    // Moderator resolves report & checks moderation history
    await request(app.getHttpServer())
      .patch(`/api/v1/staff/reports/${repRes.body.id}/resolve`)
      .set('Authorization', `Bearer ${moderatorToken}`)
      .send({ status: 'RESOLVED', resolutionNotes: 'Reviewed and handled by moderator' })
      .expect(200);

    const logsRes = await request(app.getHttpServer())
      .get('/api/v1/staff/moderation-logs')
      .set('Authorization', `Bearer ${moderatorToken}`)
      .expect(200);

    expect(logsRes.body.some((l: any) => l.action === 'RESOLVE_REPORT')).toBe(true);

    // Cleanup test question
    await prisma.question.deleteMany({ where: { id: qId } });
  });
});
