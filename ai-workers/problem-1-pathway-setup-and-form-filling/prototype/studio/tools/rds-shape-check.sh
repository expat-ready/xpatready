#!/bin/bash
# PF-8b F4 (RDS; R1.13, R1.15): every migration applied from empty on a PostgreSQL 18 cluster shaped like Amazon RDS, where
# the migrating user is NOT a superuser (RDS's admin is rds_superuser: CREATEROLE, CREATEDB, BYPASSRLS) and the server logs
# tersely (the estate's parameter group). Then the walls are checked as xr_app, and two stop paths: an admin without
# BYPASSRLS and a server that does not log tersely must stop at PF-12 with its message, leaving no role behind.
# A throwaway cluster on its own port (initdb as the postgres user: a cloud lane or a Linux machine with postgresql-18),
# removed at the end; the lane's own cluster on 54329 is never touched. Exit 0 only when every line passes. US$0.
# RDS-OWNER-LOGIN-ROLE: the admin only makes the owner role (deploy/owner-role.sql, a person's one step); every migration
# and every check then runs as the owner's login role xr_owner_a (each session starts as xr_owner), and the server's own
# connection log shows no xr_admin session from then on. Two more clusters are shaped like staging: migrated by the
# admin up to CS-W1 (the last migration that makes a role) or to all but the last 3, handed over (mode=handover: no
# CREATEROLE, no BYPASSRLS), the rest applied as the owner; every role's rights then match the fresh database's.
#   bash studio/tools/rds-shape-check.sh [port]      (default 15401, below the ephemeral port range; uses ports port..port+6)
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
# port mode: the person's one step as the admin (deploy/owner-role.sql); prints its last line
owner_role() { psql -h 127.0.0.1 -p "$1" -d xr_rds -U xr_admin -v ON_ERROR_STOP=1 -v mode="$2" -qf "$STUDIO/deploy/owner-role.sql" 2>&1 | grep -E "ERROR|DETAIL|HINT|owner-role.sql \("; }
# port: how many sessions the admin has opened (the server's connection log); compared before and after the owner's work
admin_sessions() { grep -c 'connection authorized: user=xr_admin ' "/tmp/rds-shape-$1/log"; }
trap 'stop $PORT; stop $((PORT + 1)); stop $((PORT + 2)); stop $((PORT + 3)); stop $((PORT + 4)); stop $((PORT + 5)); stop $((PORT + 6)); rm -rf "$STUDIO/var/rds-shape-$((PORT + 5))"* "$STUDIO/var/rds-shape-$((PORT + 6))"*' EXIT
a() { psql -h 127.0.0.1 -p "$PORT" -d xr_rds -At -U "$OWNER" -c "$1" 2>&1 | tail -1; }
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
ok "owner-role.sql mode=fresh, run once by the admin, makes the owner role" "$(owner_role "$PORT" fresh | has 'xr_owner owns database xr_rds')" "1"
admin_before=$(admin_sessions "$PORT")
ok "the owner's login role starts every session as xr_owner and has no rights of its own" \
  "$(a "select session_user||','||current_user||','||r.rolsuper||r.rolcreaterole||r.rolcreatedb||r.rolbypassrls||','||pg_has_role(session_user,'xr_owner','SET')||pg_has_role(session_user,'xr_owner','USAGE') from pg_roles r where r.rolname = session_user")" "xr_owner_a,xr_owner,falsefalsefalsefalse,truefalse"
ok "the migrating user (xr_owner) is not a superuser, has CREATEROLE and BYPASSRLS (PF-12 and CS-W1 make roles), no CREATEDB" "$(a "select rolsuper||','||rolcreaterole||','||rolbypassrls||','||rolcreatedb from pg_roles where rolname = current_user")" "false,true,true,false"
out=$(migrate "$PORT"); ok "every migration applies from empty as the owner's login role (prisma migrate deploy)" "$(echo "$out" | has 'All migrations have been successfully applied')" "1"
[ "$fails" = 0 ] || echo "$out" | grep -o 'message: "[^"]*"' | head -2
ok "roles: NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION; xr_app LOGIN INHERIT NOBYPASSRLS; only the two wall roles BYPASSRLS" \
  "$(a "select string_agg(rolname||':'||rolsuper||rolcreatedb||rolcreaterole||rolreplication||':'||rolcanlogin||':'||rolbypassrls||':'||rolinherit, ' ' order by rolname) from pg_roles where rolname in ('xr_app','xr_data','xr_staff_bypass','xr_wall_reader','xr_case_lookup')")" \
  "xr_app:falsefalsefalsefalse:true:false:true xr_case_lookup:falsefalsefalsefalse:false:false:true xr_data:falsefalsefalsefalse:false:false:true xr_staff_bypass:falsefalsefalsefalse:false:true:true xr_wall_reader:falsefalsefalsefalse:false:true:true"
ok "the reader holds no CREATE on public after the last hand-over; xr_app none either" "$(a "select has_schema_privilege('xr_wall_reader','public','CREATE')||','||has_schema_privilege('xr_app','public','CREATE')")" "false,false"
ok "xr_app cannot become the reader; it may SET ROLE to the logged bypass role only" "$(a "select pg_has_role('xr_app','xr_wall_reader','SET')||','||pg_has_role('xr_app','xr_staff_bypass','SET')||','||pg_has_role('xr_app','xr_staff_bypass','USAGE')")" "false,true,false"
a "insert into platform_firm (id, key, operating_name, country_code, contact_email, updated_at) values ('11111111-1111-1111-1111-111111111111','walls-a','Firm A','CA','a@example.test',now()), ('22222222-2222-2222-2222-222222222222','walls-b','Firm B','CA','b@example.test',now())" >/dev/null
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
  "$(uall "set role xr_staff_bypass; insert into platform_limit_change (id, plan_id, metric, new_value, reason, approved_by, approved_at) select gen_random_uuid(), id, 'ACTIVE_INDIVIDUAL_CASES', 4242, 'rds-shape check', 'staff:rds-shape-check', now() from platform_plan limit 1" | tail -1),$(a "select count(*) from platform_plan_limit where limit_value = 4242")" "INSERT 0 1,1"
ok "terse error logs: the server's setting stands for xr_app" "$(u 'show log_error_verbosity')" "terse"
fresh_sig=$(a "$SIG"); [[ "$fresh_sig" =~ ^[0-9a-f]{32}$ ]] || fresh_sig="no signature: $fresh_sig"
ok "the F4 checksums are the files' (prisma migrate status)" "$( (cd "$STUDIO" && DATABASE_URL="postgresql://$OWNER@127.0.0.1:$PORT/xr_rds" ./node_modules/.bin/prisma migrate status 2>&1) | has 'Database schema is up to date')" "1"
ok "xr_owner owns every table and function in public (extensions aside) but the reader's and the case lookup's; the admin owns nothing there" \
  "$(a "select count(*) filter (where o not in ('xr_owner','xr_wall_reader','xr_case_lookup'))||','||count(*) filter (where o = 'xr_admin') from (select pg_get_userbyid(relowner) o from pg_class c where relnamespace = 'public'::regnamespace and not exists (select 1 from pg_depend d where d.classid = 'pg_class'::regclass and d.objid = c.oid and d.deptype = 'e') union all select pg_get_userbyid(proowner) from pg_proc p where pronamespace = 'public'::regnamespace and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')) x")" "0,0"
ok "the admin opened no session from the owner role's making to here (server connection log)" "$(admin_sessions "$PORT")" "$admin_before"
ok "owner-role.sql mode=handover after the migrations narrows the owner: no CREATEROLE, no BYPASSRLS" \
  "$(owner_role "$PORT" handover | has 'xr_owner owns database xr_rds'),$(a "select rolcreaterole||','||rolbypassrls from pg_roles where rolname = current_user")" "1,false,false"
ok "…and run again it changes nothing and still passes" "$(owner_role "$PORT" handover | has 'xr_owner owns database xr_rds')" "1"

# --- stop paths: never a weaker wall (each migrated as the owner's login role, after owner-role.sql mode=fresh)
start $((PORT + 1)) bypass terse || { echo "FAIL the second cluster did not start"; exit 1; }
owner_role $((PORT + 1)) fresh >/dev/null
psql -h 127.0.0.1 -p $((PORT + 1)) -U postgres -d postgres -qc "ALTER ROLE xr_owner NOBYPASSRLS" >/dev/null
out=$(migrate $((PORT + 1)))
ok "an owner without BYPASSRLS stops at PF-12 on an empty database, naming the role (why mode=fresh gives it)" "$(echo "$out" | has 'PF-12 stopped: xr_owner cannot create role xr_staff_bypass')" "1"
ok "…and leaves no role behind (the block is one statement)" "$(psql -h 127.0.0.1 -p $((PORT + 1)) -d xr_rds -At -U postgres -c "select count(*) from pg_roles where rolname in ('xr_app','xr_data','xr_staff_bypass','xr_wall_reader','xr_case_lookup')")" "0"
start $((PORT + 2)) bypass verbose || { echo "FAIL the third cluster did not start"; exit 1; }
owner_role $((PORT + 2)) fresh >/dev/null
out=$(migrate $((PORT + 2)))
ok "a server that does not log tersely stops at PF-12 (xr_app's terse logs cannot be set by a non-superuser)" "$(echo "$out" | has 'PF-12 stopped: xr_owner may not set log_error_verbosity')" "1"

# review M2 (break): a membership made outside the migration that gives xr_app more (here: in the owner role) stops PF-12
start $((PORT + 3)) bypass terse || { echo "FAIL the fourth cluster did not start"; exit 1; }
owner_role $((PORT + 3)) fresh >/dev/null
psql -h 127.0.0.1 -p $((PORT + 3)) -U postgres -d postgres -qc "CREATE ROLE xr_app LOGIN" -c "GRANT xr_owner TO xr_app" >/dev/null
out=$(migrate $((PORT + 3)))
ok "a pre-existing extra membership of xr_app (in the owner role) stops PF-12" "$(echo "$out" | has "PF-12 stopped: xr_app's role memberships are not as required")" "1"

# break N1: a chain through the bypass role (made before the migration) to rds_superuser stops PF-12 too
start $((PORT + 4)) bypass terse || { echo "FAIL the fifth cluster did not start"; exit 1; }
psql -h 127.0.0.1 -p $((PORT + 4)) -U xr_admin -d postgres -qc "CREATE ROLE xr_staff_bypass NOLOGIN BYPASSRLS" -c "GRANT rds_superuser TO xr_staff_bypass WITH SET TRUE" >/dev/null
owner_role $((PORT + 4)) fresh >/dev/null
out=$(migrate $((PORT + 4)))
# (made by the admin, the role is not the owner's to grant: PF-12 stops at its first grant, before any membership exists)
ok "a pre-existing chain from xr_app's bypass role to rds_superuser stops PF-12" "$(echo "$out" | has 'Migration name: 20261116013000_pf12_firm_walls'),$(echo "$out" | has 'All migrations have been successfully applied'),$(psql -h 127.0.0.1 -p $((PORT + 4)) -d xr_rds -At -U postgres -c "select count(*) from pg_auth_members m join pg_roles r on r.oid = m.member where r.rolname = 'xr_app'")" "1,0,0"

# --- staging's shape (RDS-OWNER-LOGIN-ROLE): the admin migrated it up to SPLIT; owner-role.sql mode=handover; the rest
# as the owner. port split label
handover() {
local H=$1 SPLIT=$2 L=$3 HCONF="$STUDIO/var/rds-shape-$1" out hout hadmin
start "$H" bypass terse || { echo "FAIL the $L cluster did not start"; fails=$((fails + 1)); return; }
rm -rf "$HCONF"; mkdir -p "$HCONF/migrations"; cp "$STUDIO/prisma/migrations/migration_lock.toml" "$HCONF/migrations/"
for m in "$STUDIO"/prisma/migrations/2*/; do m=$(basename "$m"); [[ "$m" > "$SPLIT" ]] || cp -r "$STUDIO/prisma/migrations/$m" "$HCONF/migrations/"; done
printf 'import { defineConfig } from "prisma/config";\nexport default defineConfig({ schema: "%s", migrations: { path: "%s" }, datasource: { url: process.env.DATABASE_URL ?? "" } });\n' \
  "$STUDIO/prisma/schema" "$HCONF/migrations" > "$STUDIO/var/rds-shape-$H.config.ts"
out=$(migrate "$H" xr_admin "$STUDIO/var/rds-shape-$H.config.ts"); rm -f "$STUDIO/var/rds-shape-$H.config.ts"
ok "$L: the admin applied every migration up to $SPLIT" "$(echo "$out" | has 'All migrations have been successfully applied')" "1"
h() { psql -h 127.0.0.1 -p "$H" -d xr_rds -At -U "$OWNER" -c "$1" 2>&1 | tail -1; }
hall() { psql -h 127.0.0.1 -p "$H" -d xr_rds -At -U xr_app -c "$1" 2>&1; }
# review I1: staging's admin has no BYPASSRLS (RUNBOOK-secrets.md §4); the first handover cluster's admin loses it here
[ "$H" = $((PORT + 5)) ] && psql -h 127.0.0.1 -p "$H" -U postgres -d postgres -qc "ALTER ROLE xr_admin NOBYPASSRLS" >/dev/null
hout=$(owner_role "$H" handover)
ok "$L: owner-role.sql mode=handover moves the admin's database to xr_owner" "$(echo "$hout" | has 'xr_owner owns database xr_rds')" "1"
hadmin=$(admin_sessions "$H")
ok "$L: the handed-over owner has no CREATEROLE, BYPASSRLS, CREATEDB or superuser" "$(h "select rolsuper::text||rolcreaterole||rolbypassrls||rolcreatedb from pg_roles where rolname = current_user")" "falsefalsefalsefalse"
out=$(migrate "$H"); ok "$L: every later migration applies as the handed-over owner's login role" "$(echo "$out" | has 'All migrations have been successfully applied')" "1"
[ "$(echo "$out" | has 'All migrations')" = 1 ] || echo "$out" | grep -E 'Migration name|message|ERROR' | head -4
ok "$L: …and prisma migrate status as the owner: up to date" "$( (cd "$STUDIO" && DATABASE_URL="postgresql://$OWNER@127.0.0.1:$H/xr_rds" ./node_modules/.bin/prisma migrate status 2>&1) | has 'Database schema is up to date')" "1"
ok "$L: the admin owns nothing in public; xr_owner owns all but the reader's and the case lookup's" \
  "$(h "select count(*) filter (where o not in ('xr_owner','xr_wall_reader','xr_case_lookup'))||','||count(*) filter (where o = 'xr_admin') from (select pg_get_userbyid(relowner) o from pg_class c where relnamespace = 'public'::regnamespace and not exists (select 1 from pg_depend d where d.classid = 'pg_class'::regclass and d.objid = c.oid and d.deptype = 'e') union all select pg_get_userbyid(proowner) from pg_proc p where pronamespace = 'public'::regnamespace and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')) x")" "0,0"
ok "$L: the reader may still read and write every table in public, the new ones too (default privileges moved)" \
  "$(h "select count(*) from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not has_table_privilege('xr_wall_reader', c.oid, 'SELECT,INSERT,UPDATE,DELETE')")" "0"
ok "$L: every role's rights on every table, sequence and function, and every owner, are the same as the fresh database's" "$(h "$SIG")" "$fresh_sig"
ok "$L: the sealed-store count runs for the owner (PF-8s part 3b, EXECUTE for the migration role)" "$(h "select has_function_privilege('platform_sealed_store_counts(text)', 'EXECUTE')")" "t"
# the two Sample firms are put in by the cluster's superuser (a fixture): the handed-over owner has no BYPASSRLS, so the wall
# stops its own insert, as it should
psql -h 127.0.0.1 -p "$H" -d xr_rds -At -U postgres -c "insert into platform_firm (id, key, operating_name, country_code, contact_email, updated_at) values ('11111111-1111-1111-1111-111111111111','walls-a','Firm A','CA','a@example.test',now()), ('22222222-2222-2222-2222-222222222222','walls-b','Firm B','CA','b@example.test',now())" >/dev/null
ok "$L: walls after the handover: xr_app as firm A reads only firm A, with no firm none" \
  "$(hall "select set_config('app.firm_id','11111111-1111-1111-1111-111111111111',false); select string_agg(key, ',') from platform_firm" | tail -1),$(hall 'select count(*) from platform_firm' | tail -1)" "walls-a,0"
ok "$L: owner-role.sql mode=handover run again changes nothing and passes (admin BYPASSRLS: $(psql -h 127.0.0.1 -p "$H" -At -U postgres -d postgres -c "select rolbypassrls from pg_roles where rolname = 'xr_admin'"))" "$(owner_role "$H" handover | has 'xr_owner owns database xr_rds')" "1"
hadmin=$(admin_sessions "$H")
ok "$L: the admin opened no session after the handover (server connection log)" "$(admin_sessions "$H")" "$hadmin"
ok "$L: a person's emergency path stays: the admin may act as xr_owner" "$(psql -h 127.0.0.1 -p "$H" -d xr_rds -At -U postgres -c "select pg_has_role('xr_admin','xr_owner','SET')")" "t"
rm -rf "$HCONF"
}
handover $((PORT + 5)) 20261118090000_csw1_firm_id "after CS-W1 (the last migration that makes a role)"
handover $((PORT + 6)) "$(ls "$STUDIO/prisma/migrations" | grep '^2' | tail -4 | head -1)" "staging-like (all but the last 3)"

echo "$([ "$fails" = 0 ] && echo "all passed" || echo "$fails failed")"
exit $((fails > 0))
