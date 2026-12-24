# 12. GUI Design

## 12.1 Design Approach

ShiftGo's interface is built with Next.js App Router, Tailwind CSS v4, `@base-ui/react`, `lucide-react`, and `framer-motion`. All role workspaces share `DashboardShell` (`src/components/dashboard/DashboardShell.tsx`) for consistent navigation, notification badges, and feedback banners:

- **Role-isolated workspaces:** `/worker`, `/business`, and `/admin` each surface only the actions permitted for that role.
- **Explicit UI states:** Every screen handles loading spinners, empty states, inline validation errors, and confirmation/status banners rather than only the happy path.
- **Responsive layout:** Cards, filters, and tables reflow cleanly across mobile and desktop viewports.

## 12.2 Screen Map

| # | Screen | Route | Primary users |
|---|---|---|---|
| 12.3 | Landing & Demo Seeder | `/` | Guest, All |
| 12.4 | Login | `/login` | All |
| 12.5 | Registration | `/register` | Guest |
| 12.6 | Worker Dashboard | `/worker` | Worker |
| 12.7 | Business Dashboard | `/business` | Business |
| 12.8 | Admin Dashboard | `/admin` | Admin |

## 12.3 Landing & Demo Seeder (`/`)

![ShiftGo landing page](screens/01-landing.png)

**Users:** Guest and returning users. Introduces ShiftGo's core capabilities (atomic booking locks, emergency rescue, OTP check-in, Gemini AI drafting), provides quick navigation to `/login` and `/register`, and includes a one-click demo seeder (`POST /api/dev/seed`) with loading and seeded-credentials states.

## 12.4 Login (`/login`)

![ShiftGo login screen](screens/02-login.png)

**Users:** Worker, Business, Admin. Provides phone/email (`identifier`) and `password` inputs, one-click demo credential autofill buttons, inline error banners for invalid credentials or `?error=suspended`, and loading state during `POST /api/auth/login`.

## 12.5 Registration (`/register`)

![ShiftGo registration screen](screens/03-register.png)

**Users:** New Workers and Businesses. Switches dynamically between `WORKER` fields (skills multi-select, preferred area, bio) and `BUSINESS` fields (business name, type, area, address, optional GST/registration number), showing field-level Zod validation errors and duplicate-account (`409`) messages for `POST /api/auth/register`.

## 12.6 Worker Dashboard (`/worker`)

![ShiftGo worker dashboard](screens/04-worker-dashboard.png)

**Users:** Worker (`GET /api/dashboard/summary`, `GET /api/shifts`, `GET /api/worker/offers`). Displays KPI summary cards, shift discovery with area/skill/keyword filters and 0–100 match scores, pending offers (including urgent `RESCUE_ACTIVE` offers with countdowns), active bookings with 6-digit OTP check-in / extra-hours approval / check-out / cancel actions, and simulated INR earnings history. Includes empty-filter states, loading skeletons, and inline error/success banners.

## 12.7 Business Dashboard (`/business`)

![ShiftGo business dashboard](screens/05-business-dashboard.png)

**Users:** Business (`GET /api/dashboard/summary`, `POST /api/ai/job-description`, `POST /api/shifts`, `POST /api/shifts/[id]/offers`). Shows verification status banner (`PENDING` businesses see a notice blocking shift creation), an AI-assisted "Post Shift" form with editable Gemini draft output, owned shifts list, ranked applicants with match explanations and "Send Offer" controls, active bookings with check-in OTPs and extra-hours proposal, and rescue-active alerts.

## 12.8 Admin Dashboard (`/admin`)

![ShiftGo admin dashboard](screens/06-admin-dashboard.png)

**Users:** Admin (`GET /api/admin/overview`, `PATCH /api/admin/businesses/[id]/verify`). Displays pending business verification queue with Verify/Reject buttons, all businesses table with search/filter, active and `RESCUE_ACTIVE` shifts monitor, and the recent 30 `AuditLog` entries, handling empty queues and action confirmation feedback.
