# 8. Users of the System

## 8.1 User Roles

| Role | Who they are | What they mainly do |
|---|---|---|
| **Guest** | Unauthenticated visitor | View the landing page, browse open shifts (`GET /api/shifts`), and register or log in |
| **Worker** | Registered temporary staff (`Role.WORKER`) | Browse matched shifts, apply, accept time-limited offers, check in via 6-digit OTP, approve extra hours, check out, and track simulated INR earnings |
| **Business** | Local establishment manager (`Role.BUSINESS`) | Register a business profile, draft and publish shifts (once `VERIFIED`), review ranked applicants, send offers, propose extra hours, and monitor rescue outreach |
| **Admin** | Platform operator (`Role.ADMIN`) | Verify or reject pending businesses, oversee active and `RESCUE_ACTIVE` shifts, and inspect the `AuditLog` trail |

A user registers via `/register` as either `WORKER` or `BUSINESS`. New `BUSINESS` accounts start with `verificationStatus = PENDING` and cannot publish shifts until an `ADMIN` sets their status to `VERIFIED`. `ADMIN` accounts are provisioned via seeding (`POST /api/dev/seed`) or direct database setup and cannot be self-registered.

## 8.2 Permissions Matrix

| Action | Guest | Worker | Business (Pending) | Business (Verified) | Admin |
|---|:-:|:-:|:-:|:-:|:-:|
| Browse open & rescue shifts (`GET /api/shifts`) | ✔ | ✔ | ✔ | ✔ | ✔ |
| Register or log in | ✔ | | | | |
| View own profile & notifications (`GET /api/auth/me`) | | ✔ | ✔ | ✔ | ✔ |
| Apply to open shifts (`POST /api/shifts/[id]/apply`) | | ✔ | | | |
| View & accept time-limited offers | | ✔ | | | |
| Check in with 6-digit OTP & check out | | ✔ | | | |
| Approve proposed extra hours | | ✔ | | | |
| Draft shift descriptions with AI (`POST /api/ai/job-description`) | | | ✔ | ✔ | |
| Publish shifts (`POST /api/shifts`) | | | | ✔ | |
| Send shift offers to workers (`POST /api/shifts/[id]/offers`) | | | | ✔ | |
| Propose extra hours on own shift bookings | | | | ✔ | |
| Cancel own confirmed booking (triggers rescue if upcoming) | | ✔ | | ✔ | |
| Verify or reject businesses (`PATCH /api/admin/businesses/[id]/verify`) | | | | | ✔ |
| View platform overview & audit logs (`GET /api/admin/overview`) | | | | | ✔ |

## 8.3 User Characteristics

| Role | Technical skill expected | Typical usage |
|---|---|---|
| **Guest & Worker** | Basic smartphone/web literacy | Frequent short sessions on mobile or desktop to find shifts, accept offers, and enter check-in OTPs |
| **Business** | Basic to moderate | Regular sessions on desktop or tablet to post shifts, review match scores, and manage attendance |
| **Admin** | Moderate | Periodic oversight sessions on desktop to verify businesses and inspect audit logs |

## 8.4 How Users Access the System

All users access ShiftGo through a web browser at `/` (`src/app/page.tsx`). Authentication uses a shared login page (`/login`) and registration page (`/register`). Once authenticated, `src/middleware.ts` routes and restricts each user to their role-specific workspace (`/worker`, `/business`, or `/admin`).
