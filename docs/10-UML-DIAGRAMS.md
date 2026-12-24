# 10. UML Diagrams

This section presents the class, use case, sequence, and activity diagrams for ShiftGo. The system architecture is in section 9 and the database ER diagram is in section 11.

## 10.1 Class Diagram

![ShiftGo class diagram](diagrams/class-diagram.png)

ShiftGo's backend is implemented as functional Next.js route handlers and domain helpers (`src/lib/`) rather than stateful OOP service classes. Accordingly, the class diagram models the **core domain entities and enumerations** defined in `prisma/schema.prisma` (`User`, `BusinessProfile`, `WorkerProfile`, `Shift`, `Application`, `Offer`, `Booking`, `AttendanceRecord`, `EarningsRecord`, `Notification`, `AuditLog`) and their relationships.

Compared to the database ER diagram in section 11.2, the class diagram emphasizes domain associations, multiplicities, and enum states (`Role`, `ShiftStatus`, `OfferStatus`, `BookingStatus`, `VerificationStatus`), while omitting raw foreign-key columns, database indexes, and `User.passwordHash` (which is stripped by `sanitizeUser()`).

## 10.2 Use Case Diagram

![ShiftGo use case diagram](diagrams/use-case.png)

The diagram shows the three authenticated actors (**Worker**, **Business**, and **Admin**) plus **Guest** discovery:

| ID | Use case | Actor | Description |
|---|---|---|---|
| UC1 | Register & log in | Guest / All | Create a `WORKER` or `BUSINESS` account and obtain a `shiftgo_token` cookie |
| UC2 | Browse & filter shifts | Guest, Worker | Search open and `RESCUE_ACTIVE` shifts by area, skill, or keyword |
| UC3 | Apply to shift | Worker | Submit an application with computed 0–100 match score and reason |
| UC4 | Accept offer (atomic booking) | Worker | Accept a pending offer under row-level lock and receive a 6-digit OTP |
| UC5 | Check in (OTP) & check out | Worker | Verify arrival via 6-digit OTP, approve extra hours, and record INR earnings |
| UC6 | Cancel confirmed booking | Worker, Business | Cancel an upcoming booking and trigger `RESCUE_ACTIVE` outreach |
| UC7 | Draft & publish shift | Business | Use Gemini AI to draft shift details and publish once `VERIFIED` |
| UC8 | Review applicants & send offers | Business | Inspect ranked applications and dispatch time-limited offers |
| UC9 | Propose extra hours | Business | Propose 0.5–4 extra hours on an active booking |
| UC10 | Verify businesses & audit | Admin | Approve/reject `PENDING` businesses and review active shifts & `AuditLog` |

## 10.3 Sequence Diagrams

### 10.3.1 Atomic Offer Acceptance & Booking Confirmation

![Sequence diagram: atomic offer acceptance](diagrams/sequence-offer-accept.png)

Shows `POST /api/offers/[id]/accept`: the route acquires `SELECT ... FOR UPDATE` locks on `Offer` and `Shift`, validates expiry, capacity, and overlapping bookings, generates a 6-digit `checkInOtp`, creates `Booking` and `AttendanceRecord`, updates `Shift.bookedCount`, and records `Notification` + `AuditLog`.

### 10.3.2 Booking Cancellation & Emergency Rescue Dispatch

![Sequence diagram: booking cancellation and rescue](diagrams/sequence-booking-cancel-rescue.png)

Shows `POST /api/bookings/[id]/cancel`: cancelling an upcoming `CONFIRMED` booking decrements `bookedCount`, sets `Shift.status = RESCUE_ACTIVE`, selects up to 3 eligible available workers, creates 15-minute `isRescue` offers, and sends urgent notifications.

### 10.3.3 Login & Role-Based Middleware Guard

![Sequence diagram: login and middleware guard](diagrams/sequence-login.png)

Shows `POST /api/auth/login` issuing the HTTP-only `shiftgo_token` cookie and `src/middleware.ts` validating the JWT and enforcing `/worker`, `/business`, and `/admin` route isolation.

## 10.4 Activity Diagram

![Activity diagram: shift and booking lifecycle](diagrams/activity-shift-lifecycle.png)

Illustrates the end-to-end ShiftGo operational workflow from business verification and shift creation through application matching, offer expiry/acceptance, cancellation rescue branching, 6-digit OTP check-in, optional extra-hours approval, and check-out earnings calculation.
