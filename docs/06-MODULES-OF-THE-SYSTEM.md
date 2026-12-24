# 6. Modules of the System

## 6.1 Module Overview

ShiftGo is organised into eight functional modules. Each module groups related route handlers (`src/app/api/`), helper libraries (`src/lib/`), and Prisma models (`prisma/schema.prisma`).

| # | Module | Main users | Main tables |
|---|---|---|---|
| 6.3 | Authentication & Session | All | `User`, `WorkerProfile`, `BusinessProfile`, `Notification`, `AuditLog` |
| 6.4 | Shift Discovery & Publishing | Public, Worker, Business | `Shift`, `BusinessProfile`, `Application`, `Booking` |
| 6.5 | Applications & Offers | Worker, Business | `Application`, `Offer`, `Notification`, `AuditLog` |
| 6.6 | Atomic Booking & Emergency Rescue | Worker, Business | `Booking`, `Offer`, `Shift`, `AttendanceRecord`, `Notification`, `AuditLog` |
| 6.7 | Attendance, Extra Hours & Earnings | Worker, Business | `AttendanceRecord`, `EarningsRecord`, `Booking`, `WorkerProfile` |
| 6.8 | Dashboard & Admin Oversight | Worker, Business, Admin | `BusinessProfile`, `Shift`, `Booking`, `Offer`, `EarningsRecord`, `AuditLog` |
| 6.9 | Audit & Notifications | System (all roles) | `AuditLog`, `Notification` |
| 6.10 | AI Assistance (Gemini + Deterministic Fallback) | Business, Worker | `Application`, `Shift` (stores `aiDraftUsed`, `aiMatchScore`, `aiMatchReason`) |

## 6.2 API Conventions

- **Base URL:** `http://localhost:3000` (all API endpoints live under `/api/*`)
- **Authentication:** HTTP-only JWT session cookie (`shiftgo_token`, HS256, 7-day expiry) issued by `POST /api/auth/login` or `POST /api/auth/register` (`src/lib/jwt.ts`, `src/lib/auth.ts`). Protected routes call `requireRole(...)` or `getCurrentUser()`.
- **Machine-readable specification:** [`openapi.yaml`](openapi.yaml) (OpenAPI 3.0.3).
- **Error format:** Errors handled through `handleApiError` (`src/lib/api.ts`) return a JSON object with `error`, `code`, and optional `details`:

```json
{
  "error": "Shift capacity has already been filled.",
  "code": "SHIFT_FULL"
}
```

## 6.3 Authentication & Session Module

**Purpose:** Register workers and businesses, verify credentials, manage HTTP-only JWT session cookies, and return the authenticated user's profile and unread notifications.

**Users:** Public (register/login/logout), all authenticated roles (`GET /api/auth/me`)

**Tables used:** `User`, `WorkerProfile`, `BusinessProfile`, `Notification`, `AuditLog`

**Key functions** (`src/lib/auth.ts`, `src/lib/jwt.ts`):
- `hashPassword` / `verifyPassword` using `bcryptjs` (cost factor 10)
- `setSessionCookie` / `clearSessionCookie` for the `shiftgo_token` cookie
- `getCurrentUser` / `requireRole` enforcing `AccountStatus !== SUSPENDED` and role checks
- `sanitizeUser` stripping `passwordHash` before returning user objects

| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/api/auth/register` | Register a `WORKER` or `BUSINESS` account and set session cookie | Public |
| POST | `/api/auth/login` | Authenticate via `identifier` (phone or email) and `password` | Public |
| POST | `/api/auth/logout` | Clear `shiftgo_token` cookie | Public |
| GET | `/api/auth/me` | Return sanitized user, unread count, and latest 10 notifications | Authenticated |

**Example request (`POST /api/auth/login`):**

```json
{
  "identifier": "kabir@shiftgo.in",
  "password": "Password123!"
}
```

## 6.4 Shift Discovery & Publishing Module

**Purpose:** Allow verified businesses to publish hourly shifts and allow workers or visitors to browse open and rescue-active shifts with filters and match enrichment.

**Users:** Public/Guest, Worker, Verified Business

**Tables used:** `Shift`, `BusinessProfile`, `Application`, `Booking`

**Key functions:**
- `GET /api/shifts`: Filters `OPEN` and `RESCUE_ACTIVE` shifts by `area`, `skill`, and `q`. If called by an authenticated `WORKER`, enriches each shift with `matchScore`, `matchReason`, `hasApplied`, `applicationStatus`, `hasBooked`, and `bookingStatus`.
- `POST /api/shifts`: Validates `endAt > startAt` via Zod, verifies `businessProfile.verificationStatus === VERIFIED`, creates the shift, and logs `SHIFT_CREATED`.
- `GET /api/shifts/[id]`: Returns role-scoped details (applications, offers, and bookings for `ADMIN` or owning `BUSINESS`; `myApplication`, `myOffer`, and `myBooking` for `WORKER`).

| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/api/shifts` | List `OPEN` and `RESCUE_ACTIVE` shifts with optional `area`, `skill`, `q` | Public (enriched for Worker) |
| POST | `/api/shifts` | Create a new shift | Business (Verified only) |
| GET | `/api/shifts/[id]` | Get shift details with role-scoped applications/offers/bookings | Public (enriched by role) |

## 6.5 Applications & Offers Module

**Purpose:** Enable workers to apply to open shifts with explainable match scores and allow businesses to send time-limited offers to candidates.

**Users:** Worker, Business

**Tables used:** `Application`, `Offer`, `Notification`, `AuditLog`

**Key functions:**
- `POST /api/shifts/[id]/apply`: Prevents duplicate applications (`shiftId_workerId` unique constraint), computes `aiMatchScore` and `aiMatchReason` via `explainWorkerMatch`, creates `Application` (`APPLIED`), and notifies the business owner.
- `POST /api/shifts/[id]/offers`: Verifies shift ownership and open capacity, prevents duplicate active `PENDING` offers, creates an `Offer` with `expiresInMinutes` (5–1440, default 30) and `isRescue` flag, shortlists `APPLIED` applications, and notifies the worker.
- `GET /api/worker/offers`: Expires stale `PENDING` offers (`expiresAt < now`) and returns all offers for the authenticated worker.

| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/api/shifts/[id]/apply` | Submit an application with match score & reason | Worker |
| POST | `/api/shifts/[id]/offers` | Send a time-limited offer to a worker | Business (owner) |
| GET | `/api/worker/offers` | List worker's offers after expiring overdue ones | Worker |

## 6.6 Atomic Booking & Emergency Rescue Module

**Purpose:** Guarantee zero double-booking when accepting offers and automatically dispatch rescue offers when an upcoming confirmed booking is cancelled.

**Users:** Worker, Business

**Tables used:** `Booking`, `Offer`, `Shift`, `AttendanceRecord`, `WorkerProfile`, `Notification`, `AuditLog`

**Key functions:**
- `POST /api/offers/[id]/accept`: Runs inside `prisma.$transaction`, acquires row-level locks (`SELECT ... FOR UPDATE`) on both `Offer` and `Shift`, verifies expiry, capacity (`bookedCount < capacity`), and overlapping `CONFIRMED`/`CHECKED_IN` bookings, marks the offer `ACCEPTED`, generates a 6-digit `checkInOtp` (`generateCheckInOtp`), creates `Booking` + `AttendanceRecord`, and updates `Shift.bookedCount` (setting `FILLED` when full).
- `POST /api/bookings/[id]/cancel`: Cancels a `CONFIRMED` booking (`CANCELLED_BY_WORKER` or `CANCELLED_BY_BUSINESS`), decrements `Shift.bookedCount`, and—if `shift.endAt > now`—transitions the shift to `RESCUE_ACTIVE` and sends 15-minute `isRescue: true` offers to up to 3 available workers matching the area or required skills.

| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/api/offers/[id]/accept` | Atomically accept offer and confirm booking | Worker (offer owner) |
| POST | `/api/bookings/[id]/cancel` | Cancel confirmed booking and trigger rescue if upcoming | Worker or Business (owner) |

## 6.7 Attendance, Extra Hours & Earnings Module

**Purpose:** Track on-site arrival via OTP, manage mutually agreed extra hours, and record simulated INR earnings upon check-out.

**Users:** Worker, Business

**Tables used:** `Booking`, `AttendanceRecord`, `EarningsRecord`, `WorkerProfile`, `Notification`, `AuditLog`

**Key functions:**
- `POST /api/bookings/[id]/check-in`: Validates the 6-digit `otp` against `booking.checkInOtp`, sets `BookingStatus.CHECKED_IN`, and records `checkInAt` and `verifiedByOtp: true`.
- `POST /api/bookings/[id]/extra-hours`: Allows the owning `BUSINESS` to propose `0.5`–`4` extra hours, and allows the owning `WORKER` to approve (`{ "approve": true }`), recalculating `EarningsRecord` if already generated.
- `POST /api/bookings/[id]/check-out`: Transitions `CHECKED_IN` → `COMPLETED`, computes `baseAmount = scheduledHours * agreedRate` and `extraAmount` (if approved), creates an `EarningsRecord` (`currency: "INR"`, `isSimulated: true`), and increments `WorkerProfile.completedJobs`.

| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/api/bookings/[id]/check-in` | Verify 6-digit OTP and check in | Worker (owner) |
| POST | `/api/bookings/[id]/extra-hours` | Propose extra hours (Business) or approve (Worker) | Business or Worker (owner) |
| POST | `/api/bookings/[id]/check-out` | Check out and record simulated INR earnings | Worker (owner) |

## 6.8 Dashboard, Admin Oversight & Demo Seeding Module

**Purpose:** Provide aggregated role-specific workspace summaries, admin verification controls, and a one-click demo seeder.

**Users:** Worker, Business, Admin, Public (dev seed)

**Tables used:** `BusinessProfile`, `Shift`, `Booking`, `Offer`, `EarningsRecord`, `AuditLog`

| Method | Endpoint | Description | Access |
|---|---|---|---|
| GET | `/api/dashboard/summary` | Aggregated workspace payload for `WORKER`, `BUSINESS`, or `ADMIN` | Authenticated |
| GET | `/api/admin/overview` | Pending/all businesses, active & rescue shifts, booking count, recent 30 audit logs | Admin |
| PATCH | `/api/admin/businesses/[id]/verify` | Set business `verificationStatus` to `VERIFIED` or `REJECTED` | Admin |
| POST | `/api/dev/seed` | Seed Ahmedabad demo admin, 2 businesses, 4 workers, and 3 open shifts | Public (dev/demo) |

## 6.9 Audit & Notifications Module

**Purpose:** Persist an immutable trail of security and operational events (`logAudit`) and deliver in-app notifications (`notifyUser`) via `src/lib/audit.ts`.

**Tables used:** `AuditLog`, `Notification`

Events logged include `USER_REGISTERED`, `USER_LOGIN`, `BUSINESS_VERIFICATION_UPDATED`, `SHIFT_CREATED`, `APPLICATION_SUBMITTED`, `OFFER_SENT`, `OFFER_ACCEPTED_BOOKING_CONFIRMED`, `BOOKING_CANCELLED`, `EMERGENCY_RESCUE_TRIGGERED`, `BOOKING_CHECKED_IN`, `EXTRA_HOURS_PROPOSED`, `EXTRA_HOURS_APPROVED`, `BOOKING_COMPLETED_EARNINGS_RECORDED`, and `DEV_SEED_COMPLETED`.

## 6.10 AI Assistance Module

ShiftGo does **not** train a custom ML model; instead, `src/lib/ai.ts` integrates the **Google Gemini API** (`@google/genai`, model `gemini-2.5-flash`) with an 8-second timeout and deterministic rule-based fallbacks:

1. **Shift Description Drafting (`POST /api/ai/job-description` → `generateShiftDescription`):**
   - Takes `title`, `businessType`, `area`, `hourlyRate`, `durationHours`, and optional `notes`.
   - Requests structured JSON (`description`, `requiredSkills`) from `gemini-2.5-flash`. If `GEMINI_API_KEY` is missing or the call fails/times out, `buildFallbackShiftDescription` generates a concise description and keyword-matched skills (`usedFallback: true`). The business manager always reviews and edits the draft before submitting `POST /api/shifts`.
2. **Candidate Match Scoring & Explanation (`explainWorkerMatch`):**
   - `computeDeterministicMatchScore` calculates an objective `0–100` score: up to **70 points** for required skill overlap, **20 points** for preferred area match (5 if different), and **10 points** for completed jobs and rating.
   - `gemini-2.5-flash` turns those exact stats into 2 plain-English sentences without inventing facts; if unavailable, `buildFallbackMatchReason` generates the 2-sentence explanation deterministically.
