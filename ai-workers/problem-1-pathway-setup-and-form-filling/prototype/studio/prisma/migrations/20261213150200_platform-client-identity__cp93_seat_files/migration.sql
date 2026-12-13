-- CP9-3 (P-954; AG-15-12; schema file prisma/schema/platform-client-identity.prisma, PF-4p's area): the files a seat with
-- scope LISTED ("Only these files") may read. The Lead took the recommendation on #6740 (CP9-2's PR): CP9-3 adds this table
-- beside its read (record: qa/reviews/claude-youthful-brown-ok51dm.pr-body.md, "CP9-3: platform_client_seat_file").
-- Additive: one new table, its keys, one trigger and PF-12's wall; nothing existing changes.
--   * platform_client_seat_file: (seat, roster file), both the firm's own and the same company's (trigger
--     cp93_client_seat_file_ok); once per seat and file. A file leaving the roster takes its listings with it (cascade), so
--     a scoped seat whose last listed file leaves sees an empty roster, never other files (CP9-C BR-12).
-- Nothing writes it yet but this row's test (the staff routes are CP9-2b's). New, empty table: no data statement runs.
-- Rollback: rollback.sql in this folder.
CREATE TABLE "platform_client_seat_file" (
    "id" UUID NOT NULL,
    "firm_id" UUID NOT NULL,
    "seat_id" UUID NOT NULL,
    "roster_file_id" UUID NOT NULL,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "platform_client_seat_file_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "platform_client_seat_file_created_by_ok" CHECK ("created_by" ~ '[^[:space:]]')
);
CREATE UNIQUE INDEX "platform_client_seat_file_firm_id_seat_id_roster_file_id_key" ON "platform_client_seat_file"("firm_id", "seat_id", "roster_file_id");
CREATE INDEX "platform_client_seat_file_roster_file_id_idx" ON "platform_client_seat_file"("roster_file_id");
ALTER TABLE "platform_client_seat_file" ADD CONSTRAINT "platform_client_seat_file_firm_id_seat_id_fkey" FOREIGN KEY ("firm_id", "seat_id") REFERENCES "platform_client_seat"("firm_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "platform_client_seat_file" ADD CONSTRAINT "platform_client_seat_file_roster_file_id_fkey" FOREIGN KEY ("roster_file_id") REFERENCES "platform_client_roster_file"("id") ON DELETE CASCADE ON UPDATE RESTRICT;

CREATE FUNCTION cp93_client_seat_file_ok() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'platform_client_seat_file_fixed: a listed file never changes; remove it and list another' USING ERRCODE = 'check_violation';
  END IF;
  -- The roster file is the firm's own and on the seat's own company's roster.
  IF NOT EXISTS (SELECT 1 FROM platform_client_seat s JOIN platform_client_roster_file r ON r.firm_id = s.firm_id AND r.fo_company_id = s.fo_company_id
                 WHERE s.id = NEW.seat_id AND s.firm_id = NEW.firm_id AND r.id = NEW.roster_file_id) THEN
    RAISE EXCEPTION 'platform_client_seat_file_roster_fkey: the file is not on this seat''s company''s roster' USING ERRCODE = 'foreign_key_violation';
  END IF;
  RETURN NEW;
END $fn$;
CREATE TRIGGER "cp93_client_seat_file_ok" BEFORE INSERT OR UPDATE ON "platform_client_seat_file" FOR EACH ROW EXECUTE FUNCTION cp93_client_seat_file_ok();
REVOKE ALL ON FUNCTION cp93_client_seat_file_ok() FROM PUBLIC;

ALTER TABLE "platform_client_seat_file" ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "platform_client_seat_file" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "platform_client_seat_file" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');
GRANT CREATE ON SCHEMA public TO xr_wall_reader;
ALTER FUNCTION cp93_client_seat_file_ok() SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp;
ALTER FUNCTION cp93_client_seat_file_ok() OWNER TO xr_wall_reader;
REVOKE CREATE ON SCHEMA public FROM xr_wall_reader;
