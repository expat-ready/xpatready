-- CS-W2 part answers (Release 1 row R1.3; BACKLOG CS-W2; brief design/briefs/CS-W2.md part 4; case-side contract v0.1 §8
-- steps 2 and 2a, conditions 1 and 3; P-575, P-588 (4), P-600; AG-1-1@ca84eb07, AG-1-45@a4057ff0): the platform firm on
-- the eight tables of answers.prisma, as parts filings, review, submission and cases 3a/3b did. Area file answers.prisma
-- (folder answers__, migration-slots); back-relations on cases.prisma (Case, Party) and filings.prisma (FilingItem).
-- Functions case_answers_*, SECURITY INVOKER, search_path pinned, pg_temp last.
--   * The case side (required, as 3a): answer_snapshot, form_instance, entered_section from their case (CS-W1's
--     case_firm_fill), validated_copy from its form copy. Every case has its firm (CS-W1 part 2), so the backfill always
--     resolves and CHECK (firm_id IS NOT NULL) is added, validated. Optional in Prisma only because a composite relation
--     over all-required fields would make every create through its parent name the firm too (contract §1 rule 2).
--   * The party side (as 3b's party_profile): answer_subject from its party, client_canonical_answer, client_fact_record
--     and client_group_answer from their subject (case_answers_firm_fill, ALWAYS): an empty firm is filled, a different firm
--     refused (23514); under a parent with no firm the row gets none (the session's default is cleared: one parent,
--     nothing crosses firms). Not required at the database: a party can still have no firm (3b); CS-W4's sweep closes it.
--   * The eight columns are added with no default and the session's default is set after the backfill (3b's break M1): a
--     firm set on the migrating session would otherwise be written on every existing row.
--   * fourteen composite keys (..._id, firm_id) -> parent (id, firm_id), ON UPDATE RESTRICT (the three superseded-by
--     chains DEFERRABLE INITIALLY DEFERRED, as their plain keys: a supersede stamps the old row with the new id before it
--     inserts the new row, so one answer is current throughout; review r1 I1): the case on answer_snapshot,
--     form_instance and entered_section; entered_section's item and snapshot; form_instance's snapshot; validated_copy's
--     form copy; answer_subject's party; each client table's subject and its own superseded-by chain. answer_snapshot,
--     form_instance, answer_subject and the three client tables gain UNIQUE (id, firm_id).
--     Left for part "keys" (their child is in another area file): case_participant, case_stage, filing, checklist_line,
--     case_document, person_link -> answer_subject; review_round_form -> answer_snapshot (frozen, stamp); sign_step ->
--     form_instance. answer_snapshot.subject_id and form_instance.subject_id have no foreign key at all (none before).
--   * a row's firm never changes once written (3a's case_cases_firm_fixed, ALWAYS), also from empty to a firm.
--   * the four freeze guards (runtime_snapshot_frozen, runtime_form_instance_guard, validated_copy_guard,
--     runtime_answer_append_only) let through only the one firm fill from empty (#3811's case_filings_firm_fill_only),
--     which only this migration's backfill can do (afterwards the fixed-firm guard refuses it); any other update is
--     refused as before. entered_section's stage guard already lets it through (#3811).
-- Rollback (in this order): DROP TRIGGER case_answers_firm_fill and case_cases_firm_fixed ON the eight tables; DROP
--   FUNCTION case_answers_firm_fill(); restore the four guards from 20261023233000_runtime_r1_fix,
--   20261024230000_runtime_r1d_forms, 20261024233000_runtime_r1d_guard and 20261030140000_w110_channel_guards; DROP each
--   *_firm_id_fkey and *_firm_id_present below; DROP the indexes below; ALTER TABLE the eight DROP COLUMN firm_id; then
--   delete this folder's row from _prisma_migrations. Nothing is lost: firm_id is derived.

-- AlterTable (no default yet: set after the backfill)
ALTER TABLE "answer_snapshot" ADD COLUMN "firm_id" UUID;
ALTER TABLE "answer_subject" ADD COLUMN "firm_id" UUID;
ALTER TABLE "client_canonical_answer" ADD COLUMN "firm_id" UUID;
ALTER TABLE "client_fact_record" ADD COLUMN "firm_id" UUID;
ALTER TABLE "client_group_answer" ADD COLUMN "firm_id" UUID;
ALTER TABLE "entered_section" ADD COLUMN "firm_id" UUID;
ALTER TABLE "form_instance" ADD COLUMN "firm_id" UUID;
ALTER TABLE "validated_copy" ADD COLUMN "firm_id" UUID;

-- CreateIndex
CREATE INDEX "answer_snapshot_firm_id_case_id_idx" ON "answer_snapshot"("firm_id", "case_id");
CREATE UNIQUE INDEX "answer_snapshot_id_firm_id_key" ON "answer_snapshot"("id", "firm_id");
CREATE INDEX "answer_subject_firm_id_party_id_idx" ON "answer_subject"("firm_id", "party_id");
CREATE UNIQUE INDEX "answer_subject_id_firm_id_key" ON "answer_subject"("id", "firm_id");
CREATE INDEX "client_canonical_answer_firm_id_subject_id_idx" ON "client_canonical_answer"("firm_id", "subject_id");
CREATE UNIQUE INDEX "client_canonical_answer_id_firm_id_key" ON "client_canonical_answer"("id", "firm_id");
CREATE INDEX "client_fact_record_firm_id_subject_id_idx" ON "client_fact_record"("firm_id", "subject_id");
CREATE UNIQUE INDEX "client_fact_record_id_firm_id_key" ON "client_fact_record"("id", "firm_id");
CREATE INDEX "client_group_answer_firm_id_subject_id_idx" ON "client_group_answer"("firm_id", "subject_id");
CREATE UNIQUE INDEX "client_group_answer_id_firm_id_key" ON "client_group_answer"("id", "firm_id");
CREATE INDEX "entered_section_firm_id_case_id_idx" ON "entered_section"("firm_id", "case_id");
CREATE INDEX "form_instance_firm_id_case_id_idx" ON "form_instance"("firm_id", "case_id");
CREATE UNIQUE INDEX "form_instance_id_firm_id_key" ON "form_instance"("id", "firm_id");
CREATE INDEX "validated_copy_firm_id_form_instance_id_idx" ON "validated_copy"("firm_id", "form_instance_id");

-- The four freeze guards: the one firm fill from empty is let through (#3811's helper); nothing else changes.
CREATE OR REPLACE FUNCTION runtime_snapshot_frozen() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF public.case_filings_firm_fill_only(to_jsonb(OLD), to_jsonb(NEW)) THEN RETURN NEW; END IF;
  RAISE EXCEPTION 'runtime_snapshot_frozen: the facts a copy read never change';
END $fn$;

CREATE OR REPLACE FUNCTION validated_copy_guard() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF TG_OP = 'UPDATE' AND public.case_filings_firm_fill_only(to_jsonb(OLD), to_jsonb(NEW)) THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN RAISE EXCEPTION 'validated_copy_guard: a validated copy read back is kept as it was read'; END IF;
  IF EXISTS (SELECT 1 FROM form_instance f JOIN runtime_case c ON c.id = f.case_id WHERE f.id = OLD.form_instance_id) THEN
    RAISE EXCEPTION 'validated_copy_guard: a validated copy is kept as long as its case';
  END IF;
  RETURN OLD;
END $fn$;

CREATE OR REPLACE FUNCTION runtime_answer_append_only() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF public.case_filings_firm_fill_only(to_jsonb(OLD), to_jsonb(NEW)) THEN RETURN NEW; END IF;
  IF OLD.superseded_by_id IS NULL AND NEW.superseded_by_id IS NOT NULL AND NEW.superseded_by_id <> NEW.id
     AND (to_jsonb(NEW) - 'superseded_by_id') = (to_jsonb(OLD) - 'superseded_by_id') THEN RETURN NEW; END IF;
  RAISE EXCEPTION 'runtime_answer_append_only: an answer is never changed in place; save a new answer instead';
END $fn$;

CREATE OR REPLACE FUNCTION runtime_form_instance_guard() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF public.case_filings_firm_fill_only(to_jsonb(OLD), to_jsonb(NEW)) THEN RETURN NEW; END IF;
  IF OLD.locked_at IS NOT NULL OR OLD.status = 'FAILED' THEN RAISE EXCEPTION 'runtime_form_instance_guard: a locked or failed copy never changes'; END IF;
  IF NEW.id <> OLD.id OR NEW.workspace_id <> OLD.workspace_id OR NEW.case_id <> OLD.case_id OR NEW.subject_id <> OLD.subject_id OR NEW.form_number <> OLD.form_number
     OR NEW.config_release_id <> OLD.config_release_id OR NEW.snapshot_id <> OLD.snapshot_id OR NEW.created_by <> OLD.created_by OR NEW.created_at <> OLD.created_at
     OR NEW.idempotency_key IS DISTINCT FROM OLD.idempotency_key THEN
    RAISE EXCEPTION 'runtime_form_instance_guard: a copy keeps what it is a copy of'; END IF;
  IF OLD.status = 'GENERATED' THEN
    IF NEW.status <> 'GENERATED' OR NEW.path IS DISTINCT FROM OLD.path OR NEW.sha256 IS DISTINCT FROM OLD.sha256 OR NEW.result_json IS DISTINCT FROM OLD.result_json
       OR NEW.error IS DISTINCT FROM OLD.error OR NEW.finished_at IS DISTINCT FROM OLD.finished_at OR NEW.locked_at IS NULL THEN
      RAISE EXCEPTION 'runtime_form_instance_guard: a generated copy is never overwritten; only a lock may be added, once'; END IF;
    IF abs(extract(epoch FROM NEW.locked_at - now())) > 300 THEN
      RAISE EXCEPTION 'runtime_form_instance_guard: a lock is stamped when it is made'; END IF;
  ELSIF NOT ((OLD.status = 'QUEUED' AND NEW.status IN ('RUNNING', 'FAILED')) OR (OLD.status = 'RUNNING' AND NEW.status IN ('GENERATED', 'FAILED'))) THEN
    RAISE EXCEPTION 'runtime_form_instance_guard: a copy moves only forward (% to %)', OLD.status, NEW.status;
  END IF;
  RETURN NEW;
END $fn$;

-- The backfill, the stop and the required check in one statement (one transaction also under psql -f), the eight tables
-- locked first (as 3a, 3b).
DO $p4$
DECLARE bad text;
BEGIN
  LOCK TABLE answer_snapshot, answer_subject, client_canonical_answer, client_fact_record, client_group_answer,
    entered_section, form_instance, validated_copy IN SHARE ROW EXCLUSIVE MODE;
  UPDATE answer_snapshot c SET firm_id = p.firm_id FROM runtime_case p WHERE p.id = c.case_id AND c.firm_id IS NULL;
  UPDATE form_instance c SET firm_id = p.firm_id FROM runtime_case p WHERE p.id = c.case_id AND c.firm_id IS NULL;
  UPDATE entered_section c SET firm_id = p.firm_id FROM runtime_case p WHERE p.id = c.case_id AND c.firm_id IS NULL;
  UPDATE validated_copy c SET firm_id = p.firm_id FROM form_instance p WHERE p.id = c.form_instance_id AND c.firm_id IS NULL;
  UPDATE answer_subject c SET firm_id = p.firm_id FROM party p WHERE p.id = c.party_id AND c.firm_id IS NULL AND p.firm_id IS NOT NULL;
  UPDATE client_canonical_answer c SET firm_id = p.firm_id FROM answer_subject p WHERE p.id = c.subject_id AND c.firm_id IS NULL AND p.firm_id IS NOT NULL;
  UPDATE client_fact_record c SET firm_id = p.firm_id FROM answer_subject p WHERE p.id = c.subject_id AND c.firm_id IS NULL AND p.firm_id IS NOT NULL;
  UPDATE client_group_answer c SET firm_id = p.firm_id FROM answer_subject p WHERE p.id = c.subject_id AND c.firm_id IS NULL AND p.firm_id IS NOT NULL;
  -- A row whose other parent is another firm's (or, in a chain, has no firm while the row has one: review r1 n1) would
  -- make a key below fail with Postgres's words: stop first with ours, naming the rows. A row with no parent cannot exist
  -- (the plain keys).
  SELECT string_agg(x, ', ') INTO bad FROM (
    SELECT 'entered_section ' || c.id || ' (item_id names a row of another firm)' x FROM entered_section c JOIN filing_item p ON p.id = c.item_id WHERE c.firm_id IS DISTINCT FROM p.firm_id
    UNION ALL SELECT 'entered_section ' || c.id || ' (snapshot_id names a row of another firm)' FROM entered_section c JOIN answer_snapshot p ON p.id = c.snapshot_id WHERE c.firm_id IS DISTINCT FROM p.firm_id
    UNION ALL SELECT 'form_instance ' || c.id || ' (snapshot_id names a row of another firm)' FROM form_instance c JOIN answer_snapshot p ON p.id = c.snapshot_id WHERE c.firm_id IS DISTINCT FROM p.firm_id
    UNION ALL SELECT t || ' ' || id || ' (superseded_by_id names a row of another firm)' FROM (
      SELECT 'client_canonical_answer' t, c.id FROM client_canonical_answer c JOIN client_canonical_answer p ON p.id = c.superseded_by_id WHERE c.firm_id IS NOT NULL AND c.firm_id IS DISTINCT FROM p.firm_id
      UNION ALL SELECT 'client_fact_record', c.id FROM client_fact_record c JOIN client_fact_record p ON p.id = c.superseded_by_id WHERE c.firm_id IS NOT NULL AND c.firm_id IS DISTINCT FROM p.firm_id
      UNION ALL SELECT 'client_group_answer', c.id FROM client_group_answer c JOIN client_group_answer p ON p.id = c.superseded_by_id WHERE c.firm_id IS NOT NULL AND c.firm_id IS DISTINCT FROM p.firm_id) s
    UNION ALL SELECT t || ' ' || id || ' (no firm on its case)' FROM (
      SELECT 'answer_snapshot' t, id FROM answer_snapshot WHERE firm_id IS NULL
      UNION ALL SELECT 'form_instance', id FROM form_instance WHERE firm_id IS NULL
      UNION ALL SELECT 'entered_section', id FROM entered_section WHERE firm_id IS NULL
      UNION ALL SELECT 'validated_copy', id FROM validated_copy WHERE firm_id IS NULL) e
    LIMIT 20) q;
  IF bad IS NOT NULL THEN
    RAISE EXCEPTION 'CS-W2 answers stopped: % (fix the rows, then: npx prisma migrate resolve --rolled-back 20261204110000_answers__csw2_answers_firm_id, and migrate again)', bad
      USING ERRCODE = '23514';
  END IF;
  SET CONSTRAINTS ALL IMMEDIATE;   -- the backfill's deferred checks run now; ALTER TABLE refuses pending trigger events
  ALTER TABLE "answer_snapshot" ADD CONSTRAINT "answer_snapshot_firm_id_present" CHECK (firm_id IS NOT NULL);
  ALTER TABLE "form_instance" ADD CONSTRAINT "form_instance_firm_id_present" CHECK (firm_id IS NOT NULL);
  ALTER TABLE "entered_section" ADD CONSTRAINT "entered_section_firm_id_present" CHECK (firm_id IS NOT NULL);
  ALTER TABLE "validated_copy" ADD CONSTRAINT "validated_copy_firm_id_present" CHECK (firm_id IS NOT NULL);
END $p4$;

-- The session's firm as default, only now (3b's break M1: not on the rows that were there before this migration).
ALTER TABLE "answer_snapshot" ALTER COLUMN "firm_id" SET DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid;
ALTER TABLE "answer_subject" ALTER COLUMN "firm_id" SET DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid;
ALTER TABLE "client_canonical_answer" ALTER COLUMN "firm_id" SET DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid;
ALTER TABLE "client_fact_record" ALTER COLUMN "firm_id" SET DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid;
ALTER TABLE "client_group_answer" ALTER COLUMN "firm_id" SET DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid;
ALTER TABLE "entered_section" ALTER COLUMN "firm_id" SET DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid;
ALTER TABLE "form_instance" ALTER COLUMN "firm_id" SET DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid;
ALTER TABLE "validated_copy" ALTER COLUMN "firm_id" SET DEFAULT (NULLIF(current_setting('app.firm_id'::text, true), ''::text))::uuid;

-- The case side: the fill from the case (CS-W1's generic function; validated_copy from its form copy), ALWAYS.
CREATE TRIGGER case_answers_firm_fill BEFORE INSERT ON "answer_snapshot" FOR EACH ROW EXECUTE FUNCTION case_firm_fill('runtime_case', 'case_id');
CREATE TRIGGER case_answers_firm_fill BEFORE INSERT ON "form_instance" FOR EACH ROW EXECUTE FUNCTION case_firm_fill('runtime_case', 'case_id');
CREATE TRIGGER case_answers_firm_fill BEFORE INSERT ON "entered_section" FOR EACH ROW EXECUTE FUNCTION case_firm_fill('runtime_case', 'case_id');
CREATE TRIGGER case_answers_firm_fill BEFORE INSERT ON "validated_copy" FOR EACH ROW EXECUTE FUNCTION case_firm_fill('form_instance', 'form_instance_id');

-- The party side: the parent's firm, or none under a parent with none (one parent, nothing crosses firms); a different
-- firm refused; a parent not found (not visible to the caller) refused (break r1 M1).
CREATE FUNCTION case_answers_firm_fill() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER
  SET search_path = pg_catalog, public, pg_temp AS $fn$
DECLARE pf uuid; seen integer;
BEGIN
  EXECUTE format('SELECT firm_id FROM %I WHERE id = $1', TG_ARGV[0]) INTO pf USING (to_jsonb(NEW) ->> TG_ARGV[1])::uuid;
  GET DIAGNOSTICS seen = ROW_COUNT;
  -- A parent this caller cannot see (another firm's, once row-level security is on: break r1 M1) is never taken for a
  -- parent with no firm: refused, so the row cannot slip past the keys with an empty firm.
  IF seen = 0 THEN
    RAISE EXCEPTION 'case_answers_firm_fill: a % row''s % row is not found', TG_TABLE_NAME, TG_ARGV[0] USING ERRCODE = '23503';
  END IF;
  IF pf IS NULL THEN NEW.firm_id := NULL; RETURN NEW; END IF;
  IF NEW.firm_id IS NULL THEN NEW.firm_id := pf; RETURN NEW; END IF;
  IF NEW.firm_id IS DISTINCT FROM pf THEN
    RAISE EXCEPTION 'case_answers_firm_fill: a % row''s firm must be its % row''s firm', TG_TABLE_NAME, TG_ARGV[0] USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER case_answers_firm_fill BEFORE INSERT ON "answer_subject" FOR EACH ROW EXECUTE FUNCTION case_answers_firm_fill('party', 'party_id');
CREATE TRIGGER case_answers_firm_fill BEFORE INSERT ON "client_canonical_answer" FOR EACH ROW EXECUTE FUNCTION case_answers_firm_fill('answer_subject', 'subject_id');
CREATE TRIGGER case_answers_firm_fill BEFORE INSERT ON "client_fact_record" FOR EACH ROW EXECUTE FUNCTION case_answers_firm_fill('answer_subject', 'subject_id');
CREATE TRIGGER case_answers_firm_fill BEFORE INSERT ON "client_group_answer" FOR EACH ROW EXECUTE FUNCTION case_answers_firm_fill('answer_subject', 'subject_id');

-- A row's firm never changes once written (3a's guard), ALWAYS.
CREATE TRIGGER case_cases_firm_fixed BEFORE UPDATE OF firm_id ON "answer_snapshot" FOR EACH ROW EXECUTE FUNCTION case_cases_firm_fixed();
CREATE TRIGGER case_cases_firm_fixed BEFORE UPDATE OF firm_id ON "form_instance" FOR EACH ROW EXECUTE FUNCTION case_cases_firm_fixed();
CREATE TRIGGER case_cases_firm_fixed BEFORE UPDATE OF firm_id ON "entered_section" FOR EACH ROW EXECUTE FUNCTION case_cases_firm_fixed();
CREATE TRIGGER case_cases_firm_fixed BEFORE UPDATE OF firm_id ON "validated_copy" FOR EACH ROW EXECUTE FUNCTION case_cases_firm_fixed();
CREATE TRIGGER case_cases_firm_fixed BEFORE UPDATE OF firm_id ON "answer_subject" FOR EACH ROW EXECUTE FUNCTION case_cases_firm_fixed();
CREATE TRIGGER case_cases_firm_fixed BEFORE UPDATE OF firm_id ON "client_canonical_answer" FOR EACH ROW EXECUTE FUNCTION case_cases_firm_fixed();
CREATE TRIGGER case_cases_firm_fixed BEFORE UPDATE OF firm_id ON "client_fact_record" FOR EACH ROW EXECUTE FUNCTION case_cases_firm_fixed();
CREATE TRIGGER case_cases_firm_fixed BEFORE UPDATE OF firm_id ON "client_group_answer" FOR EACH ROW EXECUTE FUNCTION case_cases_firm_fixed();

DO $always$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['answer_snapshot', 'form_instance', 'entered_section', 'validated_copy', 'answer_subject',
                           'client_canonical_answer', 'client_fact_record', 'client_group_answer'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ALWAYS TRIGGER case_answers_firm_fill', t);
    EXECUTE format('ALTER TABLE %I ENABLE ALWAYS TRIGGER case_cases_firm_fixed', t);
  END LOOP;
END $always$;

-- The fourteen composite keys.
ALTER TABLE "entered_section" ADD CONSTRAINT "entered_section_case_id_firm_id_fkey" FOREIGN KEY ("case_id", "firm_id") REFERENCES "runtime_case"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE "entered_section" ADD CONSTRAINT "entered_section_item_id_firm_id_fkey" FOREIGN KEY ("item_id", "firm_id") REFERENCES "filing_item"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE "entered_section" ADD CONSTRAINT "entered_section_snapshot_id_firm_id_fkey" FOREIGN KEY ("snapshot_id", "firm_id") REFERENCES "answer_snapshot"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE "answer_subject" ADD CONSTRAINT "answer_subject_party_id_firm_id_fkey" FOREIGN KEY ("party_id", "firm_id") REFERENCES "party"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE "client_fact_record" ADD CONSTRAINT "client_fact_record_subject_id_firm_id_fkey" FOREIGN KEY ("subject_id", "firm_id") REFERENCES "answer_subject"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE "client_fact_record" ADD CONSTRAINT "client_fact_record_superseded_by_id_firm_id_fkey" FOREIGN KEY ("superseded_by_id", "firm_id") REFERENCES "client_fact_record"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE "client_group_answer" ADD CONSTRAINT "client_group_answer_subject_id_firm_id_fkey" FOREIGN KEY ("subject_id", "firm_id") REFERENCES "answer_subject"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE "client_group_answer" ADD CONSTRAINT "client_group_answer_superseded_by_id_firm_id_fkey" FOREIGN KEY ("superseded_by_id", "firm_id") REFERENCES "client_group_answer"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE "client_canonical_answer" ADD CONSTRAINT "client_canonical_answer_subject_id_firm_id_fkey" FOREIGN KEY ("subject_id", "firm_id") REFERENCES "answer_subject"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE "client_canonical_answer" ADD CONSTRAINT "client_canonical_answer_superseded_by_id_firm_id_fkey" FOREIGN KEY ("superseded_by_id", "firm_id") REFERENCES "client_canonical_answer"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE "answer_snapshot" ADD CONSTRAINT "answer_snapshot_case_id_firm_id_fkey" FOREIGN KEY ("case_id", "firm_id") REFERENCES "runtime_case"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE "form_instance" ADD CONSTRAINT "form_instance_case_id_firm_id_fkey" FOREIGN KEY ("case_id", "firm_id") REFERENCES "runtime_case"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE "form_instance" ADD CONSTRAINT "form_instance_snapshot_id_firm_id_fkey" FOREIGN KEY ("snapshot_id", "firm_id") REFERENCES "answer_snapshot"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;
ALTER TABLE "validated_copy" ADD CONSTRAINT "validated_copy_form_instance_id_firm_id_fkey" FOREIGN KEY ("form_instance_id", "firm_id") REFERENCES "form_instance"("id", "firm_id") ON DELETE CASCADE ON UPDATE RESTRICT;
