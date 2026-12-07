#!/bin/zsh
# Product Studio prototype: one launch command.  zsh ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/start.sh
# Starts the local PostgreSQL 18 demo cluster (127.0.0.1:54329, only while you use it), applies the database migrations,
# builds the web app and starts the API that serves it on http://localhost:4400. Stop with:  zsh .../studio/stop.sh
# P-82: packages come from the committed lockfile — tools/deps-fresh.sh runs npm ci when it changed (.tools stays optional).
set -e
STUDIO="${0:A:h}"; ROOT="${STUDIO:h:h:h:h}"
export PATH="$ROOT/.tools/node-v24.21.0/bin:/opt/homebrew/opt/postgresql@18/bin:$PATH"
PGDATA="${PGDATA:-$ROOT/.tools/solution-1-prototype/pg18-data}"
if pg_ctl -D "$PGDATA" status >/dev/null 2>&1; then echo "database already running"; else LC_ALL=en_US.UTF-8 pg_ctl -D "$PGDATA" -l "$PGDATA/server.log" -w start >/dev/null && echo "database started (127.0.0.1:54329)" || { echo "no local cluster at $PGDATA — on a cloud clone run product/tools/cloud-setup.sh first"; exit 1; }; fi
cd "$STUDIO"
bash tools/deps-fresh.sh   # npm ci when node_modules is missing or package-lock.json changed since it was installed (Lead 3, 25 Nov)
./node_modules/.bin/prisma migrate deploy >/dev/null && ./node_modules/.bin/prisma generate >/dev/null && echo "database schema up to date"
bash tools/web-fresh.sh build || echo "web build failed: isolated copies will refuse to start until it builds"   # builds web/dist and stamps what it was built from (QA-181: isolated.sh checks the stamp)
mkdir -p var
export PLATFORM_SAMPLE_SEED="${PLATFORM_SAMPLE_SEED:-on}"   # CS-W1 (Lead 61, #1872): the Sample firms exist on the demo, CI and every copy; never in a production configuration
export PLATFORM_IDENTITY="${PLATFORM_IDENTITY:-local}"     # CS-C1s (P-711 ruling, Lead 84): the staff sign-in stand-in on the demo, so firm staff can sign in (else 403 LOCAL_SIGN_IN_OFF); refused outside PLATFORM_ENVIRONMENT=local
export PLATFORM_SYSTEM_IDENTITY="${PLATFORM_SYSTEM_IDENTITY:-local}"   # PF-17 part 4 (Lead 26 on #3470): our own staff's sign-in stand-in on the demo, with two Sample staff (ops.sample@, support.sample@expatready.example.com); refused outside PLATFORM_ENVIRONMENT=local
export PLATFORM_ENVIRONMENT="${PLATFORM_ENVIRONMENT:-local}"   # PF-24w: required, no default in the app; the Mac demo is local (an exported value wins, break m1)
zsh tools/restart-api.sh >/dev/null || { echo "api did not start"; exit 1; }   # review nit 1 on QA-908: a failed start still ends start.sh red
echo "Product Studio: http://localhost:${STUDIO_PORT:-4400}"
# QA-908 (R1.107, P-782 (1)): the five provincial streams on the demo, so Assess offers them; the same files and routes as
# tests/runtime/setup_provincial_streams.ts, skipped once released (data kept). Demo database only (a copy with its own
# DATABASE_URL is isolated.sh's); a refusal is printed and the demo still starts (data, not the app).
if [[ -z "$DATABASE_URL" && "${STUDIO_PORT:-4400}" == 4400 ]]; then
  streams_rc=0; streams=$(./node_modules/.bin/tsx --tsconfig api/tsconfig.json tools/demo-provincial-streams.ts 4400 xr_studio_demo 2>&1) || streams_rc=$?
  if (( streams_rc )); then print -r -- "$streams" | tail -8; else print -r -- "$streams" | tail -1; fi
fi
