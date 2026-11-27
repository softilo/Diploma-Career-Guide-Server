# Diploma Career Guide (DCG) — Backend Server

NestJS backend API for **Diploma Career Guide (DCG)** — a Bangla-first career community platform for Bangladesh polytechnic/diploma students.

## Features (V1 Release)

- **Authentication & RBAC**: Timing-safe scrypt passwords, HMAC-SHA256 JWT cookies, role-based access (`PLATFORM_ADMIN`, `DEPARTMENT_ADMIN`, `MENTOR`, `MODERATOR`, `STUDENT`).
- **Departments & Tracks**: Multi-department ready with Computer Technology (`computer`) and 3 editorial tracks (`web-development`, `app-development`, `networking`).
- **Interactive Guides**: Revision-based publishing workflow with optimistic concurrency (`expectedVersion`), stable step IDs, resources, beginner tasks with verification criteria, and portfolio outcomes.
- **My Plan ("আমার প্ল্যান")**: Guest device-only local storage support + signed-in database persistence with consent-based one-time merge.
- **Community Q&A**: Student questions with optional project URLs, triage/moderation, spam flagging, and assigned mentor answers.
- **Staff Publishing Queue**: Review, request-changes, and publish guide snapshots transactionally.

## Tech Stack

- **Framework**: NestJS 11 (Express adapter, TypeScript)
- **Database ORM**: Prisma 7 with PostgreSQL adapter (`@prisma/adapter-pg`, `pg` connection pool)
- **Validation**: `class-validator`, `class-transformer`
- **Documentation**: Swagger OpenAPI at `/api/docs`
- **Testing**: Vitest + Supertest E2E handover suite

## Environment Configuration

Create a `.env` file based on `.env.example`:

```env
PORT=5000
DATABASE_URL="postgresql://postgres:password@localhost:5432/diploma_career_guide?schema=public"
PG_POOL_MAX=5
AUTH_SECRET="dcg-super-secret-auth-key-at-least-32-chars-long-2026"
CORS_ORIGINS="http://localhost:3000,http://127.0.0.1:3000"
NODE_ENV="development"
```

## Quick Start

### 1. Install Dependencies
```bash
pnpm install
```

### 2. Push Database Schema
```bash
node ./node_modules/prisma/build/index.js db push
```

### 3. Build Project
```bash
node ./node_modules/@nestjs/cli/bin/nest.js build
```

### 4. Seed Database (Idempotent Development Bootstrap)
```bash
node dist/prisma/seed.js
```

This provisions demo users:
- **Platform Admin**: `admin@dcg.local` / `Admin@123456`
- **Department Admin**: `deptadmin.cse@dcg.local` / `DeptAdmin@123456`
- **Mentor**: `mentor.cse@dcg.local` / `Mentor@123456`
- **Moderator**: `moderator.cse@dcg.local` / `Moderator@123456`
- **Student**: `student@dcg.local` / `Student@123456`

### 5. Start Development Server
```bash
pnpm run start:dev
# Server listens at http://localhost:5000
# OpenAPI Swagger docs at http://localhost:5000/api/docs
```

## Running Tests

Run the complete V1 E2E Handover Acceptance test suite:
```bash
node ./node_modules/vitest/vitest.mjs run test/e2e-handover.spec.ts
```

All 9 acceptance criteria will execute against the local test database:
1. Browse departments (`GET /api/v1/departments`)
2. Open track guide & stable steps (`GET /api/v1/departments/:slug/tracks/:trackSlug`)
3. Multi-role authentication & session handling
4. Student plan save, retrieve, and merge (`GET /api/v1/me/plan`)
5. Ask question with project URL (`POST /api/v1/questions`)
6. Moderator assignment to mentor (`PATCH /api/v1/staff/questions/:id/assign`)
7. Mentor answer submission (`POST /api/v1/questions/:id/answers`)
8. Unrelated user authorization security boundary check (401/403)
9. Private draft isolation & transactional publishing queue with optimistic concurrency (409)
