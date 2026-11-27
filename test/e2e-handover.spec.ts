import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createConfiguredApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('DCG V1 Handover Acceptance E2E Tests', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let studentToken: string;
  let mentorToken: string;
  let deptAdminToken: string;
  let studentId: string;
  let mentorId: string;
  let webTrackId: string;
  let createdQuestionId: string;

  beforeAll(async () => {
    app = await createConfiguredApp();
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('1. Browse: GET /api/v1/departments returns Computer Technology and 3 tracks', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/departments')
      .expect(200);

    expect(Array.isArray(res.body)).toBe(true);
    const computer = res.body.find((d: any) => d.slug === 'computer');
    expect(computer).toBeDefined();
    expect(computer.code).toBe('CSE');
    expect(computer.tracks.length).toBeGreaterThanOrEqual(3);

    const trackSlugs = computer.tracks.map((t: any) => t.slug);
    expect(trackSlugs).toContain('web-development');
    expect(trackSlugs).toContain('app-development');
    expect(trackSlugs).toContain('networking');

    const webTrack = computer.tracks.find((t: any) => t.slug === 'web-development');
    expect(webTrack.dailyWork).toBeDefined();
    expect(webTrack.entryRole).toBeDefined();
    expect(webTrack.requiredTools).toBeDefined();
    webTrackId = webTrack.id;
  });

  it('2. Open track: GET /api/v1/departments/:slug/tracks/:trackSlug returns published guide and stable steps', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/departments/computer/tracks/web-development')
      .expect(200);

    expect(res.body.slug).toBe('web-development');
    expect(res.body.steps.length).toBeGreaterThan(0);
    expect(res.body.guide).toBeDefined();
    expect(res.body.guide.taskTitle).toBeDefined();
    expect(res.body.guide.taskVerificationCriteria).toBeDefined();
    expect(res.body.guide.portfolioOutcome).toBeDefined();
    expect(res.body.guide.author).toBeDefined();
    expect(res.body.guide.reviewer).toBeDefined();
    expect(res.body.guide.publishedAt).toBeDefined();
  });

  it('3. Auth: Login as Student, Mentor, and Dept Admin', async () => {
    // Student login
    const sRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'student@dcg.local', password: 'Student@123456' })
      .expect(200);
    expect(sRes.body.token).toBeDefined();
    studentToken = sRes.body.token;
    studentId = sRes.body.user.id;

    // Mentor login
    const mRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'mentor.cse@dcg.local', password: 'Mentor@123456' })
      .expect(200);
    expect(mRes.body.token).toBeDefined();
    mentorToken = mRes.body.token;
    mentorId = mRes.body.user.id;

    // Dept Admin login
    const dRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'deptadmin.cse@dcg.local', password: 'DeptAdmin@123456' })
      .expect(200);
    expect(dRes.body.token).toBeDefined();
    deptAdminToken = dRes.body.token;
  });

  it('4. Plan: Student saves a step, resumes plan, and performs consent merge', async () => {
    // Update plan with a completed step
    const putRes = await request(app.getHttpServer())
      .put('/api/v1/me/plan')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        trackId: webTrackId,
        completedStepIds: ['html-semantics'],
      })
      .expect(200);
    expect(putRes.body.success).toBe(true);
    expect(putRes.body.completedStepIds).toContain('html-semantics');

    // Resume: GET /api/v1/me/plan
    const getRes = await request(app.getHttpServer())
      .get('/api/v1/me/plan')
      .set('Authorization', `Bearer ${studentToken}`)
      .expect(200);
    expect(Array.isArray(getRes.body)).toBe(true);
    const webPlan = getRes.body.find((p: any) => p.trackId === webTrackId);
    expect(webPlan).toBeDefined();
    expect(webPlan.completedStepIds).toContain('html-semantics');

    // Consent merge with additional guest steps
    const mergeRes = await request(app.getHttpServer())
      .post('/api/v1/me/plan/merge')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        items: [
          {
            trackId: webTrackId,
            completedStepIds: ['css-responsive'],
          },
        ],
      })
      .expect(201);
    expect(mergeRes.body.success).toBe(true);
    const updatedWebPlan = mergeRes.body.plans.find((p: any) => p.trackId === webTrackId);
    expect(updatedWebPlan.completedStepIds).toContain('html-semantics');
    expect(updatedWebPlan.completedStepIds).toContain('css-responsive');
  });

  it('5. Question: Student starts thread POST /api/v1/questions', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/questions')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        trackId: webTrackId,
        title: 'ফ্লেক্সবক্স ও গ্রিডের মধ্যে পার্থক্য কী?',
        body: 'আমি ডিপ্লোমা ছাত্র। কোন ধরনের লেআউটে ফ্লেক্সবক্স ব্যবহার করব আর কোন ক্ষেত্রে গ্রিড উপযুক্ত?',
        projectUrl: 'https://github.com/student/layout-demo',
      })
      .expect(201);

    expect(res.body.id).toBeDefined();
    createdQuestionId = res.body.id;
  });

  it('6. Moderation: Moderator assigns question to mentor', async () => {
    const res = await request(app.getHttpServer())
      .patch(`/api/v1/staff/questions/${createdQuestionId}/assign`)
      .set('Authorization', `Bearer ${deptAdminToken}`)
      .send({ mentorId })
      .expect(200);

    expect(res.body.assignedMentorId).toBe(mentorId);
    expect(res.body.status).toBe('ASSIGNED');
  });

  it('7. Answer: Assigned mentor answers question POST /api/v1/questions/:id/answers', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/questions/${createdQuestionId}/answers`)
      .set('Authorization', `Bearer ${mentorToken}`)
      .send({
        body: 'ফ্লেক্সবক্স হলো ওয়ান-ডাইমেনশনাল (সারি বা কলামের জন্য), আর গ্রিড হলো টু-ডাইমেনশনাল (সারি এবং কলাম একসাথে)।',
      })
      .expect(201);

    expect(res.body.id).toBeDefined();
    expect(res.body.author.id).toBe(mentorId);
    expect(res.body.createdAt).toBeDefined();
  });

  it('8. Security check: Unrelated / unsigned user cannot answer thread without permission', async () => {
    // Unsigned request -> 401
    await request(app.getHttpServer())
      .post(`/api/v1/questions/${createdQuestionId}/answers`)
      .send({ body: 'Unauthenticated attempt' })
      .expect(401);
  });

  it('9. Publishing queue: Draft revision stays private until published transactionally', async () => {
    const draftTitle = `ওয়েব ডেভেলপমেন্ট v2 (ড্রাফট ${Date.now()})`;

    // Create new draft revision
    const draftRes = await request(app.getHttpServer())
      .post('/api/v1/staff/revisions')
      .set('Authorization', `Bearer ${mentorToken}`)
      .send({
        trackId: webTrackId,
        title: draftTitle,
        summary: 'নতুন ড্রাফট সারাংশ',
        taskTitle: 'নতুন অ্যাডভান্সড টাস্ক',
        taskDescription: 'ড্রাফট টাস্ক বিবরণ',
        taskVerificationCriteria: 'ড্রাফট মানদণ্ড',
        portfolioOutcome: 'ড্রাফট ফলাফল',
        steps: [
          {
            stepKey: 'step-new-1',
            orderIndex: 1,
            title: 'নতুন বিষয়',
            description: 'বর্ণনা',
            resourceTitle: 'রিসোর্স',
            resourceUrl: 'https://example.com',
          },
        ],
      })
      .expect(201);

    const draftId = draftRes.body.id;
    const draftVersion = draftRes.body.version;

    // Verify public track guide still serves the OLD published guide!
    const publicResBefore = await request(app.getHttpServer())
      .get('/api/v1/departments/computer/tracks/web-development')
      .expect(200);
    expect(publicResBefore.body.guide.title).not.toBe(draftTitle);

    // Optimistic concurrency conflict test (wrong expectedVersion) -> 409
    await request(app.getHttpServer())
      .post(`/api/v1/staff/revisions/${draftId}/publish`)
      .set('Authorization', `Bearer ${deptAdminToken}`)
      .send({ expectedVersion: 999 })
      .expect(409);

    // Publish with correct expectedVersion -> 201
    const publishRes = await request(app.getHttpServer())
      .post(`/api/v1/staff/revisions/${draftId}/publish`)
      .set('Authorization', `Bearer ${deptAdminToken}`)
      .send({ expectedVersion: draftVersion })
      .expect(201);

    expect(publishRes.body.status).toBe('PUBLISHED');

    // Verify public read model is updated transactionally
    const publicResAfter = await request(app.getHttpServer())
      .get('/api/v1/departments/computer/tracks/web-development')
      .expect(200);
    expect(publicResAfter.body.guide.title).toBe(draftTitle);

    // Restore original v1 published revision so development database stays pristine
    const v1Rev = await prisma.guideRevision.findFirst({
      where: { trackId: webTrackId, version: 1 },
    });
    if (v1Rev) {
      await prisma.guideRevision.update({
        where: { id: v1Rev.id },
        data: { status: 'PUBLISHED' },
      });
      await prisma.track.update({
        where: { id: webTrackId },
        data: {
          publishedRevisionId: v1Rev.id,
          title: v1Rev.title,
          summary: v1Rev.summary,
        },
      });
    }
    await prisma.guideRevision.deleteMany({
      where: { id: draftId },
    });
    await prisma.trackStep.deleteMany({
      where: { trackId: webTrackId, stepKey: 'step-new-1' },
    });
    if (createdQuestionId) {
      await prisma.question.deleteMany({
        where: { id: createdQuestionId },
      });
    }

    // Verify public mentor profile endpoint works
    const mentorProfileRes = await request(app.getHttpServer())
      .get(`/api/v1/departments/mentors/${mentorId}`)
      .expect(200);
    expect(mentorProfileRes.body.id).toBe(mentorId);
    expect(Array.isArray(mentorProfileRes.body.memberships)).toBe(true);
  });
});
