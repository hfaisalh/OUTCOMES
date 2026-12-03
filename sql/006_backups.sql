-- 006_backups.sql
-- What it does: a table of whole-organisation backups (DECISIONS 470): one row for each backup, holding everything the organisation had at that moment.
-- Who runs it: scripts/db-init.mjs. Safe to run again.
-- A backup is taken every night by the scheduled job and whenever an administrator presses Back up now. Older ones are removed as new ones arrive.

CREATE TABLE IF NOT EXISTS backups (
  id    bigserial PRIMARY KEY,
  org   text NOT NULL,
  at    timestamptz NOT NULL,
  kind  text NOT NULL,              -- 'auto' (the nightly one) or 'manual' (a person pressed the button)
  made_by text NOT NULL,            -- who asked for it, a display name, or Nightly backup for the scheduled job
  bytes integer NOT NULL,           -- its size
  gifts integer NOT NULL,           -- how many gifts it holds, so a person can tell backups apart
  data  jsonb NOT NULL              -- the setup and every row of every table, in the shape scripts/db-restore-all.mjs reads
);
CREATE INDEX IF NOT EXISTS backups_org_at ON backups (org, at DESC);
