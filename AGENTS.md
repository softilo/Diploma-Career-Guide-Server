# Diploma Career Guide (DCG) — full-stack agent instructions

## Workspace and release target

Run the coding agent from the directory containing this file. Both application directories must be available to the agent in that workspace. They may be separate Git repositories. Keep their existing Git histories, package boundaries and deployment settings.

| Setting | Default |
| --- | --- |
| FRONTEND_PATH | /d/Softilo Official/Diploma Career Guide/diploma-career-guide |
| BACKEND_PATH | /d/Softilo Official/Diploma Career Guide/diploma-career-guide-server |
| TARGET_RELEASE | V1 |

Resolve paths relative to this file. If actual folder names differ, edit the two path values above. For an existing checkout, inspect package.json, lockfiles, migrations, environment examples and local instructions before modifying code. Locate existing apps before scaffolding to prevent duplicates. For a new workspace create the apps at the configured paths. Use pnpm for a new project and preserve the existing package manager in an established app.

An explicit user release request overrides the default. Implement missing prerequisites and the requested release in order. When asked for all releases, finish and verify V1 before V2, then V3. Otherwise stop at the selected release. Deliver working code across both apps. Planning alone, disconnected mock screens, and buttons without working actions do not satisfy a release.

## Product and design

Build a standalone Bangla-first career community for Bangladesh diploma students. Use **Diploma Career Guide** as the product name, **DCG** in compact navigation, and a discreet “Powered by Softilo” footer link to https://softilo.io. Let a student compare careers, try one practical task and get help from someone in the department. Start with Computer and three editorial tracks: Web Development, App Development and Networking. Store departments and tracks as data so later departments can reuse the same screens.

Use Next.js App Router, TypeScript and Tailwind CSS. Reuse installed accessible UI primitives or shadcn/ui where helpful. Design for a student arriving on a phone from a shared group link. Use a white surface, dark ink, a restrained purple accent, readable Bengali typography and visible keyboard focus. Put a concrete next action above the fold. On mobile, group both comparison answers under the same question. On desktop, align them in columns. Test at 360px and desktop width, with long Bangla labels. Provide loading, retry, empty, validation and permission states. Keep meaningful page titles and share previews for public guides. Keep illustration, charts, badges and motion optional. Real student work and answered questions take priority over decorative activity metrics.

## Architecture and ownership

- Frontend routes live under src/app. Keep reusable controls under src/components/ui and domain features under src/features/{catalog,guides,community,plan,staff}. Keep HTTP configuration and error translation under src/lib/api. Use Server Components for public reading and small client components for interaction. Adapt to equivalent existing conventions.
- Backend uses NestJS with its Express adapter, TypeScript, Prisma ORM and PostgreSQL. Use Nest modules under src/modules for auth, departments, guides, community and later features as needed. Keep PrismaService shared. Controllers validate input and call use cases. Services own permissions, transitions and transactions. Prisma owns persistence and migrations. Avoid adding repositories that merely mirror Prisma calls.
- Nest is the sole owner of database writes, authorization and domain rules. Next may proxy /api/v1 to the configured Nest origin. Frontend never imports the backend source tree or Prisma client. Maintain a versioned Nest OpenAPI contract and generate or validate frontend types from it. Commit contract changes with their callers. Use one typed HTTP client, credential handling and error model.
- Configure server-only API_ORIGIN in the frontend and DATABASE_URL, allowed web origin and session secrets in the backend. Document actual names and scripts in each app's environment example and README. Use the same-origin proxy in development and production for browser cookies. Forward cookies on authenticated server calls and never publicly cache personal data.
- Use stable IDs internally and shareable slugs publicly. Keep a department scope on every staff operation. Separate global PLATFORM_ADMIN from department memberships DEPARTMENT_ADMIN, MENTOR and MODERATOR. Any registered user may participate as a STUDENT. A mentor in one department has ordinary student access elsewhere unless separately appointed. Use server-side object ownership and membership checks on every mutation. Enforce permitted role assignment on the server.

## V1 — minimum deliverable product

Ship one complete department where a student can choose a track, do a task, ask a question and receive an answer while the department runs its own publishing queue.

**Public and student experience**
1. Home → department → compare two tracks → guide. Each card gives daily work, entry role and required tools. Each guide includes an ordered roadmap, a free resource per step, a first task with a completion check, a portfolio outcome, author, reviewer and last-reviewed date. Include dated job examples only when sourced. Keep expired examples clearly dated. Never invent a live vacancy.
2. Offer “আমার প্ল্যান” with saved tracks, stable step IDs and resume action. Guests use local storage with a clear device-only label. Signed-in plans persist in the database. After sign-in offer a one-time merge with consent. Merge by IDs, retain existing progress and allow unchecking later.
3. Public users can read published guides and visible Q&A. Require login to post a question with an optional project URL. Show the answer in the thread and link the student's dashboard to it. Link public mentor names to a brief profile with department, expertise and real contributions.

**Staff and API**
1. Provide a single dashboard shell with role-based navigation. Platform admin creates departments and appoints department admins. Department admins appoint mentors/moderators, review guide drafts and publish. Mentors draft guides and answer assigned questions. Moderators triage and assign department questions and hide spam with a recorded reason. Students see their own plan and questions.
2. Model User, Session, Department, Membership, Track, GuideRevision, Question, Answer and PlanProgress (or equivalent normalized tables). Store a unique membership per user/department/role. Separate stable learning-step identity from revision ordering. Preserve revision authorship. Publish an approved snapshot transactionally, keeping the old public version visible during edits. Use optimistic concurrency for competing review decisions.
3. Provide register/login/logout/me, public catalog and guides, plan save/merge/update, questions/answers, assignment/moderation, department and membership management, draft/submit/request-changes/publish. Generate OpenAPI from the implemented endpoints and declare response DTOs. Use the following public integration baseline:

| Action | Endpoint under /api/v1 | Surface |
|---|---|---|
| Browse | GET /departments and GET /departments/:slug | Department list and published tracks |
| Open track | GET /departments/:slug/tracks/:trackSlug | Published guide and stable steps; compare calls this twice |
| Start thread | POST /questions with trackId, title, body, projectUrl? | Return created question id |
| Respond | POST /questions/:id/answers with body | Return answer, author and time |
| Resume | GET /me/plan | Saved tracks and completed step IDs |
| Publish | POST /staff/revisions/:id/publish with expectedVersion | Return published revision and update public read model |

Use UTC ISO timestamps, cursor pagination for queues, and consistent errors with code, message and optional fieldErrors. Use 401 for unsigned requests, 403 for prohibited actions, 404 for unknown or deliberately concealed resources, 409 for stale transitions. Invalidate public guide data on successful publication.

**First handover check:** From fresh local databases, migrate and idempotently seed the three tracks with real beginner tasks. Provision staff through a documented development-only bootstrap. Run both apps together. Have a student deep-link to a guide, save a step, post a question and read a mentor answer after assignment. Verify an unrelated department mentor cannot change the thread. Verify a revised draft stays private until published. On mobile, compare two tracks without sideways page scrolling.

## V2 — mentorship and repeat participation

Extend the V1 schema with additive migrations. Deliver mentor applications (work sample, review, decision), project submissions with revision history, mentor feedback, resubmission and in-app notifications with read status. Add application/review queues, a student feedback inbox and links to the exact submission version. Add report handling, duplicate-question links and moderation history. Give contributors public credit for published work. Keep private submissions visible only to their owners and authorized reviewers.

**Handover check:** A student applies, a department admin approves, and the new mentor reviews a different student's work. That student receives one notification, revises the submission and retains the original feedback. Replayed requests cannot duplicate approvals or notifications.

## V3 — multi-department operations and quality

Let admins onboard additional departments through the existing UI, assign staff and launch only after guides have been reviewed. Add cross-department search restricted to published content, stale-guide review reminders, and editorial filtering by review date. Show department-scoped unanswered-question age, median time to first mentor answer and the share of reviewed submissions that get revised. State denominators, time windows and empty-data behavior. Platform admins handle escalations with an audit history. Use pilot feedback to prioritize specific refinements within this release.

**Handover check:** Launch a second department without editing application code. Verify multi-role users can switch assigned departments, drafts stay out of search, private metrics stay scoped, and unanswered threads remain visible in the queue.

## Engineering and delivery rules for every release

Deliver in vertical slices: migration and use case → API contract → actual UI → integrated check. Preserve functioning paths and data from earlier releases. Use database constraints for uniqueness and transactions for multi-record changes. Validate inputs, restrict links to HTTP(S), sanitize rendered rich content, hash passwords, use HttpOnly session cookies with production Secure settings, protect cookie-authenticated mutations against CSRF and rate-limit auth and posting. Never expose secrets, private contact details or password hashes in DTOs.

Prefer domain-specific components over generic wrappers. Share patterns once two real callers need the same behavior. Keep identifiers explicit and files focused. Avoid speculative base classes, unused dependencies and premature service splitting. Keep local sample users and fixtures out of production. Make seed runs repeatable and never reset an existing production database.

Run each app's lint, type checks, production build and relevant tests. Cover scope boundaries, publication state and the selected release's critical path with integration tests. Smoke-test through the frontend against Nest and PostgreSQL, including a refresh and a direct URL. Record exact run commands, migration order, contract changes, verified checks and any blocked checks in the handover. Claim a release complete only after its acceptance flow runs.
