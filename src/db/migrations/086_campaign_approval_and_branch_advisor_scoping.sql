-- Migration: 086_campaign_approval_and_branch_advisor_scoping.sql
-- 1. Campaign Add-on Director Approval Gate:
--    New campaigns start as pending_approval (DRAFT / inactive) and only become ACTIVE
--    once checked and approved by Director in Approvals & Audit Trail.
-- 2. Branch-Wise Advisor & Cashier Invoice Queue Scoping:
--    Adds branch_id & branch_name to advisor_invoice_queue, backfills existing rows,
--    and seeds branch-wise advisor & cashier accounts for all 28 branches cleanly.

-- ─── PART 1: CAMPAIGN DIRECTOR APPROVAL COLUMNS ────────────────────────────────
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS approval_status VARCHAR(32) NOT NULL DEFAULT 'pending_approval';
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS approved_by VARCHAR(100);
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

-- Backfill pre-existing ACTIVE campaigns so live promotions continue uninterrupted
UPDATE campaigns
SET approval_status = 'approved',
    approved_by = COALESCE(activated_by, created_by, 'director'),
    approved_at = COALESCE(updated_at, NOW())
WHERE status = 'ACTIVE' AND (approval_status IS NULL OR approval_status = 'pending_approval');

CREATE INDEX IF NOT EXISTS idx_campaigns_approval_status
ON campaigns (tenant_id, approval_status, status);

-- ─── PART 2: ADVISOR INVOICE QUEUE BRANCH SCOPING ─────────────────────────────
ALTER TABLE advisor_invoice_queue ADD COLUMN IF NOT EXISTS branch_id INTEGER;
ALTER TABLE advisor_invoice_queue ADD COLUMN IF NOT EXISTS branch_name VARCHAR(255);

-- Backfill branch_id from uploader user record, defaulting safely to branch 1 if unknown
UPDATE advisor_invoice_queue q
SET branch_id = COALESCE(
      q.branch_id,
      (SELECT u.branch_id FROM users u
       WHERE (u.id = q.uploaded_by_user_id OR u.user_id = q.uploaded_by_user_id OR LOWER(u.username) = LOWER(q.uploaded_by_username))
         AND u.branch_id IS NOT NULL
       LIMIT 1),
      1
    )
WHERE q.branch_id IS NULL;

UPDATE advisor_invoice_queue q
SET branch_name = b.branch_name
FROM branches b
WHERE q.branch_id = COALESCE(b.branch_id, b.id)
  AND q.branch_name IS NULL;

CREATE INDEX IF NOT EXISTS idx_advisor_queue_tenant_branch_status
ON advisor_invoice_queue (tenant_id, branch_id, status, created_at DESC);

-- ─── PART 3: SEED BRANCH-WISE ADVISOR & CASHIER LOGINS FOR ALL 28 BRANCHES ───
DO $$
DECLARE
  v_seq_id TEXT;
  v_seq_uid TEXT;
  b_rec RECORD;
  v_slug TEXT;
  v_adv_username TEXT;
  v_cash_username TEXT;
  v_adv_hash TEXT := '$2a$10$QG5b9rY/Onnpkd/A7E6wbum43G6EBSj2qBUmJbLtEJJdP5wbM52yO'; -- advisor123
  v_cash_hash TEXT := '$2a$10$pBB9I12KZwp51dYssAUwyew9bnMcQrWiBT0.dhRZCc6kPzbm9P/pO'; -- Cashier@123
BEGIN
  -- Safely advance users serial sequence past any manually inserted IDs (e.g. id=99)
  v_seq_id := pg_get_serial_sequence('users', 'id');
  IF v_seq_id IS NOT NULL THEN
    PERFORM setval(v_seq_id, GREATEST(COALESCE((SELECT MAX(COALESCE(id, user_id)) FROM users), 1), 1));
  END IF;

  v_seq_uid := pg_get_serial_sequence('users', 'user_id');
  IF v_seq_uid IS NOT NULL THEN
    PERFORM setval(v_seq_uid, GREATEST(COALESCE((SELECT MAX(COALESCE(user_id, id)) FROM users), 1), 1));
  END IF;

  FOR b_rec IN
    SELECT
      COALESCE(branch_id, id) AS bid,
      COALESCE(branch_name, name) AS bname
    FROM branches
    WHERE tenant_id = 'bellad_and_company'
    ORDER BY COALESCE(branch_id, id) ASC
  LOOP
    v_slug := TRIM(BOTH '_' FROM regexp_replace(LOWER(TRIM(b_rec.bname)), '[^a-z0-9]+', '_', 'g'));
    IF v_slug = '' OR v_slug IS NULL THEN
      v_slug := 'branch_' || b_rec.bid;
    END IF;

    v_adv_username := 'advisor_' || v_slug;
    v_cash_username := 'cashier_' || v_slug;

    -- Create branch-specific Advisor user if no advisor already owns this exact username
    IF NOT EXISTS (SELECT 1 FROM users WHERE LOWER(username) = LOWER(v_adv_username)) THEN
      INSERT INTO users (username, password_hash, role, branch_id, tenant_id)
      VALUES (v_adv_username, v_adv_hash, 'advisor', b_rec.bid, 'bellad_and_company');
    END IF;

    -- Create branch-specific Cashier user if no cashier already owns this exact username
    IF NOT EXISTS (SELECT 1 FROM users WHERE LOWER(username) = LOWER(v_cash_username)) THEN
      INSERT INTO users (username, password_hash, role, branch_id, tenant_id)
      VALUES (v_cash_username, v_cash_hash, 'cashier', b_rec.bid, 'bellad_and_company');
    END IF;
  END LOOP;
END $$;
