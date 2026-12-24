# 5. Feasibility Study

A feasibility study evaluates whether ShiftGo can realistically be built, deployed, and adopted within capstone constraints. The project was assessed across five dimensions.

## 5.1 Technical Feasibility

ShiftGo is built on a unified TypeScript stack (Next.js App Router, React, Prisma, and PostgreSQL), which reduces context switching and keeps frontend components, API route handlers, and database schemas aligned. Critical concurrency challenges—such as two workers attempting to accept the last slot of a shift simultaneously—are solved directly with PostgreSQL row-level locking (`SELECT ... FOR UPDATE`) inside `prisma.$transaction`. AI features use the `@google/genai` SDK (`gemini-2.5-flash`) with an 8-second timeout and deterministic fallback templates, eliminating any hard runtime dependency on external AI availability.

**Conclusion:** technically feasible.

## 5.2 Economic Feasibility

| Item | Cost during development & demo |
|---|---|
| Development tools (VS Code, Git, Node.js, TypeScript, Prisma) | Free and open source |
| Database hosting (Neon PostgreSQL) | Free tier sufficient for development and demo workloads |
| Application hosting (Vercel / Node.js) | Free tier sufficient for capstone demonstration |
| AI API (`gemini-2.5-flash`) | Free/low-cost developer tier; deterministic fallback works at zero cost |
| Payment settlement | Simulated in-app (`EarningsRecord.isSimulated = true`), avoiding gateway fees |

For a commercial launch, operating costs would consist of managed database scaling, serverless compute, SMS/OTP delivery, and payment gateway transaction fees, offset by per-shift platform commissions or business subscriptions.

**Conclusion:** economically feasible.

## 5.3 Operational Feasibility

- **Workers** use a clean dashboard (`/worker`) to filter shifts, apply in one click, accept time-limited offers, enter a 6-digit check-in OTP, and view earnings.
- **Businesses** use `/business` to draft shifts with AI assistance, review match-scored applicants, send offers, and propose extra hours without spreadsheet tracking.
- **Administrators** use `/admin` to verify businesses and monitor rescue-active shifts and audit logs with minimal manual overhead.

**Conclusion:** operationally feasible for non-technical local business owners and shift workers.

## 5.4 Schedule Feasibility

| Weeks | Phase | Main activities |
|---|---|---|
| 1 to 2 | Requirements & planning | Problem definition, domain modelling, user roles, and scope |
| 3 to 4 | Schema & architecture design | Prisma schema (`prisma/schema.prisma`), API contract (`openapi.yaml`), UI layout |
| 5 to 8 | Core backend & auth | JWT cookie auth, registration, shift CRUD, applications, and atomic offer/booking locks |
| 9 to 10 | Rescue, attendance & AI | Cancellation rescue outreach, OTP check-in/out, extra hours, Gemini drafting & match scoring |
| 11 to 12 | Frontend dashboards & seeding | `/worker`, `/business`, `/admin` UIs, landing page, and `/api/dev/seed` |
| 13 | Verification & documentation | End-to-end API/UI testing, documentation (`docs/01`–`14`) |
| 14 | Buffer & submission | Final polish, defect fixes, and presentation readiness |

**Conclusion:** the scope fits cleanly within a 14-week capstone schedule.

## 5.5 Legal and Ethical Feasibility

- Passwords are stored exclusively as salted `bcryptjs` hashes (`passwordHash`), never in plain text.
- Session tokens are stored in `httpOnly`, `sameSite: "lax"` cookies (`shiftgo_token`).
- Earnings are explicitly marked `isSimulated: true` so no real financial transactions or card details are stored or processed.
- AI outputs (shift descriptions and match reasons) are strictly advisory and require human review before publishing or shortlisting, reducing algorithmic bias risks.

**Conclusion:** no legal or ethical blockers identified.

## 5.6 Risks and Mitigation

| Risk | Likelihood | Mitigation |
|---|---|---|
| Race condition when multiple workers accept the last shift slot | Medium | Use PostgreSQL `SELECT ... FOR UPDATE` locks on both `Offer` and `Shift` rows inside `prisma.$transaction` |
| Overlapping shift bookings for the same worker | Medium | Query existing `CONFIRMED` / `CHECKED_IN` bookings for time-window overlap before confirming |
| Gemini API latency, quota limits, or missing key | Medium | Enforce an 8-second timeout and automatically fall back to deterministic templates and scoring (`src/lib/ai.ts`) |
| Unverified businesses posting fraudulent shifts | Low | Require `VerificationStatus.VERIFIED` (set by `ADMIN`) before `POST /api/shifts` succeeds |
| Sudden worker cancellation before shift start | Medium | Automatically transition upcoming shifts to `RESCUE_ACTIVE` and dispatch 15-minute urgent offers |

## 5.7 Overall Conclusion

ShiftGo is technically sound, cost-effective, operationally intuitive, and legally compliant, making it fully feasible to build and demonstrate within the capstone timeline.
