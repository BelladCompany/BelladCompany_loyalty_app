-- Migration 051: Seed and Support Director & Executive Management Persona
-- Allows top executive management (Director Agastya Bellad & Board) to log in and oversee all dynamic loyalty records

-- Ensure 'director' and 'management' are valid roles or expand check constraint if applicable
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE table_name = 'users' AND constraint_name = 'users_role_check'
  ) THEN
    ALTER TABLE users DROP CONSTRAINT users_role_check;
  END IF;
END $$;

-- Seed director & agstya safely regardless of single-column vs composite unique constraint on users
DO $$
DECLARE
  v_branch_id INTEGER;
BEGIN
  SELECT id INTO v_branch_id FROM branches LIMIT 1;

  IF EXISTS (SELECT 1 FROM users WHERE LOWER(username) = 'director') THEN
    UPDATE users
    SET password_hash = '$2a$10$vKCJPAiahRiL8.0l9XbB6.lKtmRq6NsoNxeos2XV8XURoKGV.3WDK',
        role = 'director',
        tenant_id = 'bellad_and_company'
    WHERE LOWER(username) = 'director';
  ELSE
    INSERT INTO users (username, password_hash, role, branch_id, tenant_id)
    VALUES (
      'director',
      '$2a$10$vKCJPAiahRiL8.0l9XbB6.lKtmRq6NsoNxeos2XV8XURoKGV.3WDK',
      'director',
      v_branch_id,
      'bellad_and_company'
    );
  END IF;

  IF EXISTS (SELECT 1 FROM users WHERE LOWER(username) = 'agstya') THEN
    UPDATE users
    SET password_hash = '$2a$10$vKCJPAiahRiL8.0l9XbB6.lKtmRq6NsoNxeos2XV8XURoKGV.3WDK',
        role = 'director',
        tenant_id = 'bellad_and_company'
    WHERE LOWER(username) = 'agstya';
  ELSE
    INSERT INTO users (username, password_hash, role, branch_id, tenant_id)
    VALUES (
      'agstya',
      '$2a$10$vKCJPAiahRiL8.0l9XbB6.lKtmRq6NsoNxeos2XV8XURoKGV.3WDK',
      'director',
      v_branch_id,
      'bellad_and_company'
    );
  END IF;
END $$;

