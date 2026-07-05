-- ============================================================
-- Sprint 8 — Guest Experience Essentials
-- Additive migration: new nullable columns on invitation_content,
-- new faqs table, RLS for faqs, and seed data.
-- Safe to re-run (IF NOT EXISTS / ON CONFLICT guards).
-- ============================================================

-- ------------------------------------------------------------
-- 1. Extend invitation_content (all additive, nullable)
-- ------------------------------------------------------------
ALTER TABLE invitation_content
  ADD COLUMN IF NOT EXISTS venue_lat         double precision,
  ADD COLUMN IF NOT EXISTS venue_lng         double precision,
  ADD COLUMN IF NOT EXISTS venue_place_id    text,
  ADD COLUMN IF NOT EXISTS event_start_time  time,
  ADD COLUMN IF NOT EXISTS event_end_time    time,
  ADD COLUMN IF NOT EXISTS duitnow_qr_url    text,
  ADD COLUMN IF NOT EXISTS angpao_note       text,
  ADD COLUMN IF NOT EXISTS show_going_count  boolean NOT NULL DEFAULT false;

-- Seed sensible defaults on the single existing row (id = 1).
-- Reference event: 5 Sept 2026, 10:00 AM start, 1:00 PM end (Asia/Kuala_Lumpur).
UPDATE invitation_content
SET event_start_time = COALESCE(event_start_time, '10:00'::time),
    event_end_time   = COALESCE(event_end_time,   '13:00'::time)
WHERE id = 1;

-- ------------------------------------------------------------
-- 2. faqs table
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS faqs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question    text NOT NULL,
  answer      text NOT NULL,
  sort_order  integer NOT NULL DEFAULT 0,
  is_visible  boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS faqs_sort_order_idx ON faqs (sort_order);

-- ------------------------------------------------------------
-- 3. RLS for faqs
--    anon: SELECT only where is_visible = true
--    authenticated (admin, via backend): full CRUD — matching the
--    explicit-policy pattern established in 004_rls_policies.sql.
-- ------------------------------------------------------------
ALTER TABLE faqs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "faqs_select_public" ON faqs;
CREATE POLICY "faqs_select_public"
  ON faqs FOR SELECT
  TO anon
  USING (is_visible = true);

DROP POLICY IF EXISTS "faqs_select_admin" ON faqs;
CREATE POLICY "faqs_select_admin"
  ON faqs FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "faqs_insert_admin" ON faqs;
CREATE POLICY "faqs_insert_admin"
  ON faqs FOR INSERT
  TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "faqs_update_admin" ON faqs;
CREATE POLICY "faqs_update_admin"
  ON faqs FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "faqs_delete_admin" ON faqs;
CREATE POLICY "faqs_delete_admin"
  ON faqs FOR DELETE
  TO authenticated
  USING (true);

-- ------------------------------------------------------------
-- 4. Seed suggested starter FAQs (hidden by default).
--    Approach chosen: seed as is_visible = false examples so the
--    couple can flip them visible/edit/delete from the admin panel.
--    Guarded so re-running the migration does not duplicate them.
-- ------------------------------------------------------------
INSERT INTO faqs (question, answer, sort_order, is_visible)
SELECT * FROM (VALUES
  ('What is the dress code?', 'We would love to see you in formal / traditional attire. (Edit this answer to suit your event.)', 1, false),
  ('Is parking available?', 'Yes — parking is available at the venue. (Add details such as valet, nearby lots, or overflow parking.)', 2, false),
  ('Are children welcome?', 'Children are welcome to join us. (Update if your event is adults-only.)', 3, false),
  ('Any guidance on gifts / angpao?', 'Your presence is the greatest gift. If you wish to give a monetary blessing, a DuitNow QR is available on this page.', 4, false),
  ('What time should I arrive?', 'Please arrive 15–30 minutes before the start time so we can begin together. (Adjust as needed.)', 5, false),
  ('Who can I contact for questions?', 'For any questions, please reach out to the couple directly. (Add a contact name and number.)', 6, false)
) AS seed(question, answer, sort_order, is_visible)
WHERE NOT EXISTS (SELECT 1 FROM faqs);

-- ------------------------------------------------------------
-- 5. Storage: invitation-assets bucket policies
--    NOTE: the bucket itself must be created manually in the Supabase
--    dashboard (Storage → New bucket), name "invitation-assets",
--    marked Public, with a 5 MB file size limit and MIME types
--    image/png, image/jpeg, image/webp — these settings are not
--    scriptable via plain SQL migrations.
--
--    Public buckets serve reads without a policy (via the public URL
--    endpoint), but writes to storage.objects still go through RLS as
--    the `authenticated` role (see decision log in docs/sprint-8/progress.md),
--    so explicit write policies are required.
-- ------------------------------------------------------------
DROP POLICY IF EXISTS "invitation_assets_insert_admin" ON storage.objects;
CREATE POLICY "invitation_assets_insert_admin"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'invitation-assets');

DROP POLICY IF EXISTS "invitation_assets_update_admin" ON storage.objects;
CREATE POLICY "invitation_assets_update_admin"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'invitation-assets')
  WITH CHECK (bucket_id = 'invitation-assets');

DROP POLICY IF EXISTS "invitation_assets_delete_admin" ON storage.objects;
CREATE POLICY "invitation_assets_delete_admin"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'invitation-assets');
