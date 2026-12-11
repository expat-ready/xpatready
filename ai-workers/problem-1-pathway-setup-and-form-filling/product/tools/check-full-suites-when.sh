#!/usr/bin/env bash
# Test of full-suites-when.py, pr-suites-plan.sh's full set and their pr-suites.yml wiring (L-PIPE8 P4): one change-kind
# fixture per case in a throwaway repository holding this branch's .mergify.yml. The whole set on head+main runs ONLY
# for the risky class (an auth path, a permission screen, a money path, a migration) or when main gained a migration
# since the PR's base; a routine app change, a record named for money and a PR that already merged that migration in
# keep their affected suites. Then the plan's full set on this repository, and the workflow passing full through.
#   bash product/tools/check-full-suites-when.sh      exit 0 when every case passes. US$0, no network.
set -u
TOOLS="$(cd "$(dirname "$0")" && pwd)"; ROOTD="$(cd "$TOOLS/../../../.." && pwd)"
pass=0; fail=0
ok() { if [ "$2" = 1 ]; then pass=$((pass + 1)); echo "PASS  $1"; else fail=$((fail + 1)); echo "FAIL  $1 — ${3:-}"; fi; }
T=$(mktemp -d "${TMPDIR:-/tmp}/fsw.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T"' EXIT
S=ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio; R=ai-workers/problem-1-pathway-setup-and-form-filling/product
G="$T/repo"; mkdir -p "$G" && cd "$G" && git init -q -b main && git config user.email t@t && git config user.name t
cp "$ROOTD/.mergify.yml" .mergify.yml; mkdir -p "$R/tools"; cp "$TOOLS/risk-suites.tsv" "$R/tools/risk-suites.tsv"; mkdir -p "$S/api/src" "$S/prisma/migrations/20261207100000_cases__first"; echo x > "$S/api/src/demo.ts"
echo 'SELECT 1;' > "$S/prisma/migrations/20261207100000_cases__first/migration.sql"; git add -A && git commit -qm main
pr() {  # pr <branch> <path>...: a PR from main changing these paths
  local b="$1"; shift; git checkout -q -B "$b" main; for f in "$@"; do mkdir -p "$(dirname "$f")"; echo "$b" >> "$f"; done
  git add -A && git commit -qm "$b"; git checkout -q main; }
fsw() { (cd "$G" && python3 -I "$TOOLS/full-suites-when.py" --main main --head "$1" 2>&1); }
want() {  # want <what> <branch> <true|false> [why regex]
  local out r; out=$(fsw "$2"); r=$?
  ok "$1: full=$3" "$([ $r = 0 ] && grep -qx "full=$3" <<< "$out" && { [ -z "${4:-}" ] || grep -qE "^why=.*$4" <<< "$out"; } && echo 1)" "exit $r: $out"; }

pr routine "$S/api/src/demo.ts" "$S/web/src/App.tsx"
want "a routine app change" routine false "routine"
pr auth "$S/api/src/platform/identity/guard.ts"
want "an auth path (platform/identity)" auth true "risky class .*identity/guard.ts"
pr perm "$S/web/src/modules/platform/permissions/page.tsx"
want "a permission screen" perm true "risky class"
pr money "$S/api/src/client-money/ledger.ts"
want "a money path" money true "risky class"
pr mig "$S/prisma/migrations/20261207110000_cases__mine/migration.sql"
want "a migration in the PR" mig true "risky class .*prisma/migrations"
pr record "$R/screens/FO-7/money-notes.md"
want "a record named for money" record false "routine"
pr tool "$R/tools/stripe-check.sh"
want "a pipeline tool named for stripe" tool false "routine"
# L-PIPE9 P10: risk-suites.tsv's "full" lines are the risky class too (walls core, schema); its unmarked lines are not
pr lock "$S/api/src/platform/firm-lock/lock.ts"
want "a tenant walls path (risk-suites.tsv full)" lock true "risk-suites.tsv full.*firm-lock/lock.ts \\(tenant\\)"
pr door "$S/api/src/features/case-firm-door.ts"
want "the case firm door (risk-suites.tsv full)" door true "risk-suites.tsv full"
pr schema "$S/prisma/schema/cases.prisma"
want "a schema file (risk-suites.tsv full)" schema true "migration\\)"
pr routes "$S/api/src/runtime/runtime.routes.ts"
want "a routes file (risk-suites.tsv line not marked full): its suites only" routes false "routine"
pr loosen "$S/api/src/platform/firm-lock/lock.ts" "$R/tools/risk-suites.tsv"
git checkout -q loosen && sed -i 's/\tfull$//' "$R/tools/risk-suites.tsv" && git commit -qam "drop full" && git checkout -q main
want "a PR that drops "full" from its own map: main's map still rules" loosen true "risk-suites.tsv full"

# main gains a migration after "routine" branched: routine's next run takes the whole set
git checkout -q main; mkdir -p "$S/prisma/migrations/20261207120000_cases__theirs"; echo 'SELECT 2;' > "$S/prisma/migrations/20261207120000_cases__theirs/migration.sql"
git add -A && git commit -qm theirs
want "a routine PR after main gained a migration since its base" routine true "main gained 1 migration.*20261207120000_cases__theirs"
git checkout -q routine && git merge -q --no-edit main && git checkout -q main
want "the same PR once it merged that main in (tested with the migration)" routine false "routine"
git checkout -q main; echo y >> "$S/api/src/demo.ts"; git add -A && git commit -qm "main moves, no migration"
pr routine2 "$S/api/src/demo2.ts"; git checkout -q main; echo z >> "$S/api/src/demo.ts"; git add -A && git commit -qm "main moves again"
want "main moved without a migration since the base" routine2 false "routine"

# fails closed
git checkout -q -B badmap main; printf 'tenant\t(unclosed\tcheck_x.ts\tfull\n' >> "$R/tools/risk-suites.tsv"; git commit -qam badmap; git checkout -q main
out=$(cd "$G" && python3 -I "$TOOLS/full-suites-when.py" --main badmap --head badmap 2>&1); r=$?
ok "a bad regex on a full line of main's map: exit 2" "$([ $r = 2 ] && echo 1)" "exit $r: $out"
out=$(fsw 0123456789abcdef0123456789abcdef01234567); r=$?
ok "a head that is not here: exit 2" "$([ $r = 2 ] && echo 1)" "exit $r: $out"
git checkout -q -B nopat main; python3 -I - <<'PY'
import re; s = open(".mergify.yml").read(); open(".mergify.yml", "w").write(s.replace("- name: product-alone", "- name: product-alone-gone"))
PY
git add -A && git commit -qm nopat && git checkout -q main
out=$(cd "$G" && python3 -I "$TOOLS/full-suites-when.py" --main nopat --head nopat 2>&1); r=$?
ok "no product-alone pattern on main or the head: exit 2 (the plan fails closed)" "$([ $r = 2 ] && echo 1)" "exit $r: $out"
out=$(cd "$G" && python3 -I "$TOOLS/full-suites-when.py" --main main 2>&1); r=$?
ok "a missing argument: exit 2" "$([ $r = 2 ] && echo 1)" "exit $r: $out"

# the plan on this repository: full=true picks the whole set (as the queue runs it), full=false the change's suites
cd "$ROOTD"
base=$(git merge-base origin/main HEAD)
full=$(PR_SUITES_FULL=true bash "$TOOLS/pr-suites-plan.sh" "$base..HEAD" 2>&1); r1=$?
part=$(PR_SUITES_FULL=false bash "$TOOLS/pr-suites-plan.sh" "$base..HEAD" 2>&1); r2=$?
uf=$(sed -n 's/^units=//p' <<< "$full"); up=$(sed -n 's/^units=//p' <<< "$part")
all=$(bash "$TOOLS/run-suites.sh" --skip-quarantined --list 2>/dev/null | grep -c '^check_')
ok "pr-suites-plan.sh with PR_SUITES_FULL=true: full=true, the whole set ($all units), 24 parts" "$([ $r1 = 0 ] && grep -qx 'full=true' <<< "$full" && [ "$uf" = "$all" ] && grep -qx 'n=24' <<< "$full" && echo 1)" "exit $r1: $full"
ok "... without it: full=false, the change's suites only" "$([ $r2 = 0 ] && grep -qx 'full=false' <<< "$part" && [ "${up:-0}" -lt "$all" ] && echo 1)" "exit $r2: $part"

# the wiring in pr-suites.yml
W="$ROOTD/.github/workflows/pr-suites.yml"
ok "pr-suites.yml: the plan asks full-suites-when.py with today's main and the head, a failure turns it red" "$(grep -q 'fw=$(python3 -I "$P/tools/full-suites-when.py" --main "$main" --head "$HEAD_SHA") || st=$?' "$W" && grep -q 'full-suites-when.py exit $st: no suite ran"; echo verdict=fail' "$W" && echo 1)"
ok "... passes full to the plan and out of the job" "$(grep -q 'plan=$(PR_SUITES_FULL="$full" bash "$P/tools/pr-suites-plan.sh" "$range")' "$W" && grep -q 'full: ${{ steps.p.outputs.full }}' "$W" && echo 1)"
ok "... the parts run the whole set only when full, else the change's suites" "$(grep -q 'FULL: ${{ needs.plan.outputs.full }}' "$W" && grep -q 'if \[ "$FULL" = true \]; then pick=(--skip-quarantined); else pick=(--changed "$RANGE" --modules); fi' "$W" && grep -q 'run-suites.sh" --demo --retry "${pick\[@\]}" --shard' "$W" && echo 1)"
echo "$pass passed, $fail failed"
[ "$fail" = 0 ]
