# 11. Database Design

## 11.1 Choice of Database

ShiftGo uses **PostgreSQL** (hosted on Neon Serverless) accessed via **Prisma 7** (`@prisma/client` and `@prisma/adapter-neon`). A relational database was chosen over a NoSQL document store because ShiftGo's core workflows depend on strict foreign-key relationships (`User` → `BusinessProfile`/`WorkerProfile` → `Shift` → `Application`/`Offer` → `Booking` → `AttendanceRecord`/`EarningsRecord`) and ACID transactions with row-level locking (`SELECT ... FOR UPDATE` in `POST /api/offers/[id]/accept`) to prevent double-booking and capacity overruns. Flexible audit metadata is stored in `AuditLog.metadata` (`Json?`) without introducing a second database engine.

## 11.2 Entity-Relationship Diagram

![ER diagram](diagrams/er-diagram.png)

The diagram shows the 11 tables in `prisma/schema.prisma` and their relationships. Every account resides in `User`, with optional 1:1 extension profiles in `BusinessProfile` (for `Role.BUSINESS`) or `WorkerProfile` (for `Role.WORKER`). Each confirmed `Booking` links back to its originating `Offer` (`sourceOfferId`) and owns at most one `AttendanceRecord` and one `EarningsRecord`. The application-level view of these entities is shown in the class diagram (section 10.1).

## 11.3 Data Dictionary

All primary keys use `String @id @default(cuid())`. Monetary values (`hourlyRate`, `agreedRate`, `baseAmount`, `extraAmount`, `totalAmount`) use `Decimal(10, 2)` in `INR`.

### 11.3.1 `User`

Stores authentication credentials, role, and account status for all users (`WORKER`, `BUSINESS`, `ADMIN`).

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | String (cuid) | Primary Key | Unique user identifier |
| `name` | String | NOT NULL | Full display name |
| `email` | String? | UNIQUE, nullable | Optional login email (lowercased on save) |
| `phone` | String | NOT NULL, UNIQUE | Primary phone identifier |
| `passwordHash` | String | NOT NULL | `bcryptjs` hash of the user password |
| `role` | `Role` enum | NOT NULL, default `WORKER` | `WORKER`, `BUSINESS`, or `ADMIN` |
| `status` | `AccountStatus` enum | NOT NULL, default `ACTIVE` | `ACTIVE`, `SUSPENDED`, or `PENDING` |
| `createdAt` | DateTime | NOT NULL, default `now()` | Account creation timestamp |
| `updatedAt` | DateTime | NOT NULL, `@updatedAt` | Last update timestamp |

### 11.3.2 `BusinessProfile`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | String (cuid) | Primary Key | Unique business profile identifier |
| `userId` | String | NOT NULL, UNIQUE, FK → `User.id` (Cascade) | Owning user account |
| `businessName` | String | NOT NULL | Establishment name |
| `businessType` | String | NOT NULL | Category (e.g., Cafe & Bakery, Retail Supermarket) |
| `address` | String | NOT NULL | Street address |
| `city` | String | NOT NULL | City (e.g., Ahmedabad) |
| `area` | String | NOT NULL | Locality/neighbourhood |
| `latitude` | Float? | Nullable | Optional latitude |
| `longitude` | Float? | Nullable | Optional longitude |
| `gstOrRegNumber` | String? | Nullable | Optional GST or business registration number |
| `verificationStatus` | `VerificationStatus` | NOT NULL, default `PENDING` | `PENDING`, `VERIFIED`, or `REJECTED` |
| `verifiedAt` | DateTime? | Nullable | Timestamp when admin verified the business |
| `createdAt` / `updatedAt` | DateTime | NOT NULL | Audit timestamps |

### 11.3.3 `WorkerProfile`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | String (cuid) | Primary Key | Unique worker profile identifier |
| `userId` | String | NOT NULL, UNIQUE, FK → `User.id` (Cascade) | Owning user account |
| `skills` | String[] | NOT NULL | Array of worker skills |
| `bio` | String? | Nullable | Short worker summary |
| `preferredArea` | String? | Nullable | Preferred locality for shifts |
| `city` | String | NOT NULL | City |
| `latitude` / `longitude` | Float? | Nullable | Optional coordinates |
| `isAvailable` | Boolean | NOT NULL, default `true` | Eligibility for shift discovery & rescue offers |
| `rating` | Float | NOT NULL, default `0` | Average worker rating |
| `completedJobs` | Int | NOT NULL, default `0` | Incremented on each booking check-out |
| `createdAt` / `updatedAt` | DateTime | NOT NULL | Audit timestamps |

### 11.3.4 `Shift`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | String (cuid) | Primary Key | Unique shift identifier |
| `businessId` | String | NOT NULL, FK → `BusinessProfile.id` (Cascade) | Posting business |
| `title` | String | NOT NULL | Shift role title |
| `description` | String | NOT NULL | Detailed shift instructions |
| `requiredSkills` | String[] | NOT NULL | Required skills for matching |
| `locationAddress` | String | NOT NULL | Shift venue address |
| `area` | String | NOT NULL | Locality |
| `latitude` / `longitude` | Float? | Nullable | Optional coordinates |
| `startAt` / `endAt` | DateTime | NOT NULL | Scheduled shift window |
| `hourlyRate` | Decimal(10, 2) | NOT NULL | Hourly pay rate in INR |
| `capacity` | Int | NOT NULL, default `1` | Maximum workers needed |
| `bookedCount` | Int | NOT NULL, default `0` | Current confirmed bookings count |
| `status` | `ShiftStatus` | NOT NULL, default `OPEN` | `DRAFT`, `OPEN`, `FILLED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`, `RESCUE_ACTIVE` |
| `aiDraftUsed` | Boolean | NOT NULL, default `false` | Whether Gemini/fallback drafting was used |
| `createdAt` / `updatedAt` | DateTime | NOT NULL | Audit timestamps |

### 11.3.5 `Application`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | String (cuid) | Primary Key | Unique application identifier |
| `shiftId` | String | NOT NULL, FK → `Shift.id` (Cascade) | Target shift |
| `workerId` | String | NOT NULL, FK → `WorkerProfile.id` (Cascade) | Applying worker |
| `status` | `ApplicationStatus` | NOT NULL, default `APPLIED` | `APPLIED`, `SHORTLISTED`, `REJECTED`, `WITHDRAWN` |
| `aiMatchReason` | String? | Nullable | 2-sentence fit explanation |
| `aiMatchScore` | Float? | Nullable | Deterministic 0–100 match score |
| `appliedAt` / `updatedAt` | DateTime | NOT NULL | Timestamps |
| *(unique)* | — | `UNIQUE (shiftId, workerId)` | Prevents duplicate applications per worker/shift |

### 11.3.6 `Offer`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | String (cuid) | Primary Key | Unique offer identifier |
| `shiftId` | String | NOT NULL, FK → `Shift.id` (Cascade) | Offered shift |
| `workerId` | String | NOT NULL, FK → `WorkerProfile.id` (Cascade) | Recipient worker |
| `agreedRate` | Decimal(10, 2) | NOT NULL | Locked hourly rate snapshot |
| `termsVersion` | String | NOT NULL, default `"v1"` | `"v1"` or `"v1-rescue"` |
| `isRescue` | Boolean | NOT NULL, default `false` | `true` for emergency rescue offers |
| `status` | `OfferStatus` | NOT NULL, default `PENDING` | `PENDING`, `ACCEPTED`, `DECLINED`, `EXPIRED`, `REVOKED` |
| `expiresAt` | DateTime | NOT NULL | Offer expiration timestamp |
| `respondedAt` | DateTime? | Nullable | Timestamp when accepted/declined |
| `createdAt` / `updatedAt` | DateTime | NOT NULL | Audit timestamps |

### 11.3.7 `Booking`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | String (cuid) | Primary Key | Unique booking identifier |
| `shiftId` | String | NOT NULL, FK → `Shift.id` (Cascade) | Booked shift |
| `workerId` | String | NOT NULL, FK → `WorkerProfile.id` (Cascade) | Booked worker |
| `sourceOfferId` | String | NOT NULL, UNIQUE, FK → `Offer.id` (Cascade) | Originating accepted offer |
| `status` | `BookingStatus` | NOT NULL, default `CONFIRMED` | `CONFIRMED`, `CHECKED_IN`, `COMPLETED`, `CANCELLED_BY_WORKER`, `CANCELLED_BY_BUSINESS`, `NO_SHOW` |
| `checkInOtp` | String | NOT NULL | 6-digit OTP generated on booking confirmation |
| `confirmedAt` | DateTime | NOT NULL, default `now()` | Confirmation timestamp |
| `cancelledAt` | DateTime? | Nullable | Cancellation timestamp |
| `cancelReason` | String? | Nullable | Optional cancellation reason |
| `createdAt` / `updatedAt` | DateTime | NOT NULL | Audit timestamps |
| *(unique)* | — | `UNIQUE (shiftId, workerId)` | One booking per worker per shift |

### 11.3.8 `AttendanceRecord`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | String (cuid) | Primary Key | Unique attendance record identifier |
| `bookingId` | String | NOT NULL, UNIQUE, FK → `Booking.id` (Cascade) | Parent booking |
| `checkInAt` / `checkOutAt` | DateTime? | Nullable | Actual OTP check-in and check-out timestamps |
| `scheduledHours` | Decimal(5, 2) | NOT NULL | Computed from `Shift.endAt - Shift.startAt` |
| `extraHoursProposed` | Decimal(5, 2) | NOT NULL, default `0` | Extra hours proposed by business (0.5–4) |
| `extraHoursApproved` | Boolean | NOT NULL, default `false` | Approved by worker |
| `verifiedByOtp` | Boolean | NOT NULL, default `false` | Set `true` on valid 6-digit OTP check-in |
| `createdAt` / `updatedAt` | DateTime | NOT NULL | Audit timestamps |

### 11.3.9 `EarningsRecord`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | String (cuid) | Primary Key | Unique earnings record identifier |
| `bookingId` | String | NOT NULL, UNIQUE, FK → `Booking.id` (Cascade) | Completed booking |
| `baseAmount` | Decimal(10, 2) | NOT NULL | `scheduledHours * agreedRate` |
| `extraAmount` | Decimal(10, 2) | NOT NULL, default `0` | Approved extra hours × `agreedRate` |
| `totalAmount` | Decimal(10, 2) | NOT NULL | `baseAmount + extraAmount` |
| `currency` | String | NOT NULL, default `"INR"` | Currency code |
| `isSimulated` | Boolean | NOT NULL, default `true` | Marks simulated payout records |
| `recordedAt` | DateTime | NOT NULL, default `now()` | Timestamp recorded |

### 11.3.10 `Notification`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | String (cuid) | Primary Key | Unique notification identifier |
| `userId` | String | NOT NULL, FK → `User.id` (Cascade) | Recipient user |
| `title` | String | NOT NULL | Short notification title |
| `message` | String | NOT NULL | Notification body |
| `type` | String | NOT NULL | Event type (e.g., `RESCUE_OFFER`, `EARNINGS_RECORDED`) |
| `isRead` | Boolean | NOT NULL, default `false` | Read status |
| `createdAt` | DateTime | NOT NULL, default `now()` | Creation timestamp |

### 11.3.11 `AuditLog`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | String (cuid) | Primary Key | Unique audit entry identifier |
| `actorId` | String? | Nullable, FK → `User.id` (SetNull) | User who triggered the action |
| `action` | String | NOT NULL | Action identifier (e.g., `EMERGENCY_RESCUE_TRIGGERED`) |
| `targetType` | String | NOT NULL | Entity type (`User`, `Shift`, `Offer`, `Booking`, `BusinessProfile`, `System`) |
| `targetId` | String | NOT NULL | Target entity ID |
| `metadata` | Json? | Nullable | Structured JSON context |
| `createdAt` | DateTime | NOT NULL, default `now()` | Immutable creation timestamp |

## 11.4 Indexes and Non-Obvious Design Choices

- **Composite indexes** in `prisma/schema.prisma`: `Shift([status, startAt])` and `Shift([businessId, status])` speed up shift discovery and business dashboard queries; `Application([workerId, status])`, `Offer([workerId, status])`, `Offer([shiftId, status])`, `Booking([workerId, status])`, `Notification([userId, isRead, createdAt])`, and `AuditLog([actorId, createdAt])` / `AuditLog([targetType, targetId])` support fast role-scoped lookups.
- **Rate snapshotting:** `Offer.agreedRate` captures `Shift.hourlyRate` at offer creation time so subsequent shift edits do not alter active offers or completed earnings.
- **Simulated earnings flag:** `EarningsRecord.isSimulated` defaults to `true` to keep demonstration payouts distinct from real payment settlements.
