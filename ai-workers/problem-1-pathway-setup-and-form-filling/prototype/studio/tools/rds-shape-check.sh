#!/bin/bash
# PF-8b F4 (RDS; R1.13, R1.15): every migration applied from empty on a PostgreSQL 18 cluster shaped like Amazon RDS, where
# the migrating user is NOT a superuser (RDS's admin is rds_superuser: CREATEROLE, CREATEDB, BYPASSRLS) and the server logs
# tersely (the estate's parameter group). Then the walls are checked as xr_app, and two stop paths: an admin without
# BYPASSRLS and a server that does not log tersely must stop at PF-12 with its message, leaving no role behind.
# A throwaway cluster on its own port (initdb as the postgres user: a cloud lane or a Linux machine with postgresql-18),
# removed at the end; the lane's own cluster on 54329 is never touched. Exit 0 only when every line passes. US$0.
# RDS-OWNER-LOGIN-ROLE: the admin applies the migrations up to CS-W1 (the two that make roles: a role's maker keeps ADMIN
# on it), then makes the owner role (deploy/owner-role.sql, a person's step); every later migration and every check then
# runs as the owner's login role xr_owner_a (each session starts as xr_owner: no CREATEROLE, BYPASSRLS or CREATEDB, ADMIN
# on no role), and the server's own connection log shows no xr_admin session from then on. A second cluster is shaped
# like staging (the admin applied all but the last 3) and ends with the same rights and memberships as the first.
#   bash studio/tools/rds-shape-check.sh [port]      (default 15401, below the ephemeral port range; uses ports port..port+5)
set -uo pipefail
STUDIO=$(cd "$(dirname "$0")/.." && pwd); PORT=${1:-15401}   # below the ephemeral range (32768+): a client socket never holds it
PGBIN=${PGBIN:-$(dirname "$(readlink -f "$(command -v initdb 2>/dev/null || echo /usr/lib/postgresql/18/bin/initdb)")")}
AS_PG=(); [ "$(id -u)" = 0 ] && AS_PG=(runuser -u postgres --)
fails=0; ok() { if [ "$2" = "$3" ]; then echo "PASS $1"; else echo "FAIL $1: got [$2], want [$3]"; fails=$((fails + 1)); fi; }
start() { # port bypass|nobypass terse|verbose
  local d=/tmp/rds-shape-$1 attr="LOGIN CREATEROLE CREATEDB NOSUPERUSER"; [ "$2" = bypass ] && attr="$attr BYPASSRLS"
  rm -rf "$d"; mkdir -p "$d"; [ "$(id -u)" = 0 ] && chown postgres "$d"
  "${AS_PG[@]}" "$PGBIN/initdb" -D "$d/data" -U postgres -A trust -E UTF8 --locale=C.UTF-8 >/dev/null || return 1
  # small, so several throwaway clusters fit beside the lane's own; one retry (a port or shared memory still being freed)
  local o="-p $1 -k $d -c listen_addresses=127.0.0.1 -c log_error_verbosity=$3 -c shared_buffers=16MB -c max_connections=40 -c log_connections=authorization"
  "${AS_PG[@]}" "$PGBIN/pg_ctl" -D "$d/data" -o "$o" -l "$d/log" -w start >/dev/null \
    || { sleep 3; "${AS_PG[@]}" "$PGBIN/pg_ctl" -D "$d/data" -o "$o" -l "$d/log" -w start >/dev/null; } \
    || { tail -5 "$d/log" >&2; return 1; }
  for q in "CREATE ROLE rds_superuser NOLOGIN" "CREATE ROLE xr_admin $attr" "GRANT rds_superuser TO xr_admin WITH ADMIN OPTION" "CREATE DATABASE xr_rds OWNER xr_admin"; do
    psql -h 127.0.0.1 -p "$1" -U postgres -d postgres -qc "$q" || return 1; done
}
stop() { "${AS_PG[@]}" "$PGBIN/pg_ctl" -D "/tmp/rds-shape-$1/data" stop -m fast >/dev/null 2>&1; rm -rf "/tmp/rds-shape-$1"; }
OWNER=xr_owner_a   # the owner's login role; its sessions start as xr_owner (deploy/owner-role.sql)
# port [user] [config]: prisma migrate deploy as that user (default the owner's login role)
migrate() { (cd "$STUDIO" && DATABASE_URL="postgresql://${2:-$OWNER}@127.0.0.1:$1/xr_rds" timeout 600 ./node_modules/.bin/prisma migrate deploy ${3:+--config "$3"} 2>&1); }
# port: the person's step as the admin (deploy/owner-role.sql); prints its result and any error
# port split: a Prisma config holding only the migrations up to split (the admin's part); prints its path
subset() {
  local dir="$STUDIO/var/rds-shape-$1" m; rm -rf "$dir"; mkdir -p "$dir/migrations"; cp "$STUDIO/prisma/migrations/migration_lock.toml" "$dir/migrations/"
  for m in "$STUDIO"/prisma/migrations/2*/; do m=$(basename "$m"); [[ "$m" > "$2" ]] || cp -r "$STUDIO/prisma/migrations/$m" "$dir/migrations/"; done
  printf 'import { defineConfig } from "prisma/config";\nexport default defineConfig({ schema: "%s", migrations: { path: "%s" }, datasource: { url: process.env.DATABASE_URL ?? "" } });\n' \
    "$STUDIO/prisma/schema" "$dir/migrations" > "$dir.config.ts"
  echo "$dir.config.ts"
}
CSW1=20261118090000_csw1_firm_id   # the last migration that makes a role
owner_role() { psql -h 127.0.0.1 -p "$1" -d xr_rds -U xr_admin -v ON_ERROR_STOP=1 -qf "$STUDIO/deploy/owner-role.sql" 2>&1 | grep -E "ERROR|DETAIL|HINT|owner-role.sql:"; }
# port: how many sessions the admin has opened (the server's connection log); compared before and after the owner's work
admin_sessions() { grep -c 'connection authorized: user=xr_admin ' "/tmp/rds-shape-$1/log"; }
trap 'stop $PORT; stop $((PORT + 1)); stop $((PORT + 2)); stop $((PORT + 3)); stop $((PORT + 4)); stop $((PORT + 5)); rm -rf "$STUDIO/var/rds-shape-$PORT"* "$STUDIO/var/rds-shape-$((PORT + 5))"*' EXIT
a() { psql -h 127.0.0.1 -p "$PORT" -d xr_rds -At -U "$OWNER" -c "$1" 2>&1 | tail -1; }
sup() { psql -h 127.0.0.1 -p "$PORT" -d xr_rds -At -U postgres -c "$1" 2>&1 | tail -1; }   # the cluster's superuser: fixtures only
# one line for every membership among the app's and the owner's roles, with its options (md5)
MSIG="select md5(string_agg(m.roleid::regrole||'<'||m.member::regrole||':'||m.admin_option||m.inherit_option||m.set_option, ';' order by 1)) from pg_auth_members m
  where m.roleid::regrole::text like 'xr%' or m.member::regrole::text like 'xr%'"
# one line for the rights of the app's roles on every table, sequence and function in public, and their owners (md5)
SIG="select md5(string_agg(x, ';' order by x)) from (
  select c.relname||':'||pg_get_userbyid(c.relowner)||':'||r||':'||has_table_privilege(r, c.oid, 'SELECT')||has_table_privilege(r, c.oid, 'INSERT')||has_table_privilege(r, c.oid, 'UPDATE')||has_table_privilege(r, c.oid, 'DELETE')||has_table_privilege(r, c.oid, 'TRUNCATE')||has_table_privilege(r, c.oid, 'REFERENCES')||has_table_privilege(r, c.oid, 'TRIGGER') x
    from pg_class c, unnest(array['xr_owner','xr_app','xr_data','xr_staff_bypass','xr_wall_reader','xr_case_lookup']) r where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p','v','S') and c.relname <> '_prisma_migrations'
  union all select p.oid::regprocedure::text||':'||pg_get_userbyid(p.proowner)||':'||r||':'||has_function_privilege(r, p.oid, 'EXECUTE')
    from pg_proc p, unnest(array['xr_owner','xr_app','xr_data','xr_staff_bypass','xr_wall_reader','xr_case_lookup']) r where p.pronamespace = 'public'::regnamespace) s"
u() { psql -h 127.0.0.1 -p "$PORT" -d xr_rds -At -U xr_app -c "$1" 2>&1 | tail -1; }
uall() { psql -h 127.0.0.1 -p "$PORT" -d xr_rds -At -U xr_app -c "$1" 2>&1; }   # every line (an error's first line is the message)
has() { grep -q "$1" && echo 1 || echo 0; }

# --- the RDS shape: non-superuser admin with CREATEROLE, CREATEDB, BYPASSRLS; terse server logs
start "$PORT" bypass terse || { echo "FAIL the throwaway cluster did not start"; exit 1; }
out=$(migrate "$PORT" xr_admin "$(subset "$PORT" "$CSW1")")
ok "the admin applies the migrations up to CS-W1, the two that make roles among them" "$(echo "$out" | has 'All migrations have been successfully applied')" "1"
oo=$(owner_role "$PORT")
ok "owner-role.sql, run by the admin, makes the owner role and hands the database over" "$(echo "$oo" | has 'xr_owner owns database xr_rds')" "1"
admin_before=$(admin_sessions "$PORT")
ok "the owner's login role starts every session as xr_owner and has no rights of its own" \
  "$(a "select session_user||','||current_user||','||r.rolsuper||r.rolcreaterole||r.rolcreatedb||r.rolbypassrls||','||pg_has_role(session_user,'xr_owner','SET')||pg_has_role(session_user,'xr_owner','USAGE') from pg_roles r where r.rolname = session_user")" "xr_owner_a,xr_owner,falsefalsefalsefalse,truefalse"
ok "the migrating user (xr_owner) has none of SUPERUSER, CREATEROLE, BYPASSRLS, CREATEDB" "$(a "select rolsuper||','||rolcreaterole||','||rolbypassrls||','||rolcreatedb from pg_roles where rolname = current_user")" "false,false,false,false"
ok "xr_owner holds ADMIN on no role, and only the admin and the two login roles may act as it (break M1, M2)" \
  "$(a "select (select count(*) from pg_auth_members where member = 'xr_owner'::regrole and admin_option)||','||(select string_agg(distinct member::regrole::text, ' ' order by member::regrole::text) from pg_auth_members where roleid = 'xr_owner'::regrole)")" "0,xr_admin xr_owner_a xr_owner_b"
out=$(migrate "$PORT"); ok "every migration after CS-W1 applies as the owner's login role (prisma migrate deploy)" "$(echo "$out" | has 'All migrations have been successfully applied')" "1"
[ "$fails" = 0 ] || echo "$out" | grep -o 'message: "[^"]*"' | head -2
ok "roles: NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION; xr_app LOGIN INHERIT NOBYPASSRLS; only the two wall roles BYPASSRLS" \
  "$(a "select string_agg(rolname||':'||rolsuper||rolcreatedb||rolcreaterole||rolreplication||':'||rolcanlogin||':'||rolbypassrls||':'||rolinherit, ' ' order by rolname) from pg_roles where rolname in ('xr_app','xr_data','xr_staff_bypass','xr_wall_reader','xr_case_lookup')")" \
  "xr_app:falsefalsefalsefalse:true:false:true xr_case_lookup:falsefalsefalsefalse:false:false:true xr_data:falsefalsefalsefalse:false:false:true xr_staff_bypass:falsefalsefalsefalse:false:true:true xr_wall_reader:falsefalsefalsefalse:false:true:true"
ok "the reader holds no CREATE on public after the last hand-over; xr_app none either" "$(a "select has_schema_privilege('xr_wall_reader','public','CREATE')||','||has_schema_privilege('xr_app','public','CREATE')")" "false,false"
ok "xr_app cannot become the reader; it may SET ROLE to the logged bypass role only" "$(a "select pg_has_role('xr_app','xr_wall_reader','SET')||','||pg_has_role('xr_app','xr_staff_bypass','SET')||','||pg_has_role('xr_app','xr_staff_bypass','USAGE')")" "false,true,false"
sup "insert into platform_firm (id, key, operating_name, country_code, contact_email, updated_at) values ('11111111-1111-1111-1111-111111111111','walls-a','Firm A','CA','a@example.test',now()), ('22222222-2222-2222-2222-222222222222','walls-b','Firm B','CA','b@example.test',now())" >/dev/null
ok "walls: xr_app with no firm reads no firm" "$(u 'select count(*) from platform_firm')" "0"
ok "walls: xr_app as firm A reads only firm A" "$(u "select set_config('app.firm_id','11111111-1111-1111-1111-111111111111',false); select string_agg(key, ',') from platform_firm")" "walls-a"
ok "walls: xr_app as firm A changes none of firm B's rows" "$(u "select set_config('app.firm_id','11111111-1111-1111-1111-111111111111',false); update platform_firm set operating_name = 'x' where key = 'walls-b'")" "UPDATE 0"
ok "walls: xr_app cannot turn row security off for itself" "$(uall 'set row_security = off; select count(*) from platform_firm' | has 'would be affected by row-level security')" "1"
ok "walls: xr_app cannot disable a wall, create a table or skip triggers" \
  "$(uall 'alter table platform_firm disable row level security' | has 'must be owner'),$(uall 'create table x_probe (i int)' | has 'permission denied for schema public'),$(uall 'set session_replication_role = replica' | has 'permission denied')" "1,1,1"
# review B1: the reader's functions keep the owner's table rights they used by membership (pf15's limit tables lost them
# on xr_data): every table in public readable and writable by the reader, and the two calls that failed work.
ok "the reader may read and write every table in public (what its membership gave; never ownership)" \
  "$(a "select count(*) from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not has_table_privilege('xr_wall_reader', c.oid, 'SELECT,INSERT,UPDATE,DELETE')")" "0"
ok "the reader owns no table" "$(a "select count(*) from pg_tables where tableowner = 'xr_wall_reader'")" "0"
ok "a limit check (platform_entitlement_limit) runs as xr_app" \
  "$(uall "select set_config('app.firm_id','11111111-1111-1111-1111-111111111111',false); select count(*) from platform_entitlement_limit('walls-a', 'ACTIVE_INDIVIDUAL_CASES', now(), now())" | has 'ERROR'),$(uall "select set_config('app.firm_id','11111111-1111-1111-1111-111111111111',false); select count(*) from platform_entitlement_limit('walls-a', 'ACTIVE_INDIVIDUAL_CASES', now(), now())" | tail -1 | grep -cE '^[0-9]+$')" "0,1"
ok "a staff limit change (platform_limit_change insert as the bypass role) applies through the reader's triggers" \
  "$(uall "set role xr_staff_bypass; insert into platform_limit_change (id, plan_id, metric, new_value, reason, approved_by, approved_at) select gen_random_uuid(), id, 'ACTIVE_INDIVIDUAL_CASES', 4242, 'rds-shape check', 'staff:rds-shape-check', now() from platform_plan limit 1" | tail -1),$(sup "select count(*) from platform_plan_limit where limit_value = 4242")" "INSERT 0 1,1"
ok "terse error logs: the server's setting stands for xr_app" "$(u 'show log_error_verbosity')" "terse"
fresh_sig=$(a "$SIG"); [[ "$fresh_sig" =~ ^[0-9a-f]{32}$ ]] || fresh_sig="no signature: $fresh_sig"
fresh_msig=$(a "$MSIG"); [[ "$fresh_msig" =~ ^[0-9a-f]{32}$ ]] || fresh_msig="no signature: $fresh_msig"
ok "the F4 checksums are the files' (prisma migrate status)" "$( (cd "$STUDIO" && DATABASE_URL="postgresql://$OWNER@127.0.0.1:$PORT/xr_rds" ./node_modules/.bin/prisma migrate status 2>&1) | has 'Database schema is up to date')" "1"
ok "xr_owner owns every table and function in public (extensions aside) but the reader's and the case lookup's; the admin owns nothing there" \
  "$(a "select count(*) filter (where o not in ('xr_owner','xr_wall_reader','xr_case_lookup'))||','||count(*) filter (where o = 'xr_admin') from (select pg_get_userbyid(relowner) o from pg_class c where relnamespace = 'public'::regnamespace and not exists (select 1 from pg_depend d where d.classid = 'pg_class'::regclass and d.objid = c.oid and d.deptype = 'e') union all select pg_get_userbyid(proowner) from pg_proc p where pronamespace = 'public'::regnamespace and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')) x")" "0,0"
ok "the admin opened no session from the owner role's making to here (server connection log)" "$(admin_sessions "$PORT")" "$admin_before"
# review I1: staging's admin has no BYPASSRLS (RUNBOOK-secrets.md §4); run again by such an admin, it passes and changes nothing
sup "ALTER ROLE xr_admin NOBYPASSRLS" >/dev/null
ok "owner-role.sql run again (admin without BYPASSRLS) passes and changes no right or membership" \
  "$(owner_role "$PORT" | has 'xr_owner owns database xr_rds'),$(a "$SIG"),$(a "$MSIG")" "1,$fresh_sig,$fresh_msig"

# --- stop paths: never a weaker wall
start $((PORT + 1)) nobypass terse || { echo "FAIL the second cluster did not start"; exit 1; }
out=$(migrate $((PORT + 1)) xr_admin)
ok "an admin without BYPASSRLS stops at PF-12, naming the role" "$(echo "$out" | has 'PF-12 stopped: xr_admin cannot create role xr_staff_bypass')" "1"
ok "…and leaves no role behind (the block is one statement)" "$(psql -h 127.0.0.1 -p $((PORT + 1)) -d xr_rds -At -U xr_admin -c "select count(*) from pg_roles where rolname in ('xr_app','xr_data','xr_staff_bypass','xr_wall_reader','xr_case_lookup')")" "0"
start $((PORT + 2)) bypass verbose || { echo "FAIL the third cluster did not start"; exit 1; }
out=$(migrate $((PORT + 2)) xr_admin)
ok "a server that does not log tersely stops at PF-12 (xr_app's terse logs cannot be set by a non-superuser)" "$(echo "$out" | has 'PF-12 stopped: xr_admin may not set log_error_verbosity')" "1"

# review M2 (break): a membership made outside the migration that gives xr_app more (here: in the admin role) stops PF-12
start $((PORT + 3)) bypass terse || { echo "FAIL the fourth cluster did not start"; exit 1; }
psql -h 127.0.0.1 -p $((PORT + 3)) -U postgres -d postgres -qc "CREATE ROLE xr_app LOGIN" -c "GRANT xr_admin TO xr_app" >/dev/null
out=$(migrate $((PORT + 3)) xr_admin)
ok "a pre-existing extra membership of xr_app (in the admin role) stops PF-12" "$(echo "$out" | has "PF-12 stopped: xr_app's role memberships are not as required")" "1"

# break N1: a chain through the bypass role (made before the migration) to rds_superuser stops PF-12 too
start $((PORT + 4)) bypass terse || { echo "FAIL the fifth cluster did not start"; exit 1; }
psql -h 127.0.0.1 -p $((PORT + 4)) -U xr_admin -d postgres -qc "CREATE ROLE xr_staff_bypass NOLOGIN BYPASSRLS" -c "GRANT rds_superuser TO xr_staff_bypass WITH SET TRUE" >/dev/null
out=$(migrate $((PORT + 4)) xr_admin)
ok "a pre-existing chain from xr_app's bypass role to rds_superuser stops PF-12" "$(echo "$out" | has "PF-12 stopped: xr_app's role memberships are not as required")" "1"

# --- staging's shape (RDS-OWNER-LOGIN-ROLE): the admin applied all but the last 3 migrations; owner-role.sql; the rest
# as the owner. It must end with the same rights, owners and memberships as the first cluster.
H=$((PORT + 5)); L="staging's shape (all but the last 3 by the admin)"
SPLIT=$(ls "$STUDIO/prisma/migrations" | grep '^2' | tail -4 | head -1)
h() { psql -h 127.0.0.1 -p "$H" -d xr_rds -At -U "$OWNER" -c "$1" 2>&1 | tail -1; }
hsup() { psql -h 127.0.0.1 -p "$H" -d xr_rds -At -U postgres -c "$1" 2>&1 | tail -1; }
hall() { psql -h 127.0.0.1 -p "$H" -d xr_rds -At -U xr_app -c "$1" 2>&1; }
start "$H" bypass terse || { echo "FAIL the sixth cluster did not start"; exit 1; }
out=$(migrate "$H" xr_admin "$(subset "$H" "$SPLIT")")
ok "$L: the admin applied every migration up to $SPLIT" "$(echo "$out" | has 'All migrations have been successfully applied')" "1"
hsup "ALTER ROLE xr_admin NOBYPASSRLS" >/dev/null   # review I1: as staging's admin
ok "$L: owner-role.sql hands the database over (admin without BYPASSRLS)" "$(owner_role "$H" | has 'xr_owner owns database xr_rds')" "1"
hadmin=$(admin_sessions "$H")
out=$(migrate "$H"); ok "$L: the last migrations apply as the owner's login role" "$(echo "$out" | has 'All migrations have been successfully applied')" "1"
[ "$(echo "$out" | has 'All migrations')" = 1 ] || echo "$out" | grep -E 'Migration name|message|ERROR' | head -4
ok "$L: prisma migrate status as the owner: up to date" "$( (cd "$STUDIO" && DATABASE_URL="postgresql://$OWNER@127.0.0.1:$H/xr_rds" ./node_modules/.bin/prisma migrate status 2>&1) | has 'Database schema is up to date')" "1"
ok "$L: every role's rights on every table, sequence and function, and every owner, are the first cluster's" "$(h "$SIG")" "$fresh_sig"
ok "$L: every membership among the app's and the owner's roles is the first cluster's" "$(h "$MSIG")" "$fresh_msig"
ok "$L: the sealed-store count runs for the owner (PF-8s part 3b)" "$(h "select has_function_privilege('platform_sealed_store_counts(text)', 'EXECUTE')")" "t"
hsup "insert into platform_firm (id, key, operating_name, country_code, contact_email, updated_at) values ('11111111-1111-1111-1111-111111111111','walls-a','Firm A','CA','a@example.test',now()), ('22222222-2222-2222-2222-222222222222','walls-b','Firm B','CA','b@example.test',now())" >/dev/null
ok "$L: walls: xr_app as firm A reads only firm A, with no firm none" \
  "$(hall "select set_config('app.firm_id','11111111-1111-1111-1111-111111111111',false); select string_agg(key, ',') from platform_firm" | tail -1),$(hall 'select count(*) from platform_firm' | tail -1)" "walls-a,0"
ok "$L: the admin opened no session after the hand-over (server connection log)" "$(admin_sessions "$H")" "$hadmin"

# --- break M2, m1: roles made outside the script with something extra are refused, and nothing changes
hsup "GRANT xr_owner TO xr_app" >/dev/null
ok "a membership in xr_owner made outside the script stops owner-role.sql, naming it" "$(owner_role "$H" | has 'stopped: xr_app may act as xr_owner')" "1"
hsup "REVOKE xr_owner FROM xr_app" >/dev/null; hsup "GRANT xr_owner_a TO xr_app" >/dev/null
ok "a membership in a login role (a chain to xr_owner) stops it, naming the role (review r2 I5)" "$(owner_role "$H" | has 'stopped: xr_app may act as xr_owner')" "1"
hsup "REVOKE xr_owner_a FROM xr_app" >/dev/null; hsup "GRANT rds_superuser TO xr_owner_a" >/dev/null
ok "a login role holding more than SET on xr_owner stops it" "$(owner_role "$H" | has 'stopped: a login role holds more than SET on xr_owner')" "1"
hsup "REVOKE rds_superuser FROM xr_owner_a" >/dev/null; hsup "GRANT rds_superuser TO xr_owner" >/dev/null
ok "xr_owner in a role outside the app's stops it" "$(owner_role "$H" | has 'stopped: xr_owner holds ADMIN on, or a membership outside')" "1"
hsup "REVOKE rds_superuser FROM xr_owner" >/dev/null; hsup "ALTER ROLE xr_owner_b IN DATABASE xr_rds SET role = 'none'" >/dev/null
ok "a database-level start role that overrides xr_owner stops it" "$(owner_role "$H" | has 'stopped: a login role has a setting other than role=xr_owner')" "1"
hsup "ALTER ROLE xr_owner_b IN DATABASE xr_rds RESET role" >/dev/null; hsup "ALTER ROLE xr_owner_a SET search_path = x" >/dev/null
ok "any other setting on a login role (a planted search_path) stops it (break r2 m1)" "$(owner_role "$H" | has 'stopped: a login role has a setting other than role=xr_owner')" "1"
hsup "ALTER ROLE xr_owner_a RESET search_path" >/dev/null; hsup "CREATE DATABASE xr_other OWNER xr_owner" >/dev/null
ok "xr_owner owning another database stops it (break r2 m2)" "$(owner_role "$H" | has 'stopped: xr_owner owns another database (xr_other)')" "1"
hsup "DROP DATABASE xr_other" >/dev/null; hsup "GRANT xr_staff_bypass TO xr_owner WITH INHERIT TRUE, SET TRUE" >/dev/null
ok "xr_owner holding an app role the admin does not (the bypass role) stops it (break r2 m4)" "$(owner_role "$H" | has 'stopped: xr_owner holds ADMIN on, or a membership outside')" "1"
hsup "REVOKE xr_staff_bypass FROM xr_owner" >/dev/null; hsup "ALTER ROLE xr_owner_a VALID UNTIL '2030-01-01' CONNECTION LIMIT 0" >/dev/null
ok "an expiry and a connection limit on a login role are cleared (they would stop the job runner)" "$(owner_role "$H" | has 'xr_owner owns database xr_rds'),$(hsup "select coalesce(rolvaliduntil::text, 'none')||','||rolconnlimit from pg_roles where rolname = 'xr_owner_a'")" "1,infinity,-1"
hsup "CREATE DATABASE xr_empty OWNER xr_admin" >/dev/null
ok "on an empty database it stops before anything, naming CS-W1 (break r2 m3)" "$(psql -h 127.0.0.1 -p "$H" -d xr_empty -U xr_admin -v ON_ERROR_STOP=1 -qf "$STUDIO/deploy/owner-role.sql" 2>&1 | has 'stopped: the admin has not applied 20261118090000_csw1_firm_id')" "1"
ok "…and after the refusals every membership is still the first cluster's" "$(h "$MSIG")" "$fresh_msig"

echo "$([ "$fails" = 0 ] && echo "all passed" || echo "$fails failed")"
exit $((fails > 0))
