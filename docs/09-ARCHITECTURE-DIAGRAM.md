# 9. Architecture Diagram

## 9.1 System Architecture

![ShiftGo system architecture diagram](diagrams/architecture.png)

ShiftGo is a unified full-stack Next.js (App Router) application backed by Neon Serverless PostgreSQL and the Google Gemini API.

| Component | Responsibility |
|---|---|
| **Next.js App Router UI (`src/app/`)** | Renders the landing page, `/login`, `/register`, and role-specific dashboards (`/worker`, `/business`, `/admin`) |
| **Edge Middleware (`src/middleware.ts`)** | Verifies the `shiftgo_token` JWT cookie on `/worker`, `/business`, and `/admin` routes and enforces role isolation |
| **API Route Handlers (`src/app/api/`)** | Exposes 19 REST endpoints for auth, shifts, applications, offers, bookings, attendance, AI drafting, and admin oversight |
| **Shared Domain Libraries (`src/lib/`)** | Centralises auth/JWT (`auth.ts`, `jwt.ts`), error handling & OTP (`api.ts`), audit/notifications (`audit.ts`), AI (`ai.ts`), and Prisma client (`prisma.ts`) |
| **Neon PostgreSQL + Prisma 7** | Stores all relational data and executes ACID transactions with `SELECT ... FOR UPDATE` row-level locks |
| **Google Gemini API (`@google/genai`)** | Generates shift descriptions (`gemini-2.5-flash`) and 2-sentence worker match explanations with deterministic fallbacks |

## 9.2 AI Assistance Pipeline

![ShiftGo AI assistance pipeline diagram](diagrams/ai-pipeline.png)

ShiftGo invokes `gemini-2.5-flash` on demand for shift drafting and match explanations, falling back automatically to deterministic templates and scoring in `src/lib/ai.ts` if `GEMINI_API_KEY` is absent or an 8-second timeout is exceeded (see section 6.10).

## 9.3 Key Design Decisions

### ADR-001: Unified Next.js Full-Stack Monolith over Separate Frontend/Backend Services
**Decision:** Build both the React UI and REST API inside a single Next.js 16 App Router codebase (`src/app/` and `src/app/api/`).
**Why:** A single TypeScript project allows Zod schemas, Prisma types, and auth helpers (`src/lib/`) to be shared directly without duplicate type definitions, CORS configuration, or managing two separate deployments.
**Trade-off accepted:** API and UI scale together as one deployment unit; acceptable for a capstone-scale workforce platform.

### ADR-002: PostgreSQL Row-Level Locks (`SELECT ... FOR UPDATE`) for Offer Acceptance
**Decision:** `POST /api/offers/[id]/accept` executes inside `prisma.$transaction` and locks both the `Offer` and `Shift` rows with `SELECT ... FOR UPDATE` before checking capacity and overlapping bookings.
**Why:** Prevents race conditions where two workers accept the last slot of a shift simultaneously or where a worker double-books overlapping shift windows.
**Trade-off accepted:** Slightly higher lock contention on popular shifts during peak acceptance, which is negligible at local-market concurrency.

### ADR-003: HTTP-Only JWT Session Cookies (`jose`) over LocalStorage Bearer Tokens
**Decision:** Store HS256 JWTs in an `httpOnly`, `sameSite: "lax"` cookie (`shiftgo_token`) verified by `jose`.
**Why:** Protects session tokens from client-side XSS extraction and enables `src/middleware.ts` (Edge-compatible) to guard `/worker`, `/business`, and `/admin` routes before page rendering.
**Trade-off accepted:** Immediate server-side token revocation requires either short token lifetimes or a blocklist; mitigated by checking `AccountStatus.SUSPENDED` in `requireRole()` on every API call.

### ADR-004: Automated Emergency Rescue on Upcoming Booking Cancellation
**Decision:** Cancelling a `CONFIRMED` booking whose shift has not ended (`shift.endAt > now`) automatically sets `Shift.status = RESCUE_ACTIVE` and dispatches 15-minute `isRescue` offers to up to 3 eligible workers.
**Why:** Eliminates manual phone-tree scrambling when a worker cancels shortly before a shift starts.
**Trade-off accepted:** Candidate selection currently uses area/skill matching and rating/completed-job sorting inside the cancellation transaction rather than an external background queue.

### ADR-005: Gemini AI with 8-Second Timeout and Deterministic Fallbacks
**Decision:** Wrap all `gemini-2.5-flash` calls in an 8-second timeout and keep numeric match scoring (`0–100`) deterministic in `computeDeterministicMatchScore()`.
**Why:** Guarantees predictable, explainable match scores and uninterrupted core shift workflows even without an API key or during external API latency spikes.
**Trade-off accepted:** Fallback descriptions are template-based and less tailored than live LLM outputs.
