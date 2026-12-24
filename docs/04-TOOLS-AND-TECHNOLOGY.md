# 4. Tools and Technology

## 4.1 Technology Stack and Justification

| Choice | Justification |
|---|---|
| **Next.js 16.5 (App Router) & React 19** | Combines server-rendered/client-interactive UI routes (`/`, `/login`, `/register`, `/worker`, `/business`, `/admin`) and REST API route handlers (`src/app/api/**`) in a single TypeScript codebase. This eliminates separate frontend/backend CORS configuration and simplifies deployment compared to maintaining a separate Express server and Vite SPA. |
| **TypeScript 5** | Enforces static types across Prisma models, Zod request schemas, and React components, catching mismatches in shift status enums, decimal/numeric rates, and role payloads at compile time rather than at runtime. |
| **Tailwind CSS v4, `@base-ui/react`, `framer-motion`, `lucide-react`** | Enables rapid, consistent UI styling across the landing page and role dashboards without custom CSS bloat, while `@base-ui/react` and `lucide-react` provide accessible primitives and icons. |
| **PostgreSQL (Neon Serverless) + Prisma 7** | ShiftGo's core workflows require strict relational integrity (`User`, `BusinessProfile`, `WorkerProfile`, `Shift`, `Application`, `Offer`, `Booking`, `AttendanceRecord`, `EarningsRecord`) and transactional row-level locking (`SELECT ... FOR UPDATE` in `POST /api/offers/[id]/accept`) to prevent double-booking. Neon's WebSocket/serverless driver (`@neondatabase/serverless` + `@prisma/adapter-neon`) works cleanly in serverless Next.js environments. A NoSQL store was rejected because atomic multi-table booking transactions and relational foreign keys are central to the domain. |
| **HTTP-only JWT Cookies (`jose`) + `bcryptjs` + `zod`** | `jose` signs and verifies HS256 JWT tokens stored in an HTTP-only `shiftgo_token` cookie (`src/lib/jwt.ts`, `src/lib/auth.ts`), protecting against XSS token theft and working in Edge-compatible Next.js `middleware.ts`. `bcryptjs` hashes passwords securely, and `zod` validates all API request payloads before database writes. |
| **Google Gemini (`@google/genai`, `gemini-2.5-flash`) with Deterministic Fallback** | Used in `src/lib/ai.ts` to draft shift descriptions/skills (`generateShiftDescription`) and explain worker-to-shift fit (`explainWorkerMatch`). An 8-second timeout and deterministic rule-based fallbacks ensure the platform remains 100% functional even if `GEMINI_API_KEY` is not configured or the external API is slow. |

## 4.2 Development Tools

| Purpose | Tool |
|---|---|
| Code editor | Visual Studio Code |
| Version control | Git and GitHub |
| Package management | `npm` (`package-lock.json`) |
| Linting & type checking | ESLint (`eslint-config-next`) and TypeScript (`tsc`) |
| Schema management | Prisma CLI (`npx prisma generate`, `prisma7.config.ts`) |
| API specification | OpenAPI 3.0.3 (`docs/openapi.yaml`) |
| Diagrams & wireframes | Exported PNG images stored in `docs/diagrams/` and `docs/screens/` |

## 4.3 Hardware and Software Requirements

**Development machine**

- Modern laptop or desktop with at least 8 GB RAM
- Node.js 20+ and `npm`
- Git and a modern web browser
- Network access to a PostgreSQL instance (e.g., Neon) and optionally Google Gemini API

**End users**

- Any desktop, tablet, or mobile device with a modern web browser (Chrome, Edge, Firefox, or Safari) and internet access
- No client-side installation required

## 4.4 Deployment Environment

| Component | Platform | Notes |
|---|---|---|
| Full-stack application (UI + API) | Vercel (or Node.js host) | Builds via `npm run build` (`next build`) and serves via `npm start` (`next start`) |
| Database | Neon (Managed PostgreSQL) | Pooled connection via `DATABASE_URL` over WebSocket/TLS; optional `DIRECT_URL` for Prisma CLI |

### Environment variables

All environment variable names are listed in `.env.example` (never commit real values):

```text
DATABASE_URL=
DIRECT_URL=
JWT_SECRET=
GEMINI_API_KEY=
```

### Deployment steps (from scratch)

1. Provision a Neon PostgreSQL database and obtain the pooled `DATABASE_URL` (and optional `DIRECT_URL`).
2. Configure `DATABASE_URL`, `DIRECT_URL`, a strong random `JWT_SECRET`, and (optionally) `GEMINI_API_KEY` in the hosting environment.
3. Install dependencies and generate the Prisma client:
   ```bash
   npm install
   npx prisma generate
   ```
4. Push or migrate the schema (`prisma/schema.prisma`) using `prisma7.config.ts`.
5. Build and start the Next.js application (`npm run build` followed by `npm start`).
6. Optionally trigger `POST /api/dev/seed` in a demonstration environment to populate sample Ahmedabad accounts and shifts.

For local development setup instructions, see the root [`README.md`](../README.md).
