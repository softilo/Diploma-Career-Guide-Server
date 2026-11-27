import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createConfiguredApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('DCG V3 Handover Acceptance E2E Tests', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let adminToken: string;
  let cseMentorToken: string;
  let multiRoleToken: string;
  let multiRoleUserId: string;
  let studentToken: string;
  let studentUserId: string;

  let computerDeptId: string;
  let newDeptId: string;
  let newDeptSlug: string;
  let newTrackId: string;
  let questionId: string;
  let escalationId: string;

  const http = () => request(app.getHttpServer());
  const login = async (email: string, password: string) =>
    (await http().post('/api/v1/auth/login').send({ email, password }).expect(200)).body
      .token as string;

  beforeAll(async () => {
    app = await createConfiguredApp();
    await app.init();
    prisma = app.get(PrismaService);

    adminToken = await login('admin@dcg.local', 'Admin@123456');
    cseMentorToken = await login('mentor.cse@dcg.local', 'Mentor@123456');

    const depts = await http().get('/api/v1/departments').expect(200);
    computerDeptId = depts.body.find((d: any) => d.slug === 'computer').id;

    const ts = Date.now();
    newDeptSlug = `electrical-${ts}`;

    const [multi, student] = await Promise.all([
      http()
        .post('/api/v1/auth/register')
        .send({ email: `v3_multi_${ts}@dcg.local`, name: 'V3 Multi Role', password: 'Password@123' })
        .expect(201),
      http()
        .post('/api/v1/auth/register')
        .send({ email: `v3_student_${ts}@dcg.local`, name: 'V3 Student', password: 'Password@123' })
        .expect(201),
    ]);
    multiRoleUserId = multi.body.user.id;
    studentToken = student.body.token;
    studentUserId = student.body.user.id;
  });

  afterAll(async () => {
    if (newDeptId) {
      await prisma.department.deleteMany({ where: { id: newDeptId } });
    }
    await prisma.user.deleteMany({
      where: { id: { in: [multiRoleUserId, studentUserId].filter(Boolean) } },
    });
    await app.close();
  });

  it('1. Platform admin onboards a second department that stays hidden until launch', async () => {
    const res = await http()
      .post('/api/v1/departments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'ইলেকট্রিক্যাল টেকনোলজি (V3 Test)',
        code: `EEE${Date.now().toString().slice(-5)}`,
        slug: newDeptSlug,
        description: 'V3 onboarding test department',
      })
      .expect(201);
    newDeptId = res.body.id;
    expect(res.body.isPublished).toBe(false);

    await http().get(`/api/v1/departments/${newDeptSlug}`).expect(404);
  });

  it('2. Launch is blocked until every track has a reviewed published guide', async () => {
    const track = await http()
      .post('/api/v1/staff/tracks')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        departmentId: newDeptId,
        title: 'ইলেকট্রিক্যাল ওয়্যারিং (V3 Test)',
        slug: `house-wiring-${Date.now()}`,
        summary: 'ঘর ও অফিসের নিরাপদ বৈদ্যুতিক ওয়্যারিং।',
        dailyWork: 'সার্কিট ডিজাইন, লোড হিসাব ও ওয়্যারিং ইনস্টলেশন।',
        entryRole: 'জুনিয়র ইলেকট্রিক্যাল টেকনিশিয়ান',
        requiredTools: 'Multimeter, Clamp Meter, AutoCAD Electrical',
      })
      .expect(201);
    newTrackId = track.body.id;

    await http()
      .post(`/api/v1/staff/departments/${newDeptId}/launch`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(409);
  });

  it('3. Multi-role user is assigned in two departments without code changes', async () => {
    const email = (await prisma.user.findUnique({ where: { id: multiRoleUserId } }))!.email;
    await http()
      .post('/api/v1/staff/memberships')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ departmentId: newDeptId, email, role: 'DEPARTMENT_ADMIN' })
      .expect(201);
    await http()
      .post('/api/v1/staff/memberships')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ departmentId: computerDeptId, email, role: 'MODERATOR' })
      .expect(201);

    multiRoleToken = await login(email, 'Password@123');
    const me = await http()
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${multiRoleToken}`)
      .expect(200);
    const deptIds = me.body.memberships.map((m: any) => m.departmentId);
    expect(deptIds).toContain(newDeptId);
    expect(deptIds).toContain(computerDeptId);

    // Switching assigned departments works for both scopes
    await http()
      .get(`/api/v1/staff/metrics?departmentId=${newDeptId}`)
      .set('Authorization', `Bearer ${multiRoleToken}`)
      .expect(200);
    await http()
      .get(`/api/v1/staff/metrics?departmentId=${computerDeptId}`)
      .set('Authorization', `Bearer ${multiRoleToken}`)
      .expect(200);
  });

  it('4. Drafts stay out of search; department launches after review', async () => {
    const draftTitle = `V3UniqueDraftMarker${Date.now()}`;
    const draft = await http()
      .post('/api/v1/staff/revisions')
      .set('Authorization', `Bearer ${multiRoleToken}`)
      .send({
        trackId: newTrackId,
        title: draftTitle,
        summary: 'Draft summary',
        taskTitle: 'একটি রুমের ওয়্যারিং ডায়াগ্রাম তৈরি করুন',
        taskDescription: 'দুটি লাইট, একটি ফ্যান ও দুটি সকেটের ওয়্যারিং ডায়াগ্রাম।',
        taskVerificationCriteria: 'লোড হিসাব সঠিক\nআর্থিং দেখানো আছে',
        portfolioOutcome: 'ওয়্যারিং ডায়াগ্রাম PDF',
        steps: [
          {
            stepKey: 'electrical-safety',
            orderIndex: 1,
            title: 'বৈদ্যুতিক নিরাপত্তা',
            description: 'PPE ও আর্থিং বেসিক।',
            resourceTitle: 'OSHA Electrical Safety',
            resourceUrl: 'https://www.osha.gov/electrical',
          },
        ],
      })
      .expect(201);

    // Draft is not searchable even by its unique title
    const before = await http().get(`/api/v1/search?q=${draftTitle}`).expect(200);
    expect(before.body.guides.length).toBe(0);

    await http()
      .post(`/api/v1/staff/revisions/${draft.body.id}/publish`)
      .set('Authorization', `Bearer ${multiRoleToken}`)
      .send({ expectedVersion: draft.body.version })
      .expect(201);

    // Department still unlaunched -> published guide not yet publicly searchable
    const stillHidden = await http().get(`/api/v1/search?q=${draftTitle}`).expect(200);
    expect(stillHidden.body.guides.length).toBe(0);

    const launch = await http()
      .post(`/api/v1/staff/departments/${newDeptId}/launch`)
      .set('Authorization', `Bearer ${multiRoleToken}`)
      .expect(201);
    expect(launch.body.isPublished).toBe(true);

    await http().get(`/api/v1/departments/${newDeptSlug}`).expect(200);
    const after = await http().get(`/api/v1/search?q=${draftTitle}`).expect(200);
    expect(after.body.guides.length).toBe(1);
  });

  it('5. Private metrics stay scoped and unanswered threads remain visible in queue', async () => {
    // Computer mentor cannot read the new department's metrics or queue
    await http()
      .get(`/api/v1/staff/metrics?departmentId=${newDeptId}`)
      .set('Authorization', `Bearer ${cseMentorToken}`)
      .expect(403);
    await http()
      .get(`/api/v1/staff/questions?departmentId=${newDeptId}`)
      .set('Authorization', `Bearer ${cseMentorToken}`)
      .expect(403);

    const q = await http()
      .post('/api/v1/questions')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        trackId: newTrackId,
        title: 'সার্কিট ব্রেকারের রেটিং কীভাবে বের করব?',
        body: 'একটি ২ রুমের বাসার জন্য MCB রেটিং কত হবে বুঝতে পারছি না।',
      })
      .expect(201);
    questionId = q.body.id;

    const queue = await http()
      .get(`/api/v1/staff/questions?departmentId=${newDeptId}`)
      .set('Authorization', `Bearer ${multiRoleToken}`)
      .expect(200);
    expect(queue.body.some((x: any) => x.id === questionId)).toBe(true);

    const metrics = await http()
      .get(`/api/v1/staff/metrics?departmentId=${newDeptId}&windowDays=30`)
      .set('Authorization', `Bearer ${multiRoleToken}`)
      .expect(200);
    expect(metrics.body.unansweredQueue.count).toBeGreaterThanOrEqual(1);
    expect(metrics.body.submissionRevisionRate.reviewedDenominator).toBe(0);
    expect(metrics.body.submissionRevisionRate.percentage).toBeNull();
  });

  it('6. Platform admin handles an escalation with audit history', async () => {
    const esc = await http()
      .post('/api/v1/staff/escalations')
      .set('Authorization', `Bearer ${multiRoleToken}`)
      .send({
        departmentId: newDeptId,
        targetType: 'QUESTION',
        targetId: questionId,
        title: 'নিরাপত্তা-সংক্রান্ত প্রশ্ন বিশেষজ্ঞ পর্যালোচনা প্রয়োজন',
        reason: 'ভুল উত্তর বৈদ্যুতিক দুর্ঘটনার ঝুঁকি তৈরি করতে পারে।',
      })
      .expect(201);
    escalationId = esc.body.id;

    // Department staff cannot resolve escalations
    await http()
      .patch(`/api/v1/staff/escalations/${escalationId}/handle`)
      .set('Authorization', `Bearer ${multiRoleToken}`)
      .send({ status: 'RESOLVED' })
      .expect(403);

    await http()
      .patch(`/api/v1/staff/escalations/${escalationId}/handle`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'RESOLVED', resolutionNotes: 'বিশেষজ্ঞ মেন্টরকে অ্যাসাইন করা হয়েছে।' })
      .expect(200);

    const list = await http()
      .get(`/api/v1/staff/escalations?departmentId=${newDeptId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const found = list.body.find((e: any) => e.id === escalationId);
    expect(found.status).toBe('RESOLVED');
    expect(found.auditLogs.map((l: any) => l.action)).toEqual(['CREATED', 'STATUS_RESOLVED']);
  });
});
