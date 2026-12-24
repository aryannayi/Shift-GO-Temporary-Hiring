# 13. MIS Reports Design

Management Information System (MIS) reports aggregate operational data from ShiftGo's PostgreSQL tables to support Admin oversight, Business workforce planning, and Worker earnings reconciliation.

> **Note:** The numerical rows below are illustrative sample layouts demonstrating the report structure over ShiftGo's actual schema (`prisma/schema.prisma`).

## 13.1 Report Catalogue

| ID | Report | Primary user | Purpose |
|---|---|---|---|
| R1 | Shift Fill & Capacity Summary | Admin, Business (own shifts) | Track open, filled, completed, and rescue-active shifts over time |
| R2 | Business Verification & Activity | Admin | Monitor `PENDING`, `VERIFIED`, and `REJECTED` businesses and shift volume |
| R3 | Attendance & Extra Hours Reconciliation | Admin, Business (own shifts) | Audit OTP-verified check-ins, scheduled hours, and approved extra hours |
| R4 | Simulated Payouts & Worker Earnings | Admin, Worker (own earnings), Business (own payouts) | Reconcile `EarningsRecord` (`baseAmount`, `extraAmount`, `totalAmount` in INR) |
| R5 | Cancellation & Emergency Rescue Log | Admin | Track `CANCELLED_BY_WORKER` / `CANCELLED_BY_BUSINESS` bookings and `isRescue` offer recovery |

## 13.2 Common Design Standards

| Aspect | Standard |
|---|---|
| Access control | Admin reports cover all entities; Business and Worker views are scoped strictly to `businessId` or `workerId`. |
| Currency & payout rule | All amounts are reported in `INR` from `EarningsRecord` where `Booking.status = COMPLETED` (`isSimulated = true`). |
| Date range | Filterable by `startAt` / `recordedAt` date range (default: last 7 days). |
| Current data sources | Core aggregates are served via `GET /api/dashboard/summary` and `GET /api/admin/overview`, backed by Prisma queries on `Shift`, `Booking`, `AttendanceRecord`, `EarningsRecord`, and `AuditLog`. |

## 13.3 R1: Shift Fill & Capacity Summary

| Item | Design |
|---|---|
| Purpose | Measure shift demand, capacity fill rate, and rescue activations by area |
| Users | Admin; Business (scoped to `businessId`) |
| Parameters | Date range (`startAt`), `area`, `ShiftStatus` |
| Source tables | `Shift`, `BusinessProfile` |

**Sample layout**

| Area | Shifts Posted | Total Capacity | Booked Slots | Fill Rate | Rescue Triggered |
|---|--:|--:|--:|--:|--:|
| Navrangpura | 12 | 20 | 18 | 90% | 2 |
| Satellite | 9 | 16 | 15 | 94% | 1 |
| Vastrapur | 6 | 10 | 8 | 80% | 0 |
| **Total** | **27** | **46** | **41** | **89%** | **3** |

## 13.4 R2: Business Verification & Activity

| Item | Design |
|---|---|
| Purpose | Track business onboarding turnaround and active shift posting |
| Users | Admin (`GET /api/admin/overview`) |
| Parameters | `VerificationStatus` (`PENDING`, `VERIFIED`, `REJECTED`), `city` |
| Source tables | `BusinessProfile`, `User`, `Shift` |

**Sample layout**

| Business Name | Area | Verification Status | Verified At | Shifts Posted |
|---|---|---|---|--:|
| Brew & Bean Cafe | Navrangpura | VERIFIED | 2026-10-01 | 8 |
| FreshMart Express | Satellite | VERIFIED | 2026-10-02 | 11 |
| Urban Crust Bakery | Prahlad Nagar | PENDING | — | 0 |

## 13.5 R3: Attendance & Extra Hours Reconciliation

| Item | Design |
|---|---|
| Purpose | Verify OTP-authenticated check-ins and extra-hour approvals before payout calculation |
| Users | Admin; Business (own shifts) |
| Parameters | Date range (`checkInAt`), `verifiedByOtp`, `extraHoursApproved` |
| Source tables | `Booking`, `AttendanceRecord`, `Shift`, `WorkerProfile`, `User` |

**Sample layout**

| Booking ID | Worker | Shift | OTP Verified | Scheduled Hrs | Extra Hrs (Approved) |
|---|---|---|:-:|--:|--:|
| `cm2...a1` | Kabir Desai | Morning Barista | Yes | 5.00 | 1.00 |
| `cm2...b4` | Neha Parmar | Evening POS Cashier | Yes | 6.00 | 0.00 |
| `cm2...c9` | Vikram Solanki | Express Restocking | Yes | 4.00 | 0.50 |

## 13.6 R4: Simulated Payouts & Worker Earnings

| Item | Design |
|---|---|
| Purpose | Summarise simulated INR earnings across completed bookings |
| Users | Admin; Worker (`earningsHistory` in `/api/dashboard/summary`); Business (`simulatedPayoutsIssued`) |
| Parameters | Date range (`recordedAt`), `workerId` or `businessId` |
| Source tables | `EarningsRecord`, `Booking`, `Shift`, `WorkerProfile` |

**Sample layout**

| Worker | Completed Shifts | Base Amount (INR) | Extra Amount (INR) | Total Simulated (INR) |
|---|--:|--:|--:|--:|
| Kabir Desai | 4 | 4,400.00 | 220.00 | 4,620.00 |
| Neha Parmar | 3 | 3,600.00 | 0.00 | 3,600.00 |
| Ananya Joshi | 2 | 1,600.00 | 100.00 | 1,700.00 |
| **Total** | **9** | **9,600.00** | **320.00** | **9,920.00** |

## 13.7 R5: Cancellation & Emergency Rescue Log

| Item | Design |
|---|---|
| Purpose | Audit cancellations and measure how effectively 15-minute rescue offers recover shifts |
| Users | Admin (`recentAuditLogs` and `rescueActiveShifts` in `/api/admin/overview`) |
| Parameters | Date range (`cancelledAt`), `BookingStatus` |
| Source tables | `Booking`, `Offer`, `Shift`, `AuditLog` |

**Sample layout**

| Shift | Cancelled By | Cancel Reason | Rescue Offers Sent | Rescue Accepted |
|---|---|---|--:|:-:|
| Evening POS Cashier | WORKER | Medical emergency | 3 | Yes |
| Morning Barista | WORKER | Transport delay | 3 | Pending |
