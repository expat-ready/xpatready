-- AUD-1c part 1 (map row 97, R1.97 tamper-evident audit chain; SA-11-4@4cfd3199, AG-13-42@a9a48286, NFR5-08; P-571 (1),
-- (3)): every audit line is hash-chained. Four columns on the trail (chain_key, seq, prev_hash, entry_hash), one unique
-- index, five functions, an insert trigger and a sealing trigger at commit, and AUD-1a's delete rule narrowed to Sample
-- chains and widened only for the seal (end of file); the lines already there are chained once, oldest first. Additive:
-- nothing dropped, no foreign key. Part 2 (the 30-minute checker job, its alert and metric, the integrity routes) reads
-- these columns; part 1's read-only verifier is api/src/platform/audit/chain/verify.ts.
--
-- The chain: one per firm (chain_key = the firm id), one for platform-wide lines (chain_key = 'platform'), and one per
-- demo workspace for its Sample lines (chain_key = 'sample:<workspace id>'). The Sample chain is exactly the set of lines
-- the demo reset may delete (AUD-1a's aud_event_no_change: the lines of the demo workspace or of a workspace id with no
-- row, whose firm is none or a Sample firm's; only the demo row is ever deleted, aud_event_workspace_guard, so a gone
-- workspace was a demo one or never existed), so a reset removes whole Sample chains and
-- never breaks a firm's or the platform's chain (P-571 (1)). The reset makes a new demo workspace row, so the next Sample
-- chain starts at seq 1 under its new key.
--
-- entry_hash = SHA-256(prev_hash || UTF-8(aud_event_canonical(line))); prev_hash is the chain head's entry_hash, 32 zero
-- bytes for a chain's first line. The canonical form is written twice, here and in api/src/platform/audit/canonical.ts,
-- and a shared test vector pins both (tests/check_aud1c_chain.ts): a JSON array in a fixed field order, starting with
-- the form's name 'xr-audit-chain/1'; the time in UTC to the microsecond; uuids in lower case; detail as JSON with every
-- object's keys sorted by their UTF-8 bytes and no spaces. SHA-256 is PostgreSQL's built-in sha256() (11 and later, on
-- RDS too): the row named pgcrypto's digest(), which gives the same bytes; built-in needs no extension (STANDARDS §1).
--
-- Order: columns (nullable); the functions; chain_key, seq and the hashes of the lines already there (aud_event_no_change
-- switched off for this step only, the owner's own migration, then on again); the unique index; the two triggers.
-- Down (by hand): put back AUD-1a's aud_event_no_change; drop the triggers aud_event_chain and aud_event_seal, the five
-- functions, the index and the four columns.

-- AlterTable
ALTER TABLE "audit_event" ADD COLUMN "chain_key" TEXT,
ADD COLUMN "seq" BIGINT,
ADD COLUMN "prev_hash" BYTEA,
ADD COLUMN "entry_hash" BYTEA;

-- detail as canonical JSON: object keys sorted by their UTF-8 bytes (COLLATE "C"), no spaces, strings as to_json writes
-- them, numbers as jsonb keeps them (canonical.ts writes a JavaScript number's exponent form out in full to match).
CREATE FUNCTION aud_event_canonical_json(j jsonb) RETURNS text
  LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE SET search_path = pg_catalog, public, pg_temp
  AS $fn$
DECLARE t text := jsonb_typeof(j); r text;
BEGIN
  IF j IS NULL OR t = 'null' THEN RETURN 'null'; END IF;
  IF t = 'object' THEN
    SELECT '{' || coalesce(string_agg(to_json(k)::text || ':' || aud_event_canonical_json(v), ',' ORDER BY k COLLATE "C"), '') || '}'
      INTO r FROM jsonb_each(j) AS e(k, v);
    RETURN r;
  ELSIF t = 'array' THEN
    SELECT '[' || coalesce(string_agg(aud_event_canonical_json(v), ',' ORDER BY i), '') || ']'
      INTO r FROM jsonb_array_elements(j) WITH ORDINALITY AS a(v, i);
    RETURN r;
  ELSIF t = 'string' THEN
    RETURN to_json(j #>> '{}')::text;
  END IF;
  RETURN j::text;   -- number or boolean
END $fn$;

-- One line's canonical form ('xr-audit-chain/1'). The field order is fixed; prev_hash and entry_hash are not in it.
CREATE FUNCTION aud_event_canonical(e "audit_event") RETURNS text
  LANGUAGE sql STABLE PARALLEL SAFE SET search_path = pg_catalog, public, pg_temp
  AS $fn$ SELECT '[' || concat_ws(',',
    '"xr-audit-chain/1"',
    coalesce(to_json(e."chain_key")::text, 'null'),
    coalesce(e."seq"::text, 'null'),
    coalesce(to_json(e."id"::text)::text, 'null'),
    coalesce(to_json(e."workspace_id"::text)::text, 'null'),
    coalesce(to_json(to_char(e."at" AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))::text, 'null'),
    coalesce(to_json(e."actor_type"::text)::text, 'null'),
    coalesce(to_json(e."actor")::text, 'null'),
    coalesce(to_json(e."action")::text, 'null'),
    coalesce(to_json(e."entity")::text, 'null'),
    coalesce(to_json(e."entity_key")::text, 'null'),
    coalesce(to_json(e."summary")::text, 'null'),
    aud_event_canonical_json(e."detail"),
    coalesce(to_json(e."combination_id"::text)::text, 'null'),
    coalesce(to_json(e."firm_id"::text)::text, 'null'),
    coalesce(to_json(e."case_id"::text)::text, 'null'),
    coalesce(to_json(e."correlation_id")::text, 'null'),
    coalesce(to_json(e."support_session_id"::text)::text, 'null')) || ']' $fn$;

-- Which chain a line belongs to. The Sample test is aud_event_no_change's delete rule word for word (the demo workspace
-- or a workspace id with no row, which the orphan sweep deletes; firm_id, else detail.firmId, none or a Sample firm's),
-- so the lines the reset may delete are always a whole Sample chain (review round 1, Important 1: a line written for a
-- workspace the reset had just removed went on 'platform', and the next sweep cut a gap in it). Runs as xr_wall_reader (PF-12's pattern, as aud_event_no_change) so it sees the workspace and every firm row.
CREATE FUNCTION aud_event_chain_key(ws uuid, firm uuid, detail jsonb) RETURNS text
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
  AS $fn$ SELECT CASE
    WHEN (NOT EXISTS (SELECT 1 FROM "workspace" w WHERE w."id" = ws)
          OR EXISTS (SELECT 1 FROM "workspace" w WHERE w."id" = ws AND w."key" = 'demo'))
     AND (coalesce(firm::text, detail->>'firmId') IS NULL
          OR EXISTS (SELECT 1 FROM "platform_firm" f WHERE f."key" IN ('sample-firm', 'sample-solo')
                       AND (f."id"::text = lower(coalesce(firm::text, detail->>'firmId')) OR f."key" = detail->>'firmId')))
      THEN 'sample:' || ws::text
    WHEN firm IS NOT NULL THEN firm::text
    ELSE 'platform'
  END $fn$;
-- PF-8b F4 (as fo7c1): on RDS the reader may be handed a function only while it holds CREATE on the schema; granted for
-- this hand-over only and taken back at once (CI's owner is neither superuser nor the reader's peer: check_pf8b_f7).
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
ALTER FUNCTION aud_event_chain_key(uuid, uuid, jsonb) OWNER TO xr_wall_reader;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;

-- Chain the lines already there, once, oldest first (at, then id) within each chain.
ALTER TABLE "audit_event" DISABLE TRIGGER "aud_event_no_change";
UPDATE "audit_event" SET "chain_key" = aud_event_chain_key("workspace_id", "firm_id", "detail");
UPDATE "audit_event" e SET "seq" = o.rn
  FROM (SELECT "id", row_number() OVER (PARTITION BY "chain_key" ORDER BY "at", "id") AS rn FROM "audit_event") o
  WHERE o."id" = e."id";
DO $$
DECLARE r "audit_event"; prev bytea; ck text;
BEGIN
  FOR r IN SELECT * FROM "audit_event" ORDER BY "chain_key", "seq" LOOP
    IF ck IS DISTINCT FROM r."chain_key" THEN prev := '\x0000000000000000000000000000000000000000000000000000000000000000'::bytea; ck := r."chain_key"; END IF;
    UPDATE "audit_event" SET "prev_hash" = prev, "entry_hash" = sha256(prev || convert_to(aud_event_canonical(r), 'UTF8'))
      WHERE "id" = r."id" RETURNING "entry_hash" INTO prev;
  END LOOP;
END $$;
ALTER TABLE "audit_event" ENABLE TRIGGER "aud_event_no_change";

-- CreateIndex
CREATE UNIQUE INDEX "audit_event_chain_key_seq_key" ON "audit_event"("chain_key", "seq");

-- The chain is sealed at commit, not at insert (CI on #4592, check_pf27_lock: a lock held from the insert to the commit
-- deadlocked a transaction that writes its line first and then locks rows, such as the firm lock's touchFirm then the
-- staff rows, against one that locks a row and then writes its line, such as a sign-in). So:
-- * aud_event_chain (BEFORE INSERT) sets the line's chain_key and clears seq, prev_hash and entry_hash, whatever a writer
--   passed (a line is unsealed, seq null, until its transaction commits), and notes its chain in the transaction-local
--   setting app.audit_chains.
-- * aud_event_seal (a constraint trigger, DEFERRABLE INITIALLY DEFERRED) runs at COMMIT, once per line in the order the
--   lines were written. Its first run takes the per-chain lock of every chain the transaction wrote to, in one fixed order
--   (by the lock's own number), so two committing transactions never wait on each other in a circle. Each run reads the
--   line's chain head from the table and sets seq, prev_hash and entry_hash by one UPDATE that aud_event_no_change allows
--   only here. No caller-set setting decides a head or skips a lock.
-- Only a committing transaction takes a chain lock, and it then waits on nothing but other chain locks taken in that
-- order, so a chain lock is never part of a deadlock with the app's row locks (a deferred check of another table that
-- waits on a row at commit is the one exception; none on main waits on a row a sealing transaction of the same firm
-- holds). seq has no gap and no repeat: at READ COMMITTED (every writer on main) the head read after the lock sees
-- the last sealer's committed line. A writer at REPEATABLE READ or above whose snapshot predates another line on its
-- chain reads an old head, and its commit is refused by the unique index (P-607 (3)): never a forked chain. The columns
-- stay nullable: a committed line with no seal can only come from an insert with the triggers off (the owner's
-- session_replication_role), and the verifier reports such lines (chain/verify.ts unsealedLines).
CREATE FUNCTION aud_event_chain() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp
  AS $fn$
DECLARE k text := aud_event_chain_key(NEW."workspace_id", NEW."firm_id", NEW."detail"); seen text := coalesce(current_setting('app.audit_chains', true), '');
BEGIN
  NEW."chain_key" := k; NEW."seq" := NULL; NEW."prev_hash" := NULL; NEW."entry_hash" := NULL;
  IF position(chr(31) || k || chr(31) IN seen) = 0 THEN PERFORM set_config('app.audit_chains', seen || chr(31) || k || chr(31), true); END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER "aud_event_chain" BEFORE INSERT ON "audit_event" FOR EACH ROW EXECUTE FUNCTION aud_event_chain();

-- Runs as the table's owner (the only role with UPDATE on the trail, AUD-1a's grant step).
CREATE FUNCTION aud_event_seal() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
  AS $fn$
DECLARE r "audit_event"; l bigint; head_seq bigint; head_hash bytea;
BEGIN
  -- Every chain the transaction wrote to, locked in one order (by lock number), on every run: taking a held lock again
  -- costs nothing, and no caller-set flag can skip it (review round 3, Important 1). app.audit_chains is only a list of
  -- what to lock: a caller who edits it changes which locks it takes early, never a line's chain or hash, since the
  -- line's own chain is locked below and its head read from the table.
  FOR l IN SELECT DISTINCT hashtextextended('audit_chain:' || k, 0)
             FROM unnest(string_to_array(coalesce(current_setting('app.audit_chains', true), ''), chr(31))) AS k WHERE k <> '' ORDER BY 1 LOOP
    PERFORM pg_advisory_xact_lock(l);
  END LOOP;
  IF NEW."chain_key" IS NULL THEN RETURN NULL; END IF;   -- written with aud_event_chain off: stays unsealed (reported)
  PERFORM pg_advisory_xact_lock(hashtextextended('audit_chain:' || NEW."chain_key", 0));
  -- The line is read from the table, never taken from NEW (breaker round 3, M2: a line deleted in its own transaction and
  -- its id written again by another line had the first line's seal, from NEW, land on the second). It must also be the
  -- very line this run is for, so the chain lock taken above is its own chain's. Not the same line, deleted, or sealed
  -- already: nothing to do here (another line under that id has its own run, later in the queue).
  SELECT * INTO r FROM "audit_event" e WHERE e."id" = NEW."id" AND e."seq" IS NULL FOR UPDATE;
  IF NOT FOUND OR r IS DISTINCT FROM NEW THEN RETURN NULL; END IF;
  -- The head from the table, never from a setting (review round 3, Important 1: a caller-set head forged a gap).
  SELECT e."seq", e."entry_hash" INTO head_seq, head_hash FROM "audit_event" e WHERE e."chain_key" = r."chain_key" AND e."seq" IS NOT NULL ORDER BY e."seq" DESC LIMIT 1;
  r."seq" := coalesce(head_seq, 0) + 1;
  r."prev_hash" := coalesce(head_hash, '\x0000000000000000000000000000000000000000000000000000000000000000'::bytea);
  r."entry_hash" := sha256(r."prev_hash" || convert_to(aud_event_canonical(r), 'UTF8'));
  PERFORM set_config('app.audit_sealing', 'on', true);
  UPDATE "audit_event" SET "seq" = r."seq", "prev_hash" = r."prev_hash", "entry_hash" = r."entry_hash" WHERE "id" = r."id" AND "seq" IS NULL;
  PERFORM set_config('app.audit_sealing', '', true);
  RETURN NULL;
END $fn$;
REVOKE ALL ON FUNCTION aud_event_seal() FROM PUBLIC;
CREATE CONSTRAINT TRIGGER "aud_event_seal" AFTER INSERT ON "audit_event" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION aud_event_seal();

-- The demo reset's delete rule (AUD-1a's aud_event_no_change) also needs the line to be on a Sample chain (breaker round
-- 1, M2): the line's chain is fixed when it is written, and the rule's own test reads the workspace and the Sample firm
-- rows as they are when it is deleted. If the two ever disagree (a Sample firm's row missing when a demo line naming it
-- was written, so the line went on that firm's chain), the reset is refused and changes nothing, never a gap in a firm's
-- or the platform's chain. Only narrower than AUD-1a's rule: everything else word for word.
CREATE OR REPLACE FUNCTION aud_event_no_change() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
  AS $fn$
DECLARE n "audit_event";
BEGIN
  -- AUD-1c: the seal at commit (aud_event_seal, with app.audit_sealing on) sets seq, prev_hash and entry_hash of an
  -- unsealed line that has its chain_key, once, and nothing else (the whole row compared); every other UPDATE is refused.
  IF TG_OP = 'UPDATE' AND coalesce(current_setting('app.audit_sealing', true), '') = 'on' AND OLD."seq" IS NULL AND OLD."chain_key" IS NOT NULL AND NEW."seq" IS NOT NULL THEN
    n := NEW; n."seq" := NULL; n."prev_hash" := NULL; n."entry_hash" := NULL;
    IF n IS NOT DISTINCT FROM OLD THEN RETURN NEW; END IF;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'audit lines are never changed or deleted (UPDATE refused): a correction is a new reversing line'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF coalesce(current_setting('app.audit_sample_reset', true), '') = 'on'
     AND (OLD."chain_key" LIKE 'sample:%' OR OLD."seq" IS NULL)   -- a Sample chain's line, or one never sealed (in no chain)
     AND (NOT EXISTS (SELECT 1 FROM "workspace" w WHERE w."id" = OLD."workspace_id")
          OR EXISTS (SELECT 1 FROM "workspace" w WHERE w."id" = OLD."workspace_id" AND w."key" = 'demo'))
     AND (coalesce(OLD."firm_id"::text, OLD."detail"->>'firmId') IS NULL
          OR EXISTS (SELECT 1 FROM "platform_firm" f WHERE f."key" IN ('sample-firm', 'sample-solo')
                       AND (f."id"::text = lower(coalesce(OLD."firm_id"::text, OLD."detail"->>'firmId')) OR f."key" = OLD."detail"->>'firmId'))) THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'audit lines are never changed or deleted (DELETE refused): only the demo reset removes the demo workspace''s Sample lines'
    USING ERRCODE = 'insufficient_privilege';
END $fn$;
GRANT CREATE ON SCHEMA public TO xr_wall_reader;   -- PF-8b F4, as above
ALTER FUNCTION aud_event_no_change() OWNER TO xr_wall_reader;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;
