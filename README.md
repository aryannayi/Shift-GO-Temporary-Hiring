# ShiftGo — AI-Assisted Temporary Workforce Platform

ShiftGo is an on-demand temporary hiring platform that connects local businesses with verified shift workers for short-term, hourly shifts. It combines PostgreSQL row-level atomic booking locks, automated emergency rescue outreach on cancellations, 6-digit OTP attendance verification, and human-approved Google Gemini AI shift drafting and candidate match explanations. The platform supports three role-based workspaces—Worker (`/worker`), Business (`/business`), and Admin (`/admin`)—backed by an immutable audit trail and simulated INR earnings tracking.

## Tech Stack

- **Framework:** Next.js 16.5 (App Router), React 19, TypeScript 5
- **Styling & UI:** Tailwind CSS v4, `@base-ui/react`, `lucide-react`, `framer-motion`
- **Database & ORM:** PostgreSQL (Neon Serverless via `@neondatabase/serverless` and `@prisma/adapter-neon`), Prisma 7 (`@prisma/client`)
- **Authentication & Validation:** HTTP-only JWT session cookies (`jose`), `bcryptjs`, `zod`
- **AI Integration:** Google Gemini (`@google/genai`, `gemini-2.5-flash`) with deterministic fallbacks

## Setup & Run Instructions

### Prerequisites

- Node.js 20+ and `npm`
- A PostgreSQL database (such as [Neon](https://neon.tech))
- Optional: A Google Gemini API key (if omitted, ShiftGo automatically uses deterministic fallback templates for shift descriptions and match explanations)

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and fill in your own values:

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Required and optional variables in `.env`:

- `DATABASE_URL` — Pooled PostgreSQL connection string used at runtime
- `DIRECT_URL` — Optional direct PostgreSQL connection string for Prisma CLI
- `JWT_SECRET` — Secret key for signing `shiftgo_token` JWT session cookies
- `GEMINI_API_KEY` — Optional Google Gemini API key for AI shift drafting and match explanations

### 3. Generate the Prisma client and sync the schema

```bash
npx prisma generate
```

Ensure your database schema is pushed/migrated (e.g., `npx prisma db push --config prisma7.config.ts` if setting up a fresh database).

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 5. Optional: Load demo data

Once the server is running, you can seed sample Ahmedabad businesses, workers, an admin account, and open shifts by sending a `POST` request to `/api/dev/seed` (or using the demo seed button on the home page).

## API Specification

The REST API is documented in [docs/openapi.yaml](docs/openapi.yaml).
