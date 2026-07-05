# Sprint 8 Plan — Guest Experience Essentials

> **Goal:** Turn the invitation into a complete, self-service digital wedding invite — guests can navigate to the venue, add the event to their calendar, count down to the day, read the FAQ, and see the DuitNow (e-angpao) QR — all managed by the couple from admin with zero code changes.
> **Date started:** 2026-07-05
> **Scope:** Frontend + Backend + one DB migration + Supabase Storage bucket.
> **Primary success metric:** A guest who receives only the link can find the venue, add the date to their phone, and understand the event without asking the couple a single question.

---

## Motivation

Post Sprint 7 the guest page looks like an invitation but is still **informational only**. Guests still have to copy the address into their own maps app, manually add the date to their calendar, and message the couple to ask about dress code / parking / angpao. Sprint 8 closes those gaps with self-service sections — and, per the project's guiding principle, **everything the guest sees stays editable from admin, no hardcoding**.

The features in this sprint are deliberately grouped because they are all *additive* to the guest page and DB — they do not touch the existing RSVP registration flow, which keeps the sprint low-risk. Features that require reworking the RSVP flow (decline tracking, analytics) are deferred to Sprint 9. Localization is deferred to Sprint 10 (see bottom).

---

## Guiding Principle: Presence = Visibility

To honour "no hardcode changes" without building a full drag-and-drop block system yet, each new section **auto-appears on the guest page only when its data exists**:

| Section | Shows when |
|---------|-----------|
| Venue map + directions | `venue_lat` **and** `venue_lng` are set |
| Add-to-calendar | `event_date` is set (start time optional but recommended) |
| Countdown | `event_date` is set and is in the future |
| DuitNow e-angpao | `duitnow_qr_url` is set |
| FAQ | at least one visible FAQ row exists |
| "X coming so far" | `show_going_count` is true |

This gives the couple full control (fill it in → it appears; clear it → it disappears) with no per-section toggle sprawl. The one exception is the "coming so far" counter, which always has data, so it gets an explicit boolean toggle.

---

## Data Model Changes

### Migration `006_sprint8_guest_features.sql`

**Extend `invitation_content`** (all nullable, additive — no existing column changes):

| Column | Type | Purpose |
|--------|------|---------|
| `venue_lat` | double precision | Map embed + directions destination (set by the venue picker, not typed by hand) |
| `venue_lng` | double precision | Map embed + directions destination (set by the venue picker) |
| `venue_place_id` | text | Google Place ID from the picker — enables a more accurate map embed |
| `event_start_time` | time | Structured start for calendar + countdown (existing free-text `event_time` stays for display). **Seed default: `10:00`** |
| `event_end_time` | time | Calendar event end (optional; default start + 3h if null → e.g. `13:00`) |

> **Venue coordinates are captured via a Google Places picker in admin (see T7), not manual entry.** When the couple searches and selects their venue, the picker auto-fills `venue_name`, `venue_address`, `venue_lat`, `venue_lng`, and `venue_place_id` in one action. Manual lat/lng entry is no longer part of the flow.
| `duitnow_qr_url` | text | Uploaded DuitNow QR image URL |
| `angpao_note` | text | Optional message shown with the QR (e.g. account name / blessing) |
| `show_going_count` | boolean, default false | Toggle for the "X coming so far" counter |

**New table `faqs`:**

| Column | Type |
|--------|------|
| `id` | uuid PK, default `gen_random_uuid()` |
| `question` | text, not null |
| `answer` | text, not null |
| `sort_order` | integer, not null, default 0 |
| `is_visible` | boolean, not null, default true |
| `created_at` | timestamptz, default `now()` |

**RLS:** anon role gets `SELECT` on `faqs` where `is_visible = true`; full CRUD stays behind the service role (backend admin routes only), matching the existing pattern in `004_rls_policies.sql`.

### Supabase Storage

- Create a **public-read** bucket `invitation-assets`.
- Uploads happen **only** through the backend using the service role key (frontend never touches Supabase directly — preserves the "zero Supabase dependency in the browser" convention from PROJECT_BRIEF §6).
- Files stored under `duitnow/<timestamp>-<filename>`; this bucket is reused for hero image upload in a future sprint (backlog item B).

### Google Maps Platform (new external dependency)

Introduced by the admin venue picker (T7):
- Create a **Google Maps Platform** project, enable **Maps JavaScript API** + **Places API**, and generate a **browser API key**.
- **Restrict the key** by HTTP referrer (the deployed frontend origin + localhost for dev) and to only those two APIs.
- Expose it to the frontend as `VITE_GOOGLE_MAPS_API_KEY` (client-side key, safe to ship when referrer-restricted). Add to `.env.local.example`.
- Cost: covered by Google's standing $200/month free credit — effectively free at wedding-site volume. **Billing must be enabled on the Google Cloud project** for Places to work, even within the free tier.
- The **guest-facing map display stays keyless** (see T2) — only the admin picker consumes the key. If billing/key setup is blocked, T2 still works from stored coordinates; only the T7 picker is affected.

---

## Backend Changes

**Files:** `Backend/src/routes/public.js`, `Backend/src/routes/admin.js`, new `Backend/src/routes/upload.js` (or add to admin), `Backend/src/lib/supabase.js` (storage helper).

### Public endpoints
- **Extend `GET /api/invitation`** to also return: the new `invitation_content` columns, a `faqs` array (visible only, ordered by `sort_order`), and `going_count` (integer — total rows in `rsvp_guests`) **only when `show_going_count` is true** (otherwise omit/null so the browser never receives it when hidden).

### Admin endpoints
- **Extend `PUT /api/admin/invitation`** to accept and persist the new fields (`venue_lat`, `venue_lng`, `event_start_time`, `event_end_time`, `duitnow_qr_url`, `angpao_note`, `show_going_count`). Validate lat ∈ [-90,90], lng ∈ [-180,180]; coerce empty strings to `null`.
- **FAQ CRUD:**
  - `GET /api/admin/faqs` — all FAQs incl. hidden, ordered by `sort_order`.
  - `POST /api/admin/faqs` — `{ question, answer }`, appends at end (`sort_order = max+1`).
  - `PUT /api/admin/faqs/:id` — update `question`, `answer`, `is_visible`, `sort_order`.
  - `DELETE /api/admin/faqs/:id`.
- **`POST /api/admin/upload`** — accepts a single image (multipart, `multer` memory storage; add dependency), validates MIME (`image/png|jpeg|webp`) and size (≤ 5 MB), uploads to `invitation-assets` via service role, returns `{ url }`. Reusable for hero image later.

---

## Frontend Changes

Add `src/lib/api.ts` types + methods for: extended `InvitationContent`, `Faq`, `getFaqs`/`createFaq`/`updateFaq`/`deleteFaq`, and `uploadImage(file)`.

### New shadcn component
- Add `accordion` (`npx shadcn@latest add accordion`) for the FAQ section — it is not currently installed. No other new primitives needed.

### Task Breakdown

---

### T1 — Countdown Timer (guest)
**Files:** new `src/components/guest/CountdownTimer.tsx`, `src/pages/GuestPage.tsx`

- Compute target datetime from `event_date` + `event_start_time` (fallback `00:00`) in `Asia/Kuala_Lumpur`.
- Render four units: Days / Hours / Minutes / Seconds, ticking every second (`setInterval`, cleared on unmount).
- When the target has passed: show a warm message instead ("The big day is here! 💍" / "We're married!") — do not show negative numbers.
- Placed directly under the hero.

**Success criteria:** counts down accurately, no timezone off-by-one, no negative values, cleans up its interval, respects `prefers-reduced-motion` (no flashy transitions).

---

### T2 — Venue Map + 3-Way Directions (guest)
**Files:** new `src/components/guest/VenueMap.tsx`, `src/pages/GuestPage.tsx`

- **Embedded map:** keyless Google embed iframe — `https://www.google.com/maps?q=<lat>,<lng>&z=16&output=embed` (no Maps API key required). Lazy-load (`loading="lazy"`), rounded corners, responsive aspect ratio, inside a shadcn `Card`.
- **Three directions buttons** (open in new tab, destination = coordinates):
  - Google Maps — `https://www.google.com/maps/dir/?api=1&destination=<lat>,<lng>`
  - Waze — `https://waze.com/ul?ll=<lat>,<lng>&navigate=yes`
  - Apple Maps — `https://maps.apple.com/?daddr=<lat>,<lng>`
- Buttons use existing shadcn `Button` (variant `outline`), each with a small icon; stack vertically on mobile, row on `sm:`.
- Section only renders when both coordinates are present.

**Success criteria:** map centers on the venue; each button opens the correct app/site with the venue pre-filled on both mobile and desktop; no console errors; no API key committed.

---

### T3 — Add-to-Calendar (guest)
**Files:** new `src/components/guest/AddToCalendar.tsx`, small helper `src/lib/calendar.ts`

- Two options in a small popover/menu (or two buttons): **Google Calendar** and **Apple / .ics**.
  - Google: build `https://calendar.google.com/calendar/render?action=TEMPLATE&text=<couple_names>&dates=<start>/<end>&location=<venue_name, venue_address>&details=...` (UTC-formatted `YYYYMMDDTHHMMSSZ`).
  - Apple/Outlook/others: generate an `.ics` string client-side and download as a Blob (`text/calendar`). Include `SUMMARY`, `DTSTART`, `DTEND`, `LOCATION`, `DESCRIPTION`, `UID`.
- Start = `event_date` + `event_start_time`; end = `event_end_time` or start + 3h.
- Times computed in `Asia/Kuala_Lumpur` and converted to UTC correctly.

**Success criteria:** Google link opens a prefilled event; downloaded `.ics` imports cleanly into Apple Calendar with correct date/time/venue; no off-by-one across the KL→UTC boundary.

---

### T4 — DuitNow e-Angpao Section (guest + admin)
**Files:** new `src/components/guest/EAngpaoSection.tsx`, admin upload UI in `EditInvitationPanel.tsx`, new reusable `src/components/admin/ImageUpload.tsx`

- **Guest:** if `duitnow_qr_url` is set, show a section titled "Send Your Blessing" (or similar) with the QR image (centered, sensible max width so it stays scannable), the optional `angpao_note` below it, and a short helper line ("Scan with any Malaysian banking app via DuitNow").
- **Admin:** `ImageUpload` component — file picker → calls `api.uploadImage(file)` → stores returned URL in `duitnow_qr_url`; shows a live preview; allows replace/remove. Plus a text field for `angpao_note`.

**Success criteria:** couple uploads a QR from their phone in admin; it appears on the guest page; image is large/clear enough to scan; removing it hides the section.

---

### T5 — FAQ Accordion (guest + admin)
**Files:** new `src/components/guest/FaqSection.tsx`, new `src/components/admin/FaqPanel.tsx`, new tab in `AdminDashboard.tsx`

- **Guest:** shadcn `Accordion` (collapsible), one item per visible FAQ ordered by `sort_order`. Section only renders if ≥1 visible FAQ.
- **Admin:** a new "FAQ" tab — list of FAQs with add / edit / delete / show-hide toggle, and reordering (up/down buttons are acceptable for v1; drag-and-drop is a nice-to-have, not required).
- **Seed suggested starter FAQs** (couple can edit/delete): Dress code, Parking, Children welcome?, Gift / angpao guidance, Arrival time, Contact person. Seed these as `is_visible = false` examples in the migration, or provide them as one-click "add suggested question" buttons in the admin panel — implementer's choice; document which was chosen in `progress.md`.

**Success criteria:** couple can create/edit/hide/reorder FAQs from admin with no code change; guest sees only visible ones, collapsed by default, expandable one at a time; accessible via keyboard (accordion is ARIA-correct out of the box).

---

### T6 — "X Coming So Far" Counter (guest + admin)
**Files:** `src/components/guest/RsvpSection.tsx` (or a small `GoingCounter.tsx`), `EditInvitationPanel.tsx`

- **Guest:** when `show_going_count` is true, display "🎉 {going_count} guests are coming so far" near the RSVP section. Read `going_count` from the invitation payload (T-backend). Handle 0 gracefully ("Be the first to RSVP!").
- **Admin:** a simple on/off switch in `EditInvitationPanel` bound to `show_going_count`.

**Success criteria:** number matches total registered guests; toggling off in admin removes it from the guest page **and** the payload (not just hidden with CSS).

---

### T7 — Admin: Extend Edit Invitation Panel
**Files:** `src/components/admin/EditInvitationPanel.tsx`

Add inputs for the new fields, grouped sensibly:
- **Location group — Google Places venue picker** (new `src/components/admin/VenuePicker.tsx`): a search box backed by Google Places Autocomplete. The couple types their venue name; on selecting a result, auto-fill and persist `venue_name`, `venue_address`, `venue_lat`, `venue_lng`, `venue_place_id`. Show a small confirmation map/preview of the selected spot and the resolved address so they can verify it's the right place. `venue_name`/`venue_address` remain editable text afterwards (couple may want a friendlier display name than Google's). Load the Maps JS + Places script once, lazily, using `VITE_GOOGLE_MAPS_API_KEY`. If the key is missing, fall back gracefully to the plain venue name/address text fields (no picker) so admin never hard-crashes.
- **Time group:** `event_start_time`, `event_end_time` (native `time` inputs) alongside existing date/free-text time.
- **e-Angpao group:** `ImageUpload` for DuitNow QR + `angpao_note`.
- **Options group:** `show_going_count` switch.

**Success criteria:** all fields load, edit, and persist; responsive at 375px (follow the `flex-col sm:flex-row` pattern from Sprint 7); saving shows the existing success toast.

---

## Priority Order (within Sprint 8)

| Priority | Task | Impact | Effort | Notes |
|----------|------|--------|--------|-------|
| P0 | DB migration 006 + API extensions | Unblocks everything | Medium | Do first |
| P0 | T1 — Countdown | High delight, no new infra | Low | Pure additive |
| P0 | T2 — Venue map + directions | Highest practical value for guests | Medium | Keyless embed = no API cost |
| P0 | T3 — Add-to-calendar | High practical value | Medium | Watch KL→UTC conversion |
| P1 | T5 — FAQ | Removes couple's repetitive Q&A | Medium | Needs `accordion` + new tab |
| P1 | T7 — Admin edit panel extensions | Required to manage the above | Medium | |
| P2 | T4 — DuitNow e-angpao | High local relevance | Medium-High | **Introduces Storage + upload — the riskiest infra piece** |
| P3 | T6 — "X coming so far" | Nice social proof | Low | Smallest task |

**If the sprint runs long:** T4 (e-angpao) is the natural cut line because it introduces Supabase Storage + multipart upload — the only genuinely new infrastructure. As an interim, the couple could paste a QR *image URL* (reusing the existing URL-field pattern) and full upload lands early Sprint 9. Everything else (T1–T3, T5–T7) has no new infra and should hold together.

---

## Out of Scope (explicitly deferred)

**→ Sprint 9 — RSVP Intelligence**
- Guest **decline** flow ("Can't make it") — requires a status/response column on the RSVP data model.
- **Analytics dashboard**: attending vs declined, response rate, seats filled, per-family status. Depends on the decline data existing first.
- CSV export of RSVPs (pairs naturally with analytics).

**→ Sprint 10 — Localization & Accessibility**
- **English / Malay toggle** (default English). Deferred deliberately so we translate a *stable* string set once — after all Sprint 8/9 sections exist. Will cover: (a) UI chrome via an i18n library (e.g. `react-i18next`) with `en`/`ms` resource files, and (b) a decision on bilingual *content* fields (couple-entered text) — likely optional `_ms` columns or a JSON locale map.
- Full accessibility audit (focus order, contrast, screen-reader labels, reduced-motion coverage).

> **Decision point for the user:** if the invited guests need Malay from day one, promote Sprint 10 ahead of Sprint 9. Default assumption: guest experience (Sprint 8) → then whichever of RSVP intelligence / localization matters more once invites are near going out.

---

## Test Plan (QA)

Viewports: 375px, 390px, 768px, 1280px (per Sprint 7 convention).

- [ ] Countdown accurate & ticks; shows celebratory message once the date passes.
- [ ] Admin venue picker: searching a venue and selecting it fills name/address/coords/place_id; preview shows the right spot.
- [ ] Map centers on venue; Google / Waze / Apple buttons each open correct destination on iOS, Android, desktop.
- [ ] Google Calendar link prefilled correctly; `.ics` imports into Apple Calendar with correct KL time. **Reference event: 5 Sept 2026, 10:00 AM–1:00 PM Asia/Kuala_Lumpur** — verify no ±1 day / ±hours drift (KL is UTC+8, so `DTSTART` in UTC = `20260905T020000Z`).
- [ ] DuitNow QR uploads from admin, appears & is scannable on guest page; remove hides section.
- [ ] FAQ CRUD works from admin (add/edit/hide/reorder/delete); guest sees only visible, collapsed-by-default, keyboard-navigable.
- [ ] "X coming so far" matches DB count; admin toggle removes it from the payload.
- [ ] Sections correctly appear/disappear based on presence of data (map with no coords, no FAQ, etc.).
- [ ] No horizontal overflow at 375px; light + dark mode both readable.
- [ ] Frontend still has zero Supabase dependency (uploads go through backend).

**Edge cases:** date already in the past (countdown), venue picker with no result selected / picker used then venue name manually edited, missing `VITE_GOOGLE_MAPS_API_KEY` (admin falls back to plain text fields, no crash), very large QR image (>5 MB rejected with a clear error), FAQ with very long answer, `going_count = 0`.

---

## Definition of Done

- [ ] Migration 006 applied; `invitation-assets` bucket created and documented.
- [ ] All API changes implemented; frontend never calls Supabase directly.
- [ ] T1–T7 implemented and committed.
- [ ] `tsc --noEmit` passes; no Tailwind class errors.
- [ ] QA checklist above fully green across all four viewports.
- [ ] `docs/sprint-8/progress.md` updated with final status + which FAQ-seed approach was chosen.
- [ ] `PROJECT_BRIEF.md` §3 (schema/structure), §7 (current state), §8 (backlog — move items done, add Sprint 9/10 detail) updated.
