-- SE-2 (A629; Lead 7's ruling on #6896): the Sample firm's front office and accounts person, `user-F` (Admin + Billing and
-- finance, seeded from samples/firms.json), is one of the simulated people (api/src/core.ts RUNTIME_ACTORS), so a case
-- write made as them (their own session, whose case-side id is their actor id) is audited as `user-F`. AUD-1a's mapping
-- lists the simulated people by name and did not know `user-F`: the insert trigger refused the line, so the write answered
-- 500 with no audit line (breaker B1 on #6896). The function is replaced with `user-F` added to the firm staff's list;
-- nothing else in it changes, and no stored line changes (no audit_event row holds `user-F`: every such insert was refused).
-- AuditPort's CaseActor (ports/audit.ts) and actorTypeOfWord (api/src/platform/audit/context.ts) gain the same word;
-- tests/check_se2_front_office_person.ts S7 checks that every simulated person is taken by all three with one type.
-- Rollback: CREATE OR REPLACE the function as 20261123030000_aud_ourstaff_actor_word made it (`user-F` out), only after
-- checking that no audit_event row holds `user-F`.
CREATE OR REPLACE FUNCTION aud_event_actor_type(actor text) RETURNS "AuditActorType"
  LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = pg_catalog, public, pg_temp
  AS $fn$ SELECT CASE
    WHEN actor ~ '^ourstaff:[A-Za-z0-9][A-Za-z0-9._:/-]*$' THEN 'OUR_STAFF'
    WHEN actor ~ '^staff:[A-Za-z0-9][A-Za-z0-9._:/-]*$' OR actor IN ('user-A', 'user-B', 'user-C', 'user-O', 'user-R', 'user-T', 'user-S', 'user-F') THEN 'FIRM_STAFF'
    WHEN actor ~ '^person:[A-Za-z0-9][A-Za-z0-9._:/-]*$' OR actor IN ('user-P', 'user-Q') THEN 'CLIENT'
    WHEN actor IN ('system', 'rules') OR actor ~ '^system:[A-Za-z0-9][A-Za-z0-9._:/-]*$' THEN 'SYSTEM'
    WHEN actor ~ '^seed:[A-Za-z0-9][A-Za-z0-9._:/-]*$' THEN 'SEED'
  END::"AuditActorType" $fn$;
