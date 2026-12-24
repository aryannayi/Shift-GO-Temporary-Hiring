# 7. Features of the System

## 7.1 Worker Features

| Feature | Description |
|---|---|
| Registration & login | Register with phone, name, password, skills, preferred area, and city; log in via phone or email |
| Shift discovery & filtering | Browse `OPEN` and `RESCUE_ACTIVE` shifts with `area`, `skill`, and keyword (`q`) filters |
| Explainable match scores | View a 0–100 match score and plain-English reason comparing worker skills and preferred area to each shift |
| One-click application | Apply to open shifts (`POST /api/shifts/[id]/apply`) with duplicate-application protection |
| Offer inbox & countdown | View pending, accepted, declined, and expired offers (`GET /api/worker/offers`) with automatic expiry |
| Atomic booking confirmation | Accept an offer (`POST /api/offers/[id]/accept`) with zero-double-booking protection and receive a 6-digit check-in OTP |
| OTP check-in & check-out | Enter the 6-digit OTP on arrival (`check-in`), approve proposed extra hours, and check out (`check-out`) |
| Simulated INR earnings | Track `EarningsRecord` history (`baseAmount`, `extraAmount`, `totalAmount` in `INR`) on the `/worker` dashboard |

## 7.2 Business Features

| Feature | Description |
|---|---|
| Business registration | Register establishment details (`businessName`, `businessType`, `address`, `area`, `gstOrRegNumber`) in `PENDING` verification state |
| AI shift drafting | Generate editable shift descriptions and suggested required skills using Gemini AI (`POST /api/ai/job-description`) |
| Shift publishing | Create shifts with hourly rate, capacity, start/end timestamps, and location once verified by an admin |
| Ranked applicant review | View applicants sorted by `aiMatchScore` and `appliedAt` along with AI match explanations |
| Time-limited offers | Send offers (`expiresInMinutes` between 5 and 1440) to shortlisted candidates |
| Extra-hours proposal | Propose 0.5 to 4 extra hours on `CONFIRMED` or `CHECKED_IN` bookings for worker approval |
| Rescue monitoring | Track `RESCUE_ACTIVE` shifts and automatically dispatched rescue offers when a worker cancels |

## 7.3 Administrator Features

| Feature | Description |
|---|---|
| Business verification | Review pending business registrations and update status to `VERIFIED` or `REJECTED` (`PATCH /api/admin/businesses/[id]/verify`) |
| Platform-wide shift oversight | Monitor all `OPEN`, `FILLED`, `IN_PROGRESS`, and `RESCUE_ACTIVE` shifts (`GET /api/admin/overview`) |
| Booking & audit visibility | View total booking counts and the latest 30 `AuditLog` entries with actor details |

## 7.4 Platform-Wide Features

| Feature | Description |
|---|---|
| Zero double-booking locks | PostgreSQL `SELECT ... FOR UPDATE` locks on `Offer` and `Shift` rows prevent over-capacity and overlapping-time bookings |
| Automated emergency rescue | Cancelling an upcoming confirmed booking sets `Shift.status = RESCUE_ACTIVE` and dispatches 15-minute `isRescue` offers to up to 3 eligible workers |
| Role-based route & API protection | `src/middleware.ts` enforces `/worker`, `/business`, and `/admin` access; API routes enforce `requireRole(...)` |
| In-app notifications & audit trail | Every critical action creates `Notification` and `AuditLog` records |
| Demo workspace seeder | `POST /api/dev/seed` populates sample Ahmedabad accounts and shifts when no admin exists |

## 7.5 Security Features

### 7.5.1 Authentication & Authorisation

- Passwords are hashed with `bcryptjs` (salt rounds: 10) and `passwordHash` is stripped by `sanitizeUser()` before any API response.
- Sessions use HS256 JWTs signed via `jose` (`SESSION_MAX_AGE_SECONDS = 7 days`) stored in an `httpOnly`, `sameSite: "lax"` cookie (`shiftgo_token`), with `secure: true` in production.
- `src/middleware.ts` verifies the JWT on `/worker/:path*`, `/business/:path*`, and `/admin/:path*`, redirecting unauthenticated or `SUSPENDED` users to `/login` and cross-role requests to the user's own dashboard.
- API handlers call `requireRole(...)` and verify resource ownership (e.g., `shift.businessId === user.businessProfile.id`, `booking.workerId === user.workerProfile.id`).

### 7.5.2 Input Validation

- All mutating API routes validate request bodies with `zod` schemas (`safeParse` or `parse`) and return structured `400` validation errors without exposing stack traces.

### 7.5.3 Data Protection

- Database access uses Prisma ORM parameterized queries; the two raw SQL lock queries in `POST /api/offers/[id]/accept` use Prisma's tagged template `tx.$queryRaw\`...\`` with bound parameters (`${offerId}`, `${offer.shiftId}`), preventing SQL injection.

### 7.5.4 Secrets Handling

- `.env` is excluded from Git; `.env.example` lists only variable names (`DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `GEMINI_API_KEY`).
- In production (`NODE_ENV === "production"`), `getJwtSecret()` in `src/lib/jwt.ts` throws an error if `JWT_SECRET` is missing or still set to the placeholder value.

### 7.5.5 AI Safety & Prompt Controls

- `POST /api/ai/job-description` is restricted to authenticated `BUSINESS` users and validates/bounds all input fields via Zod (`title` max 120 chars, `notes` max 500 chars).
- `explainWorkerMatch` computes the numeric 0–100 score deterministically in code (`computeDeterministicMatchScore`), restricting Gemini to phrasing the 2-sentence explanation from pre-computed stats.
- An 8-second timeout and deterministic fallbacks prevent external AI failures from blocking core workflows.

### 7.5.6 Known Security Gaps

- **No rate limiting:** Auth endpoints (`/api/auth/login`, `/api/auth/register`) and `/api/bookings/[id]/check-in` (6-digit OTP) do not currently enforce request rate limiting or lockout thresholds.
- **Public dev seed endpoint:** `POST /api/dev/seed` is unauthenticated; while it no-ops once an `ADMIN` user exists, it should be disabled or gated behind an environment flag in production.
- **No CSRF token header:** State-changing requests rely on `sameSite: "lax"` cookies rather than an explicit CSRF double-submit token.
