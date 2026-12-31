# ClinicFlow — Full-Stack Next.js Clinic CRM & Follow-up Automation Platform

**ClinicFlow** (`کلینیک‌فلو`) is a complete full-stack multi-tenant Clinic CRM & Follow-up Automation Platform built with **Next.js App Router, TypeScript, Tailwind CSS v4, shadcn/ui-style Radix primitives, Zustand, Recharts, TanStack Table, React Hook Form + Zod, and a persistent SQLite backend (`node:sqlite`)** running directly inside Next.js API Route Handlers.

---

## Features Implemented

- **Centralized Theme System (`src/config/theme.css`)**: Single OKLCH CSS Custom Properties source of truth for Light, Dark, System, chart colors, semantic status colors, clinic sidebar, and distinct Super Admin platform shell.
- **RTL-First Bilingual UI**: Defaults to Persian (`lang="fa"`, `dir="rtl"`, Jalali dates, Vazirmatn font) with live switching to English (`lang="en"`, `dir="ltr"`, Gregorian dates, IBM Plex Sans font).
- **Persistent Next.js Backend (`node:sqlite`)**:
  - Auto-creates schema and seeds realistic Persian multi-tenant demo data on first request (`./data/clinicflow.db`).
  - Real `crypto.scryptSync` password hashing, timing-safe comparison, SHA-256 hashed DB sessions, and `HttpOnly`/`SameSite=Lax` cookies.
  - Enforced role & permission checks (`own`, `assigned`, `team`, `clinic_wide`) and read-only mode when subscriptions expire past grace period.
- **Server-Side Automation Engine**: Evaluates active rules (`patient_created`, `service_completed`, `appointment_booked`, `appointment_cancelled`, `appointment_no_show`, `follow_up_completed`) with AND/OR condition groups, idempotency keys preventing duplicate execution, ordered action chains, failure logging, and retry endpoint.
- **Complete Route Structure**:
  - Landing (`/`), Auth (`/login`, `/register`, `/verify`, `/forgot-password`, `/reset-password`)
  - Onboarding (`/onboarding/[step]` — 9 guided steps with Clinic-Type presets & skip/resume)
  - Role-Based Dashboard (`/app/dashboard`) with clickable KPIs, Recharts trends, overdue queues, and setup checklist
  - Patients (`/app/patients`, `/new`, `/[id]` — 7 tabs + duplicate phone warning + CSV export)
  - Appointments (`/app/appointments`, `/calendar` Day/Week/Month, `/[id]` — conflict detection & reschedule activity history)
  - Visits & Service Records (`/app/visits`, `/new` Quick/Full with custom fields, `/[id]` clinical approval)
  - Services Catalog (`/app/services`, `/categories`, `/new`, `/[id]`, `/custom-fields`)
  - Follow-ups (`/app/follow-ups`, `/my-tasks`, `/today`, `/overdue`, `/[id]` — List + Kanban toggle + separated Status vs Outcome)
  - Automation (`/app/automation`, `/new` step builder, `/[id]`, `/history` with retry)
  - Communications (`/app/communications`, `/templates`, `/history`, `/providers` sandbox)
  - Notifications (`/app/notifications`)
  - Excel / CSV Import Wizard (`/app/import` 8-step real client-side parser with error report CSV download & zero auto-SMS, `/history`)
  - Reports (`/app/reports` — zero fabricated clinic revenue)
  - Staff, Invitations, Roles Matrix & Audit Logs (`/app/staff`, `/invitations`, `/roles`, `/new`, `/[id]`, `/audit-logs`)
  - Clinic Settings (`/app/settings/[section]`) — zero branch management in MVP
  - Subscription & Billing (`/app/subscription/[tab]`) — simulated online checkout & manual bank transfer review
  - Super Admin Platform Console (`/platform/dashboard`, `/clinics`, `/clinics/[id]`, `/users`, `/plans`, `/subscriptions`, `/payments`, `/settings`)

## Demo Accounts (Password: `ClinicFlow@1404`)

| Role | Email |
|---|---|
| Clinic Owner | `owner@labkhand.ir` |
| Clinic Admin | `manager@labkhand.ir` |
| Doctor / Specialist | `doctor@labkhand.ir` |
| Receptionist / Follow-up | `reception@labkhand.ir` |
| Super Admin | `admin@clinicflow.ir` |

## Getting Started

```bash
npm install
npm run dev
```

Open http://localhost:3000 (Requires Node.js >= 22.5; tested on Node.js v24.18.0 with built-in `node:sqlite`).

## Deferred / Sandbox-Only Features

- Real SMS gateway HTTP dispatch (runs in Sandbox simulation mode with masked placeholder keys).
- Real payment gateway / banking verification (runs in simulation + manual approval workflow).
- Multi-branch management, patient portal, external calendar sync, webhooks, email/WhatsApp channels.

See [docs/DRF_INTEGRATION.md](docs/DRF_INTEGRATION.md) for future Django REST Framework migration notes.
