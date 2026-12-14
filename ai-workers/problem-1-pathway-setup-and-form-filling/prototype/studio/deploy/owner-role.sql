-- RDS-OWNER-LOGIN-ROLE (Lead 9, 14 Dec): the app's owner address signs in as a login role of its own, never as the RDS
-- admin (xr_admin), so RDS can rotate the admin's password without stopping the job runner or the migrations.
--
--   xr_owner              NOLOGIN: owns the database, its tables and functions, runs every migration. Never signs in.
--   xr_owner_a, _b        LOGIN, no password here: each starts every session as xr_owner (ALTER ROLE ... SET role), so
--                         current_user is xr_owner in every migration and every object they make is xr_owner's. Two,
--                         so the password can change with no downtime (RUNBOOK-secrets.md §3's turns, §3a).
--   the admin             keeps xr_owner's rights (member, INHERIT and SET) for a person in an emergency only.
--
-- Run once by a person, as the admin, with psql, in one transaction (nothing is left half-done on an error):
--   psql -v ON_ERROR_STOP=1 -v mode=fresh    -f deploy/owner-role.sql "<admin address>"   an empty database, before any migration
--   psql -v ON_ERROR_STOP=1 -v mode=handover -f deploy/owner-role.sql "<admin address>"   a database the admin migrated (staging);
--                                                                                         also after a fresh start's migrations
-- mode=fresh gives xr_owner CREATEROLE and BYPASSRLS, which two migrations need, and only those two:
-- 20261116013000_pf12_firm_walls (CREATE ROLE xr_app, xr_data, xr_staff_bypass BYPASSRLS, xr_wall_reader BYPASSRLS; GRANT
-- and ALTER ROLE on them) and 20261118090000_csw1_firm_id (CREATE ROLE xr_case_lookup, ALTER ROLE). PostgreSQL lets only
-- a role with BYPASSRLS make a BYPASSRLS role (tools/rds-shape-check.sh proves both). mode=handover gives NOCREATEROLE
-- NOBYPASSRLS (every later migration applies without them, tools/rds-shape-check.sh's handover cluster) and moves what
-- the admin owns in this database to xr_owner. Run again, it changes nothing new. Never a password or an address here:
-- the person sets each login role's password with psql's \password (typed, never shown), RUNBOOK-secrets.md §3a.
\set ON_ERROR_STOP on
\if :{?mode}
\else
  \echo 'owner-role.sql: give -v mode=fresh (an empty database) or -v mode=handover (a database the admin migrated)'
  SELECT 1/0 AS no_mode_given;
\endif
BEGIN;
-- step 4 takes every table's lock until COMMIT while the job runner is live: wait at most 10 s for one, then stop (nothing
-- changed); run it again at a quieter minute
SET LOCAL lock_timeout = '10s';
SELECT set_config('xr_owner_role.mode', :'mode', true) AS mode;
DO $owner$
DECLARE
  mode text := current_setting('xr_owner_role.mode');
  admin text := current_user;
  r record; login text; attrs text; others text[]; spaces text[]; want_cr boolean := (current_setting('xr_owner_role.mode') = 'fresh');
BEGIN
  IF mode NOT IN ('fresh', 'handover') THEN
    RAISE EXCEPTION 'owner-role.sql: mode must be fresh or handover, not %', mode;
  END IF;
  IF admin IN ('xr_owner', 'xr_owner_a', 'xr_owner_b') OR admin LIKE 'xr\_app%' OR admin IN ('xr_data', 'xr_staff_bypass', 'xr_wall_reader', 'xr_case_lookup') THEN
    RAISE EXCEPTION 'owner-role.sql: run as the admin (the RDS master user), not as %', admin;
  END IF;
  IF mode = 'fresh' AND EXISTS (SELECT 1 FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relname = '_prisma_migrations') THEN
    RAISE EXCEPTION 'owner-role.sql: this database has been migrated already; run mode=handover';
  END IF;
  -- PF-12's loop guard: on RDS the reader may have been made a member of the admin (PF-8b F5). Then the admin cannot also
  -- be a member of xr_owner, which will be a member of the reader (0LP01). Stop before anything changes.
  IF EXISTS (WITH RECURSIVE up(oid) AS (SELECT m.roleid FROM pg_auth_members m JOIN pg_roles w ON w.oid = m.member WHERE w.rolname = 'xr_wall_reader'
                                        UNION SELECT m.roleid FROM pg_auth_members m JOIN up ON m.member = up.oid)
             SELECT 1 FROM up JOIN pg_roles g ON g.oid = up.oid WHERE g.rolname = admin) THEN
    RAISE EXCEPTION 'owner-role.sql stopped: role xr_wall_reader is a member of role %', admin
      USING HINT = format('Run REVOKE %I FROM xr_wall_reader once as %I (PF-12''s own hint), then run this again.', admin, admin);
  END IF;

  -- 1. the owner role; its attributes follow the mode (fresh: what PF-12 and CS-W1 need; handover: none of them)
  --    (ALTER ROLE names an attribute only when it must change: PostgreSQL 16+ lets only a role with BYPASSRLS name
  --    BYPASSRLS, and only a superuser name SUPERUSER or REPLICATION, even to restate them; staging's admin has no BYPASSRLS)
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'xr_owner') THEN
    EXECUTE 'CREATE ROLE xr_owner NOLOGIN NOSUPERUSER NOREPLICATION NOCREATEDB '
      || CASE WHEN want_cr THEN 'CREATEROLE BYPASSRLS' ELSE 'NOCREATEROLE NOBYPASSRLS' END;
  ELSE
    SELECT concat_ws(' ', CASE WHEN rolcanlogin THEN 'NOLOGIN' END, CASE WHEN rolcreatedb THEN 'NOCREATEDB' END,
                     CASE WHEN rolcreaterole <> want_cr THEN CASE WHEN want_cr THEN 'CREATEROLE' ELSE 'NOCREATEROLE' END END,
                     CASE WHEN rolbypassrls <> want_cr THEN CASE WHEN want_cr THEN 'BYPASSRLS' ELSE 'NOBYPASSRLS' END END)
      INTO attrs FROM pg_roles WHERE rolname = 'xr_owner';
    IF attrs LIKE '%BYPASSRLS%' AND NOT (SELECT rolbypassrls FROM pg_roles WHERE rolname = admin) THEN
      RAISE EXCEPTION 'owner-role.sql stopped: xr_owner''s BYPASSRLS must change (to %) and % has no BYPASSRLS to change it', CASE WHEN want_cr THEN 'on' ELSE 'off' END, admin
        USING HINT = 'Ask the tech lead: on Amazon RDS a role with BYPASSRLS (rds_superuser''s grant) makes that change once.';
    END IF;
    IF attrs <> '' THEN EXECUTE 'ALTER ROLE xr_owner ' || attrs; END IF;
  END IF;
  -- the admin: a member with xr_owner's rights (REASSIGN OWNED and ALTER DATABASE need them), for a person's emergency use
  EXECUTE format('GRANT xr_owner TO %I WITH INHERIT TRUE, SET TRUE', admin);

  -- 2. the two login roles; each session starts as xr_owner and has no rights of its own
  FOREACH login IN ARRAY ARRAY['xr_owner_a', 'xr_owner_b'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = login) THEN
      EXECUTE format('CREATE ROLE %I LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS', login);
    ELSE
      SELECT concat_ws(' ', CASE WHEN NOT rolcanlogin THEN 'LOGIN' END, CASE WHEN rolcreatedb THEN 'NOCREATEDB' END,
                       CASE WHEN rolcreaterole THEN 'NOCREATEROLE' END, CASE WHEN rolbypassrls THEN 'NOBYPASSRLS' END)
        INTO attrs FROM pg_roles WHERE rolname = login;
      IF attrs <> '' THEN EXECUTE format('ALTER ROLE %I ', login) || attrs; END IF;
    END IF;
    EXECUTE format('GRANT xr_owner TO %I WITH INHERIT FALSE, SET TRUE', login);
    EXECUTE format('ALTER ROLE %I SET role = %L', login, 'xr_owner');
  END LOOP;

  -- 3. the memberships the admin holds in the app's roles (PF-12: SET and INHERIT on xr_wall_reader, to hand it the wall
  --    functions), the same for xr_owner; never ADMIN (handover: no later migration grants or alters a role). Through the
  --    reader, xr_owner also keeps EXECUTE on the wall functions that migrations granted TO current_user (the admin).
  FOR r IN SELECT g.rolname, m.inherit_option, m.set_option FROM pg_auth_members m JOIN pg_roles g ON g.oid = m.roleid
           WHERE m.member = (SELECT oid FROM pg_roles WHERE rolname = admin)
             AND g.rolname IN ('xr_app', 'xr_data', 'xr_staff_bypass', 'xr_wall_reader', 'xr_case_lookup')
             AND (m.inherit_option OR m.set_option) LOOP
    EXECUTE format('GRANT %I TO xr_owner WITH INHERIT %s, SET %s', r.rolname, CASE WHEN r.inherit_option THEN 'TRUE' ELSE 'FALSE' END, CASE WHEN r.set_option THEN 'TRUE' ELSE 'FALSE' END);
  END LOOP;

  -- 4. ownership: everything the admin owns in this database (tables, sequences, functions, types, schemas, the
  --    migrations table, the job runner's schema) and this database itself; an extension's own objects keep their owner. REASSIGN OWNED also moves every OTHER
  --    database and tablespace the admin owns (tried on PostgreSQL 18): those are handed back at once, in this same
  --    transaction.
  SELECT coalesce(array_agg(d.datname::text), '{}') INTO others FROM pg_database d
    WHERE d.datdba = (SELECT oid FROM pg_roles WHERE rolname = admin) AND d.datname <> current_database();
  SELECT coalesce(array_agg(t.spcname::text), '{}') INTO spaces FROM pg_tablespace t WHERE t.spcowner = (SELECT oid FROM pg_roles WHERE rolname = admin);
  EXECUTE format('REASSIGN OWNED BY %I TO xr_owner', admin);
  FOR i IN 1 .. coalesce(array_length(spaces, 1), 0) LOOP
    EXECUTE format('ALTER TABLESPACE %I OWNER TO %I', spaces[i], admin);
  END LOOP;
  FOR i IN 1 .. coalesce(array_length(others, 1), 0) LOOP
    EXECUTE format('ALTER DATABASE %I OWNER TO %I', others[i], admin);
  END LOOP;
  EXECUTE format('ALTER DATABASE %I OWNER TO xr_owner', current_database());   -- fresh: the public schema's CREATE comes with it

  -- 5. default privileges the admin set (PF-12: new tables, sequences and functions in public to xr_data and the reader)
  --    are set for xr_owner too, so the tables the next migrations make reach the same roles
  IF EXISTS (SELECT 1 FROM pg_default_acl d WHERE d.defaclrole = (SELECT oid FROM pg_roles WHERE rolname = admin) AND d.defaclnamespace = 0) THEN
    RAISE EXCEPTION 'owner-role.sql stopped: % has default privileges for every schema; no migration sets those, so ask the tech lead', admin;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_default_acl d, aclexplode(d.defaclacl) a WHERE d.defaclrole = (SELECT oid FROM pg_roles WHERE rolname = admin)
             AND (a.is_grantable OR d.defaclobjtype NOT IN ('r', 'S', 'f', 'T'))) THEN
    RAISE EXCEPTION 'owner-role.sql stopped: % has a default privilege WITH GRANT OPTION or on schemas; no migration sets those, so ask the tech lead', admin;
  END IF;
  FOR r IN SELECT n.nspname, d.defaclobjtype, a.privilege_type, a.grantee
           FROM pg_default_acl d JOIN pg_namespace n ON n.oid = d.defaclnamespace, aclexplode(d.defaclacl) a
           WHERE d.defaclrole = (SELECT oid FROM pg_roles WHERE rolname = admin) LOOP
    EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE xr_owner IN SCHEMA %I GRANT %s ON %s TO %s', r.nspname, r.privilege_type,
      CASE r.defaclobjtype WHEN 'r' THEN 'TABLES' WHEN 'S' THEN 'SEQUENCES' WHEN 'f' THEN 'FUNCTIONS' WHEN 'T' THEN 'TYPES' END,
      CASE WHEN r.grantee = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(r.grantee)) END);
  END LOOP;

  -- 6. what is true now, or stop: the admin owns nothing in this database; each login role starts as xr_owner
  IF EXISTS (SELECT 1 FROM pg_class c WHERE c.relowner = (SELECT oid FROM pg_roles WHERE rolname = admin) AND c.relnamespace NOT IN ('pg_catalog'::regnamespace, 'information_schema'::regnamespace))
     OR EXISTS (SELECT 1 FROM pg_proc p WHERE p.proowner = (SELECT oid FROM pg_roles WHERE rolname = admin) AND p.pronamespace NOT IN ('pg_catalog'::regnamespace, 'information_schema'::regnamespace)) THEN
    RAISE EXCEPTION 'owner-role.sql stopped: % still owns a table or function here', admin;
  END IF;
  IF (SELECT count(*) FROM pg_db_role_setting s JOIN pg_roles l ON l.oid = s.setrole
      WHERE l.rolname IN ('xr_owner_a', 'xr_owner_b') AND s.setdatabase = 0 AND 'role=xr_owner' = ANY (s.setconfig)) <> 2 THEN
    RAISE EXCEPTION 'owner-role.sql stopped: a login role does not start as xr_owner';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('xr_owner', 'xr_owner_a', 'xr_owner_b') AND (rolsuper OR rolreplication)) THEN
    RAISE EXCEPTION 'owner-role.sql stopped: an owner role is a superuser or may replicate; it was made outside this script';
  END IF;
  RAISE NOTICE 'owner-role.sql (%): xr_owner owns database %; xr_owner_a and xr_owner_b start as xr_owner; set their passwords with \password', mode, current_database();
END
$owner$;
COMMIT;
