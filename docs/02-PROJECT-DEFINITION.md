# 2. Project Definition

## 2.1 Problem Statement

Small and medium local businesses—such as cafes, supermarkets, and express retail outlets—need reliable temporary staff on short notice, yet manual coordination over spreadsheets and messaging apps leads to double-bookings, slow replacements when someone cancels, and disputes over actual hours worked. Meanwhile, temporary workers need a transparent way to discover nearby shifts, lock in agreed hourly rates, and have their attendance and earnings recorded accurately.

ShiftGo addresses these problems by enforcing database-level booking locks, automating emergency rescue outreach when confirmed bookings are cancelled, verifying on-site check-ins with a 6-digit OTP, and assisting managers and workers with explainable AI tools.

## 2.2 Objectives

1. Provide secure registration, login, and role-based access control for Workers, Businesses, and Administrators using HTTP-only JWT session cookies.
2. Require admin verification of business profiles before a business can publish shifts on the platform.
3. Assist verified businesses in drafting clear shift descriptions and required skills using Google Gemini AI with a deterministic fallback.
4. Enable workers to discover open and rescue-active shifts, view 0–100 skill/area/experience match scores, and submit applications with explainable match reasons.
5. Prevent double-bookings and capacity overruns during offer acceptance using PostgreSQL row-level locks (`SELECT ... FOR UPDATE`) and overlapping-time conflict detection.
6. Trigger automated emergency rescue outreach (`RESCUE_ACTIVE` status and 15-minute urgent offers to up to 3 eligible workers) when an upcoming confirmed booking is cancelled.
7. Verify worker attendance via a 6-digit check-in OTP, support business-proposed and worker-approved extra hours, and record simulated INR earnings upon check-out.
8. Maintain an immutable `AuditLog` and in-app `Notification` trail for critical state transitions across the platform.

## 2.3 Scope

**In scope**

- Three authenticated user roles: `WORKER`, `BUSINESS`, and `ADMIN`
- Business registration and admin verification workflow (`PENDING`, `VERIFIED`, `REJECTED`)
- Shift creation with AI-assisted description drafting (`POST /api/ai/job-description`)
- Shift browsing with area, skill, and keyword filters (`GET /api/shifts`)
- Worker applications with deterministic/AI match scoring (`POST /api/shifts/[id]/apply`)
- Time-limited shift offers (`POST /api/shifts/[id]/offers`) and atomic offer acceptance (`POST /api/offers/[id]/accept`)
- Booking cancellation with automated emergency rescue offer dispatch (`POST /api/bookings/[id]/cancel`)
- 6-digit OTP check-in, check-out, extra-hours proposal/approval, and simulated INR `EarningsRecord` generation
- Admin oversight dashboard (`GET /api/admin/overview`) and demo data seeder (`POST /api/dev/seed`)

**Out of scope**

- Live payment gateway disbursements or real bank transfers (earnings are recorded with `isSimulated: true` in INR)
- Real-time SMS, WhatsApp, or push notifications outside the database `Notification` table
- Native iOS/Android mobile applications (ShiftGo is a responsive web application)
- Automated worker background checks or government ID OCR verification
- Post-shift mutual star-rating submission UI (worker `rating` and `completedJobs` fields exist in the schema and are seeded/incremented, while interactive rating forms are left for future scope)

## 2.4 Assumptions and Constraints

- Users access the application through a modern web browser with an active internet connection.
- All monetary values (hourly rates and earnings) are denominated in Indian Rupees (`INR`), and initial seeded demo data targets Ahmedabad localities.
- AI features depend on `GEMINI_API_KEY`; when the key is missing or a Gemini call times out after 8 seconds, the system seamlessly falls back to deterministic templates and scoring.
- Earnings records are simulated (`isSimulated: true`) for academic demonstration and do not trigger real financial settlements.

## 2.5 Deliverables

- Full-stack ShiftGo web application (`src/app/`, `src/components/`, `src/lib/`) built with Next.js App Router, React, and TypeScript
- PostgreSQL relational schema and Prisma configuration (`prisma/schema.prisma`, `prisma7.config.ts`)
- OpenAPI 3.0.3 API specification ([docs/openapi.yaml](openapi.yaml))
- Complete capstone documentation (`docs/01-INTRODUCTION.md` through `docs/14-CONCLUSION-AND-FUTURE-SCOPE.md`) and `README.md`
