import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createConfiguredApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('DCG V4 Public Student Portfolio & Verified Showcase E2E Tests', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let studentToken: string;
  let studentId: string;
  let outsiderToken: string;
  let outsiderId: string;
  let mentorToken: string;
  let webTrackId: string;
  let submissionId: string;

  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createConfiguredApp();
    await app.init();
    prisma = app.get(PrismaService);

    const mentorLogin = await http()
      .post('/api/v1/auth/login')
      .send({ email: 'mentor.cse@dcg.local', password: 'Mentor@123456' })
      .expect(200);
    mentorToken = mentorLogin.body.token;

    const depts = await http().get('/api/v1/departments').expect(200);
    const computer = depts.body.find((d: any) => d.slug === 'computer');
    webTrackId = computer.tracks.find((t: any) => t.slug === 'web-development').id;

    const ts = Date.now();
    const [sReg, oReg] = await Promise.all([
      http()
        .post('/api/v1/auth/register')
        .send({
          email: `v4_student_${ts}@dcg.local`,
          name: 'V4 Portfolio Student',
          password: 'Password@123',
        })
        .expect(201),
      http()
        .post('/api/v1/auth/register')
        .send({
          email: `v4_outsider_${ts}@dcg.local`,
          name: 'V4 Outsider Student',
          password: 'Password@123',
        })
        .expect(201),
    ]);

    studentToken = sReg.body.token;
    studentId = sReg.body.user.id;
    outsiderToken = oReg.body.token;
    outsiderId = oReg.body.user.id;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { id: { in: [studentId, outsiderId].filter(Boolean) } },
    });
    await app.close();
  });

  it('1. Student updates polytechnic institute, semester, bio & GitHub in portfolio profile', async () => {
    const res = await http()
      .put('/api/v1/me/portfolio')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        instituteName: 'চট্টগ্রাম পলিটেকনিক ইনস্টিটিউট',
        semester: '৬ষ্ঠ পর্ব',
        bio: 'ওয়েব ডেভেলপমেন্ট ট্র্যাকে বাস্তব প্রজেক্ট তৈরি করছি।',
        githubUrl: 'https://github.com/v4-student',
        isPortfolioPublic: true,
      })
      .expect(200);

    expect(res.body.instituteName).toBe('চট্টগ্রাম পলিটেকনিক ইনস্টিটিউট');
    expect(res.body.semester).toBe('৬ষ্ঠ পর্ব');
  });

  it('2. Private submission does NOT appear on public portfolio until student opts in', async () => {
    const subRes = await http()
      .post('/api/v1/submissions')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        trackId: webTrackId,
        projectUrl: 'https://github.com/v4-student/polytechnic-project',
        demoUrl: 'https://polytechnic-project.vercel.app',
        notes: 'V4 practical task submission for portfolio test.',
      })
      .expect(201);
    submissionId = subRes.body.id;
    const v1Id = subRes.body.versions[0].id;

    // Mentor approves the submission
    await http()
      .post(`/api/v1/staff/submissions/${submissionId}/feedback`)
      .set('Authorization', `Bearer ${mentorToken}`)
      .send({
        versionId: v1Id,
        decision: 'APPROVED',
        body: 'Verified and approved for public portfolio showcase!',
      })
      .expect(201);

    // Before opt-in: public portfolio has 0 showcasedProjects
    const pubBefore = await http()
      .get(`/api/v1/portfolio/students/${studentId}`)
      .expect(200);
    expect(pubBefore.body.showcasedProjects.length).toBe(0);
  });

  it('3. Owner opts submission into showcase; outsider cannot toggle someone else’s showcase', async () => {
    await http()
      .patch(`/api/v1/submissions/${submissionId}/showcase`)
      .set('Authorization', `Bearer ${outsiderToken}`)
      .send({ isPublicShowcase: true })
      .expect(403);

    const toggleRes = await http()
      .patch(`/api/v1/submissions/${submissionId}/showcase`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        isPublicShowcase: true,
        title: 'চট্টগ্রাম পলিটেকনিক স্টুডেন্ট পোর্টফোলিও প্রজেক্ট',
      })
      .expect(200);
    expect(toggleRes.body.isPublicShowcase).toBe(true);

    // Now public student portfolio and public showcase gallery include the verified work
    const pubAfter = await http()
      .get(`/api/v1/portfolio/students/${studentId}`)
      .expect(200);
    expect(pubAfter.body.showcasedProjects.length).toBe(1);
    expect(pubAfter.body.showcasedProjects[0].title).toBe(
      'চট্টগ্রাম পলিটেকনিক স্টুডেন্ট পোর্টফোলিও প্রজেক্ট',
    );
    expect(pubAfter.body.showcasedProjects[0].verifiedByMentor).toBeDefined();

    const showcaseList = await http()
      .get('/api/v1/portfolio/showcase')
      .expect(200);
    expect(showcaseList.body.some((item: any) => item.id === submissionId)).toBe(true);
  });

  it('4. Student can switch their portfolio to private (returns 404 publicly)', async () => {
    await http()
      .put('/api/v1/me/portfolio')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ isPortfolioPublic: false })
      .expect(200);

    await http()
      .get(`/api/v1/portfolio/students/${studentId}`)
      .expect(404);
  });
});
