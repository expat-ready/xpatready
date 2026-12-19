-- RDS-OWNER-LOGIN-ROLE (Lead 9, 14 Dec): the app's owner address signs in as a login role of its own, never as the RDS
-- admin (xr_admin), so RDS can rotate the admin's password without stopping the job runner or the migrations.
--
--   xr_owner              NOLOGIN NOCREATEROLE NOBYPASSRLS NOCREATEDB: owns the database, its tables and functions, runs
--                         every migration from CS-W1's successor on. Never signs in. Holds ADMIN on no role.
--   xr_owner_a, _b        LOGIN, no password here: each starts every session as xr_owner (ALTER ROLE ... SET role), so
--                         current_user is xr_owner in every migration and every object they make is xr_owner's. Two,
--                         so the password can change with no downtime (RUNBOOK-secrets.md §3's turns, §3a).
--   the admin             keeps xr_owner's rights (member, INHERIT and SET) for a person in an emergency only.
--
-- Run by a person, as the admin, with psql, in one transaction (nothing is left half-done on an error), on a database the
-- admin has migrated at least up to 20261118090000_csw1_firm_id (staging: all of it; an empty database: those first):
--   psql -v ON_ERROR_STOP=1 -f deploy/owner-role.sql "<admin address>"
-- Why the admin, not xr_owner, applies the migrations up to CS-W1: only two migrations make roles, and they need CREATEROLE
-- and BYPASSRLS: 20261116013000_pf12_firm_walls (xr_app, xr_data, xr_staff_bypass BYPASSRLS, xr_wall_reader BYPASSRLS)
-- and 20261118090000_csw1_firm_id (xr_case_lookup). On PostgreSQL 16+ the role that makes a role keeps ADMIN on it, granted
-- by the bootstrap superuser, which nobody on RDS can revoke (tried on PostgreSQL 18: "Only roles with privileges of role
-- postgres may revoke privileges granted by this role"). Made by xr_owner, they would let the owner's address make xr_app a
-- member of the BYPASSRLS reader (break M1). Every later migration applies as xr_owner without CREATEROLE or BYPASSRLS
-- (tools/rds-shape-check.sh). Run again, the script changes nothing new. Never a password or an address here: the person
-- sets each login role's password with psql's \password (typed, never shown), RUNBOOK-secrets.md §3a.
\set ON_ERROR_STOP on
BEGIN;
-- step 4 takes every table's lock until COMMIT while the job runner is live: wait at most 10 s for one, then stop (nothing
-- changed); a query on a table already locked waits until COMMIT (a second or so) or the stop; run it at a quiet minute
SET LOCAL lock_timeout = '10s';
DO $owner$
DECLARE
  admin text := current_user;
  app_roles text[] := ARRAY['xr_app', 'xr_data', 'xr_staff_bypass', 'xr_wall_reader', 'xr_case_lookup'];
  r record; login text; attrs text; others text[]; spaces text[]; path text;
BEGIN
  IF admin IN ('xr_owner', 'xr_owner_a', 'xr_owner_b') OR admin = ANY (app_roles) THEN
    RAISE EXCEPTION 'owner-role.sql stopped: run as the admin (the RDS master user), not as %', admin;
  END IF;
  -- (EXECUTE: a plain reference to the table would fail on an empty database before this line could stop it, break r2 m3)
  IF to_regclass('public._prisma_migrations') IS NULL THEN path := NULL; ELSE
    EXECUTE 'SELECT max(migration_name) FROM _prisma_migrations WHERE migration_name = $1 AND finished_at IS NOT NULL AND rolled_back_at IS NULL'
      INTO path USING '20261118090000_csw1_firm_id';
  END IF;
  IF path IS NULL THEN
    RAISE EXCEPTION 'owner-role.sql stopped: the admin has not applied 20261118090000_csw1_firm_id here yet'
      USING HINT = 'Apply the migrations up to it as the admin first (the two that make roles), then run this.';
  END IF;
  -- PF-12's loop guard: on RDS the reader may have been made a member of the admin (PF-8b F5), directly or through another
  -- role. Then the admin cannot also be a member of xr_owner, which is a member of the reader (0LP01). Stop first.
  WITH RECURSIVE up(oid, path) AS (
      SELECT m.roleid, 'xr_wall_reader > ' || m.roleid::regrole::text FROM pg_auth_members m JOIN pg_roles w ON w.oid = m.member WHERE w.rolname = 'xr_wall_reader'
      UNION SELECT m.roleid, up.path || ' > ' || m.roleid::regrole::text FROM pg_auth_members m JOIN up ON m.member = up.oid)
    SELECT up.path INTO path FROM up JOIN pg_roles g ON g.oid = up.oid WHERE g.rolname = admin LIMIT 1;
  IF path IS NOT NULL THEN
    RAISE EXCEPTION 'owner-role.sql stopped: role xr_wall_reader is a member of role % (%)', admin, path
      USING HINT = 'Revoke the first membership of that chain once (PF-12''s own hint: the reader must not hold the admin), then run this again.';
  END IF;

  -- 1. the owner role: none of CREATEROLE, BYPASSRLS, CREATEDB, LOGIN. ALTER ROLE names an attribute only when it must
  --    change (PostgreSQL 16+: only a role with BYPASSRLS may name BYPASSRLS, only a superuser SUPERUSER or REPLICATION)
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'xr_owner') THEN
    CREATE ROLE xr_owner NOLOGIN NOSUPERUSER NOREPLICATION NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  ELSE
    SELECT concat_ws(' ', CASE WHEN rolcanlogin THEN 'NOLOGIN' END, CASE WHEN rolcreatedb THEN 'NOCREATEDB' END,
                     CASE WHEN rolcreaterole THEN 'NOCREATEROLE' END, CASE WHEN rolbypassrls THEN 'NOBYPASSRLS' END)
      INTO attrs FROM pg_roles WHERE rolname = 'xr_owner';
    IF attrs LIKE '%BYPASSRLS%' AND NOT (SELECT rolbypassrls FROM pg_roles WHERE rolname = admin) THEN
      RAISE EXCEPTION 'owner-role.sql stopped: xr_owner has BYPASSRLS and % has none to take it away', admin
        USING HINT = 'Ask the tech lead: xr_owner was made outside this script.';
    END IF;
    IF attrs <> '' THEN EXECUTE 'ALTER ROLE xr_owner ' || attrs; END IF;
  END IF;
  -- the admin: a member with xr_owner's rights (REASSIGN OWNED and ALTER DATABASE need them), for a person's emergency use
  EXECUTE format('GRANT xr_owner TO %I WITH INHERIT TRUE, SET TRUE', admin);

  -- 2. the two login roles; each session starts as xr_owner, has no rights of its own and no expiry
  FOREACH login IN ARRAY ARRAY['xr_owner_a', 'xr_owner_b'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = login) THEN
      EXECUTE format('CREATE ROLE %I LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS', login);
    ELSE
      SELECT concat_ws(' ', CASE WHEN NOT rolcanlogin THEN 'LOGIN' END, CASE WHEN rolcreatedb THEN 'NOCREATEDB' END,
                       CASE WHEN rolcreaterole THEN 'NOCREATEROLE' END, CASE WHEN rolbypassrls THEN 'NOBYPASSRLS' END,
                       CASE WHEN rolvaliduntil IS NOT NULL AND rolvaliduntil <> 'infinity' THEN 'VALID UNTIL ''infinity''' END,
                       CASE WHEN rolconnlimit <> -1 THEN 'CONNECTION LIMIT -1' END)
        INTO attrs FROM pg_roles WHERE rolname = login;
      IF attrs LIKE '%BYPASSRLS%' AND NOT (SELECT rolbypassrls FROM pg_roles WHERE rolname = admin) THEN
        RAISE EXCEPTION 'owner-role.sql stopped: % has BYPASSRLS and % has none to take it away', login, admin;
      END IF;
      IF attrs <> '' THEN EXECUTE format('ALTER ROLE %I ', login) || attrs; END IF;
    END IF;
    EXECUTE format('GRANT xr_owner TO %I WITH INHERIT FALSE, SET TRUE', login);
    EXECUTE format('ALTER ROLE %I SET role = %L', login, 'xr_owner');
  END LOOP;

  -- 3. the memberships the admin holds in the app's roles (PF-12: SET and INHERIT on xr_wall_reader, to hand it the wall
  --    functions; CS-W1: on xr_case_lookup), the same for xr_owner, never ADMIN. Through the reader, xr_owner also keeps
  --    EXECUTE on the wall functions that migrations granted TO current_user (the admin).
  FOR r IN SELECT g.rolname, m.inherit_option, m.set_option FROM pg_auth_members m JOIN pg_roles g ON g.oid = m.roleid
           WHERE m.member = (SELECT oid FROM pg_roles WHERE rolname = admin) AND g.rolname = ANY (app_roles)
             AND (m.inherit_option OR m.set_option) LOOP
    EXECUTE format('GRANT %I TO xr_owner WITH INHERIT %s, SET %s', r.rolname,
      CASE WHEN r.inherit_option THEN 'TRUE' ELSE 'FALSE' END, CASE WHEN r.set_option THEN 'TRUE' ELSE 'FALSE' END);
  END LOOP;

  -- 4. ownership: everything the admin owns in this database (tables, sequences, functions, types, schemas, the
  --    migrations table, the job runner's schema) and this database itself; an extension's own objects keep their owner.
  --    REASSIGN OWNED also moves every OTHER database and tablespace the admin owns (tried on PostgreSQL 18): those are
  --    handed back at once, in this same transaction.
  SELECT coalesce(array_agg(d.datname::text), '{}') INTO others FROM pg_database d
    WHERE d.datdba = (SELECT oid FROM pg_roles WHERE rolname = admin) AND d.datname <> current_database();
  SELECT coalesce(array_agg(t.spcname::text), '{}') INTO spaces FROM pg_tablespace t WHERE t.spcowner = (SELECT oid FROM pg_roles WHERE rolname = admin);
  EXECUTE format('REASSIGN OWNED BY %I TO xr_owner', admin);
  FOR i IN 1 .. coalesce(array_length(others, 1), 0) LOOP
    EXECUTE format('ALTER DATABASE %I OWNER TO %I', others[i], admin);
  END LOOP;
  FOR i IN 1 .. coalesce(array_length(spaces, 1), 0) LOOP
    EXECUTE format('ALTER TABLESPACE %I OWNER TO %I', spaces[i], admin);
  END LOOP;
  EXECUTE format('ALTER DATABASE %I OWNER TO xr_owner', current_database());

  -- 5. default privileges the admin set (PF-12: new tables, sequences and functions in public to xr_data and the reader)
  --    are set for xr_owner too, so the tables the next migrations make reach the same roles
  IF EXISTS (SELECT 1 FROM pg_default_acl d WHERE d.defaclrole = (SELECT oid FROM pg_roles WHERE rolname = admin) AND d.defaclnamespace = 0)
     OR EXISTS (SELECT 1 FROM pg_default_acl d, aclexplode(d.defaclacl) a WHERE d.defaclrole = (SELECT oid FROM pg_roles WHERE rolname = admin)
                AND (a.is_grantable OR d.defaclobjtype NOT IN ('r', 'S', 'f', 'T'))) THEN
    RAISE EXCEPTION 'owner-role.sql stopped: % has default privileges for every schema, WITH GRANT OPTION or on schemas; no migration sets those, so ask the tech lead', admin;
  END IF;
  FOR r IN SELECT n.nspname, d.defaclobjtype, a.privilege_type, a.grantee
           FROM pg_default_acl d JOIN pg_namespace n ON n.oid = d.defaclnamespace, aclexplode(d.defaclacl) a
           WHERE d.defaclrole = (SELECT oid FROM pg_roles WHERE rolname = admin) LOOP
    EXECUTE format('ALTER DEFAULT PRIVILEGES FOR ROLE xr_owner IN SCHEMA %I GRANT %s ON %s TO %s', r.nspname, r.privilege_type,
      CASE r.defaclobjtype WHEN 'r' THEN 'TABLES' WHEN 'S' THEN 'SEQUENCES' WHEN 'f' THEN 'FUNCTIONS' WHEN 'T' THEN 'TYPES' END,
      CASE WHEN r.grantee = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(r.grantee)) END);
  END LOOP;

  -- 6. what is true now, or stop (break M2, m1: roles made outside this script keep nothing extra)
  IF EXISTS (SELECT 1 FROM pg_class c WHERE c.relowner = (SELECT oid FROM pg_roles WHERE rolname = admin) AND c.relnamespace NOT IN ('pg_catalog'::regnamespace, 'information_schema'::regnamespace))
     OR EXISTS (SELECT 1 FROM pg_proc p WHERE p.proowner = (SELECT oid FROM pg_roles WHERE rolname = admin) AND p.pronamespace NOT IN ('pg_catalog'::regnamespace, 'information_schema'::regnamespace)) THEN
    RAISE EXCEPTION 'owner-role.sql stopped: % still owns a table or function here', admin;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('xr_owner', 'xr_owner_a', 'xr_owner_b') AND (rolsuper OR rolreplication)) THEN
    RAISE EXCEPTION 'owner-role.sql stopped: an owner role is a superuser or may replicate; it was made outside this script';
  END IF;
  -- who may act as xr_owner, by any chain of memberships (review r2 I5: through a login role too): the admin and the two
  -- login roles, nobody else (the admin's own members are the admin's business: PF-12 checks xr_app's)
  WITH RECURSIVE down(oid) AS (SELECT m.member FROM pg_auth_members m WHERE m.roleid = 'xr_owner'::regrole
      UNION SELECT m.member FROM pg_auth_members m JOIN down ON m.roleid = down.oid WHERE pg_get_userbyid(down.oid) <> admin)
    SELECT string_agg(DISTINCT down.oid::regrole::text, ', ') INTO path FROM down WHERE pg_get_userbyid(down.oid) NOT IN (admin, 'xr_owner_a', 'xr_owner_b');
  IF path IS NOT NULL THEN
    RAISE EXCEPTION 'owner-role.sql stopped: % may act as xr_owner (a membership made outside this script)', path;
  END IF;
  -- what the login roles hold: xr_owner (SET only), nothing else
  SELECT string_agg(m.member::regrole::text || ' in ' || m.roleid::regrole::text, ', ') INTO path FROM pg_auth_members m
    WHERE pg_get_userbyid(m.member) IN ('xr_owner_a', 'xr_owner_b')
      AND NOT (m.roleid = 'xr_owner'::regrole AND NOT m.admin_option AND NOT m.inherit_option AND m.set_option);
  IF path IS NOT NULL THEN
    RAISE EXCEPTION 'owner-role.sql stopped: a login role holds more than SET on xr_owner (%)', path;
  END IF;
  -- what xr_owner holds: the app roles' memberships copied from the admin (no more than the admin's), never ADMIN,
  -- nothing else (no rds_superuser) (break r2 m4)
  SELECT string_agg(m.roleid::regrole::text, ', ') INTO path FROM pg_auth_members m
    WHERE m.member = 'xr_owner'::regrole AND (m.admin_option OR NOT pg_get_userbyid(m.roleid) = ANY (app_roles)
      OR NOT EXISTS (SELECT 1 FROM pg_auth_members a WHERE a.member = (SELECT oid FROM pg_roles WHERE rolname = admin) AND a.roleid = m.roleid
                     AND (a.inherit_option OR NOT m.inherit_option) AND (a.set_option OR NOT m.set_option)));
  IF path IS NOT NULL THEN
    RAISE EXCEPTION 'owner-role.sql stopped: xr_owner holds ADMIN on, or a membership outside the app''s roles in: %', path;
  END IF;
  -- xr_owner owns no other database (break r2 m2: the login roles would act as its owner there)
  SELECT string_agg(d.datname::text, ', ') INTO path FROM pg_database d WHERE d.datdba = 'xr_owner'::regrole AND d.datname <> current_database();
  IF path IS NOT NULL THEN
    RAISE EXCEPTION 'owner-role.sql stopped: xr_owner owns another database (%)', path USING HINT = 'Ask the tech lead: xr_owner was made outside this script.';
  END IF;
  -- each login role has exactly one setting, role=xr_owner for every database, and nothing else (break r2 m1: a planted
  -- search_path, read-only default or time-out would stop migrations or the job runner)
  IF EXISTS (SELECT 1 FROM pg_db_role_setting s JOIN pg_roles l ON l.oid = s.setrole
             WHERE l.rolname IN ('xr_owner_a', 'xr_owner_b') AND (s.setdatabase <> 0 OR s.setconfig <> ARRAY['role=xr_owner'])) THEN
    RAISE EXCEPTION 'owner-role.sql stopped: a login role has a setting other than role=xr_owner'
      USING HINT = 'ALTER ROLE <it> [IN DATABASE <db>] RESET <setting>, as the admin, then run this again.';
  END IF;
  -- each login role starts as xr_owner, with no other setting of role (a database-level one would override it)
  IF (SELECT count(*) FROM pg_db_role_setting s JOIN pg_roles l ON l.oid = s.setrole
      WHERE l.rolname IN ('xr_owner_a', 'xr_owner_b') AND s.setdatabase = 0 AND 'role=xr_owner' = ANY (s.setconfig)) <> 2
     OR EXISTS (SELECT 1 FROM pg_db_role_setting s JOIN pg_roles l ON l.oid = s.setrole, unnest(s.setconfig) c
                WHERE l.rolname IN ('xr_owner_a', 'xr_owner_b') AND c LIKE 'role=%' AND (s.setdatabase <> 0 OR c <> 'role=xr_owner')) THEN
    RAISE EXCEPTION 'owner-role.sql stopped: a login role does not start as xr_owner (or a database-level setting overrides it)'
      USING HINT = 'ALTER ROLE <it> IN DATABASE <db> RESET role, as the admin, then run this again.';
  END IF;
  RAISE NOTICE 'owner-role.sql: xr_owner owns database %; xr_owner_a and xr_owner_b start as xr_owner; set their passwords with \password', current_database();
END
$owner$;
COMMIT;
