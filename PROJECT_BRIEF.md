# PROJECT_BRIEF.md — WeddingInvitation

> Single source of truth. Update this file at the end of every session.
> Last updated: 2026-07-05

---

## 1. Project Overview

A private wedding invitation web app. Guests view the invitation and RSVP using a secret invite key issued by the couple. Each key is scoped to a family group with a fixed seat limit. The couple manages everything from a password-protected admin dashboard.

**Live at:** `http://localhost:5173` (Docker dev) — not yet deployed to production.

---

## 2. Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Vite + React 19 (TypeScript / TSX) |
| Styling | Tailwind CSS v4 + shadcn/ui |
| API Client | `fetch`-based (`src/lib/api.ts`) |
| Backend API | Express.js (Node.js, port 8080) |
| Auth | Supabase Auth (proxied through backend) |
| Database | Supabase (PostgreSQL + RLS) + service role key |
| Containerization | Docker / Docker Compose |

**Docker-first:** No Node.js required on the host. All dev runs inside containers.

---

## 3. Repository Structure

```
WeddingInvitation/
├── compose.yaml
├── PROJECT_BRIEF.md          ← this file
├── README.md
├── docs/
│   ├── sprint-1/             plan.md, progress.md
│   ├── sprint-2/             plan.md, progress.md
│   ├── sprint-3/             plan.md, progress.md
│   ├── sprint-4/             plan.md, progress.md
│   ├── sprint-5/             plan.md, progress.md
│   ├── sprint-6/             plan.md, progress.md
│   ├── sprint-7/             plan.md, progress.md
│   └── sprint-8/             plan.md, progress.md
├── .env.local                ← not committed, see .env.local.example
├── .env.local.example
├── Backend/
│   ├── Dockerfile
│   ├── package.json
│   ├── src/
│   │   ├── index.js           ← Express entry (port 8080)
│   │   ├── lib/supabase.js    ← service-role Supabase client + Storage upload helper
│   │   ├── middleware/auth.js ← JWT Bearer auth middleware
│   │   └── routes/
│   │       ├── public.js      ← /api/invitation, /api/rsvp/*
│   │       ├── auth.js        ← /api/auth/*
│   │       └── admin.js       ← /api/admin/* (protected: keys, rsvps, invitation, faqs, upload)
│   └── supabase/
│       └── migrations/
│           ├── 001_create_invitation_content.sql
│           ├── 002_create_invite_keys.sql
│           ├── 003_create_rsvp_guests.sql
│           ├── 004_rls_policies.sql
│           ├── 005_seed_invitation_content.sql
│           └── 006_sprint8_guest_features.sql
└── Frontend/
    ├── Dockerfile
    ├── package.json
    ├── index.html              ← blocking script applies dark class before React mounts
    ├── components.json         ← shadcn/ui config (style: radix-maia, base: mauve, CSS vars)
    ├── tsconfig.json
    ├── tsconfig.app.json
    ├── tsconfig.node.json
    ├── vite.config.ts
    └── src/
        ├── App.tsx             ← routing (BrowserRouter)
        ├── main.tsx
        ├── index.css           ← Tailwind v4 + shadcn CSS variable theme tokens + gmp-place-autocomplete theming
        ├── vite-env.d.ts       ← Vite env type declarations
        ├── hooks/
        │   └── useTheme.ts     ← dark/light toggle, reads localStorage, toggles `dark` on <html>
        ├── lib/
        │   ├── api.ts          ← ALL backend calls go through here (typed)
        │   ├── keyUtils.ts     ← generateSecretKey() (now also in backend)
        │   ├── eventDateTime.ts ← KL (+08:00) event start/end helper
        │   └── calendar.ts     ← Google Calendar link + .ics builder
        ├── pages/
        │   ├── GuestPage.tsx
        │   ├── AdminLoginPage.tsx
        │   └── AdminDashboard.tsx
        └── components/
            ├── ProtectedRoute.tsx
            ├── ui/             ← shadcn/ui primitives (auto-generated, do not hand-edit)
            │   └── (button, input, label, card, badge, alert, alert-dialog,
            │      table, tabs, textarea, separator, sonner, accordion, switch)
            ├── admin/
            │   ├── InviteKeysPanel.tsx
            │   ├── RsvpsPanel.tsx
            │   ├── EditInvitationPanel.tsx
            │   ├── FaqPanel.tsx
            │   ├── ImageUpload.tsx
            │   └── VenuePicker.tsx      ← Google Places PlaceAutocompleteElement
            └── guest/
                ├── RsvpSection.tsx
                ├── CountdownTimer.tsx
                ├── VenueMap.tsx
                ├── AddToCalendar.tsx
                ├── EAngpaoSection.tsx
                ├── FaqSection.tsx
                └── GoingCounter.tsx
```

---

## 4. Database Schema

### `invitation_content` (single-row, id = 1)
| Column | Type |
|--------|------|
| id | smallint PK (always 1) |
| couple_names | text |
| event_date | date |
| event_time | text |
| venue_name | text |
| venue_address | text |
| story_blurb | text |
| hero_image_url | text |
| venue_lat | double precision (nullable) |
| venue_lng | double precision (nullable) |
| venue_place_id | text (nullable) |
| event_start_time | time (nullable; seed 10:00) |
| event_end_time | time (nullable; seed 13:00) |
| duitnow_qr_url | text (nullable) |
| angpao_note | text (nullable) |
| show_going_count | boolean (default false) |
| updated_at | timestamptz (auto) |

### `faqs`
| Column | Type |
|--------|------|
| id | uuid PK (default gen_random_uuid) |
| question | text NOT NULL |
| answer | text NOT NULL |
| sort_order | integer NOT NULL (default 0) |
| is_visible | boolean NOT NULL (default true) |
| created_at | timestamptz (default now) |

RLS: anon `SELECT` where `is_visible = true`; full CRUD via service role (backend admin routes).

### `invite_keys`
| Column | Type |
|--------|------|
| id | uuid PK |
| family_name | text |
| secret_key | text UNIQUE |
| seat_limit | smallint |
| seats_used | smallint |
| is_active | bool |
| created_at | timestamptz |

### `rsvp_guests`
| Column | Type |
|--------|------|
| id | uuid PK |
| invite_key_id | uuid FK → invite_keys |
| full_name | text |
| phone_number | text (+60XXXXXXXXX) |
| registered_at | timestamptz |

### RPC: `register_guests(p_invite_key_id uuid, p_guests jsonb)`
Atomic guest insert + seat counter increment. Raises `invalid_key` or `seats_exceeded` on failure. Callable by anon role.

---

## 5. Routes

| Path | Component | Auth |
|------|-----------|------|
| `/` | GuestPage | Public |
| `/admin/login` | AdminLoginPage | Public |
| `/admin` | AdminDashboard | Protected (Supabase session) |
| `*` | Redirect to `/` | — |

---

## 6. Key Conventions

- All backend calls go through `src/lib/api.ts` only — never `fetch` directly in components
- Frontend has zero Supabase dependency — no anon key exposed to the browser
- TypeScript strict mode enabled; all components in `.tsx`, all modules in `.ts`
- `@/*` path alias maps to `./src/*` — use for all internal imports when adding shadcn components
- Key generation happens server-side in `Backend/src/routes/admin.js`
- Functional components only — no class components
- Tailwind utility classes — no inline styles
- Phone validation regex: `^1[0-9]{8,9}$` (client-side display; server stores as `+60XXXXXXXXX`)
- Admin JWT stored in `localStorage` (`wedding_admin_token` + `wedding_admin_email`); cleared on logout or 401
- Admin account created once via Supabase dashboard → Authentication → Users
- Dark/light theme toggle on both guest page and admin dashboard; preference stored in `localStorage` (`wedding_theme`); `useTheme.ts` hook manages state; `index.html` blocking script prevents FOUC
- React 19: `ref` can be passed as a plain prop on function components — no `forwardRef` needed for new components

---

## 7. Current State (as of 2026-06-14)

All sprints complete and verified end-to-end.

| Sprint | Scope | Status |
|--------|-------|--------|
| Sprint 1 | DB schema + RLS, routing skeleton, page shells, Supabase Auth | ✅ Done |
| Sprint 2 | Invite key management UI, RSVP form (3-step with MY phone) | ✅ Done |
| Sprint 3 | Invitation content editor (CMS-lite) in admin dashboard | ✅ Done |
| Sprint 4 | Express backend API — frontend no longer calls Supabase directly | ✅ Done |
| Sprint 5 | TypeScript migration + `@` path alias — prerequisite for shadcn/ui | ✅ Done |
| Sprint 6 | shadcn/ui integration (all panels) + dark/light theme toggle | ✅ Done |
| Sprint 7 | UI modernisation + responsive design — hero redesign, mobile layout, admin panel polish | ✅ Done |
| Sprint 8 | Guest experience essentials — countdown, venue map + directions, add-to-calendar, DuitNow e-angpao, FAQ, going counter, admin venue picker | ✅ Done |

The app is fully functional locally. Not yet deployed to a public host.

**Sprint 8 key changes:**
- Migration `006_sprint8_guest_features.sql`: additive `invitation_content` columns + `faqs` table + RLS + hidden starter FAQ seeds
- Backend: extended `GET /api/invitation` (new fields, visible `faqs`, opt-in `going_count`); extended `PUT /api/admin/invitation`; FAQ CRUD (`/api/admin/faqs`); image upload (`POST /api/admin/upload` via `multer` → Supabase Storage `invitation-assets`)
- Guest sections auto-appear based on data presence: `CountdownTimer`, `VenueMap` (keyless embed + Google/Waze/Apple), `AddToCalendar` (Google link + `.ics`), `EAngpaoSection`, `FaqSection` (shadcn `accordion`), `GoingCounter`
- Shared KL-timezone helper `src/lib/eventDateTime.ts` + `src/lib/calendar.ts`
- Admin: `VenuePicker` (Google Places `PlaceAutocompleteElement`, graceful fallback to manual lat/lng), extended `EditInvitationPanel` (times, e-angpao, options), new FAQ tab + `FaqPanel`, reusable `ImageUpload`
- New shadcn primitives: `accordion`, `switch`
- Migration + Storage bucket + RLS applied and Playwright-tested end-to-end (countdown, calendar UTC conversion, venue map/directions, FAQ CRUD + guest accordion, DuitNow QR upload → Storage → guest render, going counter, Google Places autocomplete → auto-filled coords flowing through to map/calendar/directions). See `docs/sprint-8/progress.md` for full test log.
- Google Maps Platform key created (billing enabled, Maps JavaScript API + "Places API (New)", referrer + API restricted) and verified working end-to-end in the admin venue picker.
- `VenuePicker` migrated from the deprecated `google.maps.places.Autocomplete` class to the current `PlaceAutocompleteElement` widget (per Google's deprecation notice), which required enabling "Places API (New)" separately from the legacy "Places API".
- Dark mode fix: the `PlaceAutocompleteElement` widget (a real custom element/shadow DOM) follows OS `prefers-color-scheme` by default — re-themed via `--gmp-mat-color-*` custom property overrides + explicit `color-scheme` in `index.css` to match the site's manual light/dark toggle instead.

**Sprint 8 post-review fixes:**
- **React 19 upgrade:** `react`/`react-dom`/`@types/react`/`@types/react-dom` bumped 18.3.1 → `^19.2.7`. All deps (`radix-ui`, `next-themes`, `react-router-dom` v6) confirmed compatible; `Button` simplified to a plain function component (no longer needs `forwardRef` to pass DOM refs in React 19), which also fixed a "Function components cannot be given refs" console warning triggered by `asChild` usage inside `AlertDialogTrigger`.
- **Real "Maps failed to load" bug fixed:** previously assumed to be a React StrictMode double-invoke artifact, but was actually an intermittent race where a plain `<script src="...">` tag's `onload` fired before Google's async init finished attaching `google.maps.importLibrary`. Fixed by switching `VenuePicker`'s loader to Google's official inline bootstrap-loader snippet.
- **Search widget shape/hover theming:** wired additional `google.maps.CSSProperties` tokens (`--gmp-button-border-radius`, `--gmp-card-border-radius`, `--gmp-mat-color-neutral-container`) to the project's `--radius-lg`/`--accent` tokens so the venue search input matches shadcn's shape and hover colors (dropdown corner rounding has a known minor limitation — see `docs/sprint-8/progress.md`).

**Sprint 7 key changes:**
- Full-bleed hero with `bg-gradient-to-t` overlay; couple name (`font-light tracking-wide`) + formatted date rendered on top
- Human-readable date formatting (`Saturday, 5 September 2026`) via `Intl.DateTimeFormat('en-MY')` with KL timezone
- Decorative ✦ ornament + `space-y-10 py-16` generous spacing; RSVP wrapped in shadcn `Card`
- CSS `fadeInUp` entrance animations with staggered delays; respects `prefers-reduced-motion`
- RSVP attendee row stacks vertically on 375px (`flex-col sm:flex-row`)
- Google Fonts (Great Vibes, Playfair Display) trialled and removed — Figtree used throughout
- Admin: header email `hidden sm:inline`; `TabsList` full-width scrollable
- Admin Invite Keys panel: shadcn `Card`-based; inline form row on desktop
- Admin RSVPs panel: two stat cards in `grid grid-cols-2` (centered, short labels); family groups as individual `Card` components
- Admin Edit Invitation: two-column grid on desktop (`lg:grid-cols-2`); hero preview `max-h-96 object-contain`

---

## 8. Potential Enhancements (Future Sprints)

Rough priority order — none committed yet:

| # | Enhancement | Notes |
|---|-------------|-------|
| A | **Production deployment** | Deploy frontend (Vercel/Netlify) + backend (Railway/Render/Fly.io); point to live Supabase project |
| B | **Hero image upload** | Reuse the Sprint 8 `ImageUpload` + `/api/admin/upload` route (already generic) to replace the hero URL field with direct upload |
| C | **WhatsApp share button** | One-tap share of invite key + invitation link for each family row |
| D | **Sprint 9 — RSVP intelligence** | Guest decline flow ("Can't make it") + analytics dashboard (attending vs declined, response rate, seats filled) + CSV export |
| E | **Sprint 10 — Localization & accessibility** | EN/MS toggle (react-i18next) + bilingual content strategy + full a11y audit |
| F | **Multiple events** | Support more than one wedding event (e.g. nikah + reception) with separate RSVP flows |
| G | **Dietary / notes field** | Add optional dietary preference or notes field to RSVP form |
| H | **Email confirmation** | Send guest a confirmation email via Supabase Edge Function + Resend |

---

## 9. How to Resume in a New Session

1. Read this file (`PROJECT_BRIEF.md`) — sections 1–7 for context, section 8 for backlog
2. Run `docker compose up` to start the dev server
3. Pick an enhancement from section 8, create `docs/sprint-N/plan.md`, and build
