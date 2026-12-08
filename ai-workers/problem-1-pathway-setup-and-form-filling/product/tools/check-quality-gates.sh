#!/usr/bin/env bash
# The test of L-PIPE9 P7 (P-946): ci.yml job "gates" blocks on eslint, npm audit, the migration check, the own-migration
# guard and the route sweep, and job "ci" (the check Mergify reads) needs it. Planted answers and throwaway copies under
# $TMPDIR; reads ci.yml; needs the studio's node_modules for the route-sweep cases (skipped with a FAIL if absent). US$0.
#   bash product/tools/check-quality-gates.sh
set -u
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/guard-test-lib.sh"
T=$(mktemp -d "${TMPDIR:-/tmp}/quality-gates.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }
trap 'rm -rf "$T"' EXIT
ROOTD="$(cd "$TOOLS/../../../.." && pwd)"; CI="$ROOTD/.github/workflows/ci.yml"; S="$ROOTD/ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio"
y() { [ "$1" = "$2" ] && echo 1 || echo 0; }
# ---- eslint-report.py
er() { python3 -I "$TOOLS/eslint-report.py" "$@" > "$T/out" 2>&1; echo $?; }
echo '[{"filePath":"/x/a.ts","messages":[]}]' > "$T/clean.json"
echo '[{"filePath":"/x/a.ts","messages":[{"ruleId":"no-unused-vars","line":3,"message":"x is unused"}]}]' > "$T/one.json"
echo 'Oops' > "$T/bad.json"
ok "G1 eslint: no finding beyond the baseline, exit 0" "$(y "$(er "$T/clean.json" 0)" 0)" "$(cat "$T/out")"
ok "G2 eslint: one finding fails, exit 1, an error annotation on its file and line" "$([ "$(er "$T/one.json" 1)" = 1 ] && grep -q '::error file=.*a.ts,line=3::' "$T/out" && echo 1 || echo 0)" "$(cat "$T/out")"
ok "G3 eslint: no readable report fails, exit 2 (never 0 findings)" "$(y "$(er "$T/bad.json" 2)" 2)" "$(cat "$T/out")"
ok "G4 eslint: exit 2 with no finding (a config error) fails" "$(y "$(er "$T/clean.json" 2)" 2)" "$(cat "$T/out")"
ok "G5 eslint: a missing file fails, exit 2" "$(y "$(er "$T/none.json" 0)" 2)" "$(cat "$T/out")"
# ---- ci.yml: the job is blocking and the gate reads it
job() { awk -v j="  $1:" '$0==j{f=1;print;next} f&&/^  [a-z][a-z-]*:$/{f=0} f' "$CI"; }
job gates > "$T/gates"; job ci > "$T/ci"
ok "G6 ci.yml has job gates with the five checks" "$(for k in migration-check.py own-migration-guard.py route-sweep.ts 'npm-audit-report.py.*--block' eslint-report.py; do grep -q -- "$k" "$T/gates" || { echo 0; exit; }; done; echo 1)" "$(head -3 "$T/gates")"
ok "G7 job gates holds no continue-on-error (nothing in it only reports)" "$(grep -q 'continue-on-error' "$T/gates" && echo 0 || echo 1)"
ok "G8 job ci needs gates and requires success off the docs route" "$(grep -q 'needs: \[.*gates' "$T/ci" && grep -q 'needs.gates.result }}" = success' "$T/ci" && echo 1 || echo 0)"
ok "G9 job gates runs the self-tests before the checks (a broken checker never passes)" "$(grep -q 'migration-check.py" --self-test' "$T/gates" && grep -q 'route-sweep.ts --self-test' "$T/gates" && echo 1 || echo 0)"
ok "G15 a gates step that runs cd \"\$S\" names no relative \"\$P/...\" after it (#5888's first run: eslint-report.py not found, exit 2)" "$(ROOTD="$ROOTD" python3 -I - <<'PY2'
import os, re, yaml
steps = yaml.safe_load(open(os.path.join(os.environ["ROOTD"], ".github/workflows/ci.yml")))["jobs"]["gates"]["steps"]
bad = [s.get("name") for s in steps if isinstance(s.get("run"), str) and re.search(r'^\s*cd "\$S"', s["run"], re.M)
       and re.search(r'(?<!/)"\$P/', s["run"].split('cd "$S"', 1)[1])]
print(0 if bad else 1)
PY2
)"
ok "G10 the report-only copies are gone (studio-lint.yml, studio-audit.yml, safety.yml job safety)" "$([ ! -e "$ROOTD/.github/workflows/studio-lint.yml" ] && [ ! -e "$ROOTD/.github/workflows/studio-audit.yml" ] && ! grep -q '^  safety:$' "$ROOTD/.github/workflows/safety.yml" && echo 1 || echo 0)"
ok "G11 the own-migration guard is no longer report-only in job fast" "$(job fast | grep -q 'own-migration-guard.py"$' && echo 0 || echo 1)"
# ---- the route sweep's baseline, on a copy of the real app (mutation: a held route dropped, a new open write)
if [ -x "$S/node_modules/.bin/tsx" ]; then
  rs() { ( cd "$S" && ./node_modules/.bin/tsx "$@" ) > "$T/out" 2>&1; echo $?; }
  ok "G12 the route sweep passes on the app as it is" "$(y "$(rs tools/safety/route-sweep.ts)" 0)" "$(tail -3 "$T/out")"
  sed '/"POST \/api\/portal\/session\/end": "unreviewed/d' "$S/tools/safety/route-sweep.ts" > "$S/tools/safety/.rs-mutant.ts"
  ok "G13 mutation: one held route dropped from BASELINE fails the sweep, naming it" "$([ "$(rs tools/safety/.rs-mutant.ts)" = 1 ] && grep -q 'unguarded write: POST /api/portal/session/end' "$T/out" && echo 1 || echo 0)" "$(tail -3 "$T/out")"
  rm -f "$S/tools/safety/.rs-mutant.ts"
  mkdir -p "$T/api" && cp -R "$S/api/src" "$T/api/src" && printf '%s\n' 'import { Controller, Post } from "@nestjs/common";' '@Controller("api/public/p7-planted") export class P7Planted { @Post() go() { return 1; } }' > "$T/api/src/p7-planted.ts"
  ok "G14 mutation: a new open write fails the sweep" "$([ "$(rs tools/safety/route-sweep.ts "$T/api/src")" = 1 ] && grep -q 'POST /api/public/p7-planted' "$T/out" && echo 1 || echo 0)" "$(tail -3 "$T/out")"
else
  ok "G12-14 the route-sweep cases need the studio's node_modules (npm ci --ignore-scripts)" 0
fi
finish
