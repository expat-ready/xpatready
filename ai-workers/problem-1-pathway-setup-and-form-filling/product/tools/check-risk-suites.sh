#!/usr/bin/env bash
# The test of L-PIPE9 P10 (P-946): suites chosen by risk. risk-suites.py reads risk-suites.tsv, and run-suites.sh
# --changed adds each risk class's suites to its pick (--modules, as pr-suites runs it); the full set stays nightly and
# in every merge-queue batch. Each case builds a throwaway commit on top of HEAD with git commit-tree (a temporary index;
# the working tree and branch are never touched) and asks run-suites.sh --changed <base>..<that commit> --modules --list.
# Reads files and git only; no suite runs, US$0.   bash product/tools/check-risk-suites.sh
set -u
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/guard-test-lib.sh"
T=$(mktemp -d "${TMPDIR:-/tmp}/risk-suites.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }
trap 'rm -rf "$T"' EXIT
ROOTD="$(cd "$TOOLS/../../../.." && pwd)"; A=ai-workers/problem-1-pathway-setup-and-form-filling; WF="$ROOTD/.github/workflows"
base=$(git -C "$ROOTD" rev-parse HEAD)
commit_with() {  # $1 path (repository-relative): a commit on HEAD that changes (or adds) that one file
  local idx="$T/index.$RANDOM" blob tree
  blob=$(printf 'L-PIPE9 P10 probe %s\n' "$RANDOM" | git -C "$ROOTD" hash-object -w --stdin)
  GIT_INDEX_FILE="$idx" git -C "$ROOTD" read-tree "$base" && GIT_INDEX_FILE="$idx" git -C "$ROOTD" update-index --add --cacheinfo "100644,$blob,$1" \
    && tree=$(GIT_INDEX_FILE="$idx" git -C "$ROOTD" write-tree) && GIT_AUTHOR_NAME=p10 GIT_AUTHOR_EMAIL=p10@probe GIT_COMMITTER_NAME=p10 GIT_COMMITTER_EMAIL=p10@probe git -C "$ROOTD" commit-tree "$tree" -p "$base" -m "P10 probe" </dev/null
}
list() { bash "$TOOLS/run-suites.sh" --changed "$base..$(commit_with "$1")" --modules --list > "$T/out" 2>&1; echo $?; }
has() { grep -qx "$1" "$T/out"; }
y() { [ "$1" = "$2" ] && echo 1 || echo 0; }
ok "R1 the map parses and every suite it names exists (risk-suites.py --check)" "$(python3 -I "$TOOLS/risk-suites.py" --check > "$T/c" 2>&1; y $? 0)" "$(cat "$T/c")"
ok "R2 a sign-in file picks the two-step and cross-tenant suites (two-step and tenant classes)" "$([ "$(list "$A/prototype/studio/api/src/platform/identity/session/sign-in.ts")" = 0 ] && has check_pipe9_two_step.ts && has check_pipe9_cross_tenant.ts && has check_pf4bs_sign_in.ts && echo 1 || echo 0)" "$(head -c 600 "$T/out")"
ok "R3 a route file anywhere in api/src picks the cross-tenant suite" "$([ "$(list "$A/prototype/studio/api/src/front-office/sales/routes.ts")" = 0 ] && has check_pipe9_cross_tenant.ts && echo 1 || echo 0)" "$(head -c 600 "$T/out")"
ok "R4 a client-money file picks the money suites" "$([ "$(list "$A/prototype/studio/api/src/client-money/trust/service.ts")" = 0 ] && has check_fo7t_trust.ts && has check_csmv1_money_visibility.ts && echo 1 || echo 0)" "$(head -c 600 "$T/out")"
ok "R5 a new migration picks the walls suites" "$([ "$(list "$A/prototype/studio/prisma/migrations/20991231000000_shared__p10_probe/migration.sql")" = 0 ] && has check_csw4_walls.ts && has check_pf12_walls.ts && echo 1 || echo 0)" "$(head -c 600 "$T/out")"
ok "R6 a record picks no risk suite" "$([ "$(list "$A/product/p10-probe.md")" = 0 ] && ! has check_pipe9_cross_tenant.ts && ! has check_csw4_walls.ts && echo 1 || echo 0)" "$(head -c 600 "$T/out")"
grep -v '^tenant' "$TOOLS/risk-suites.tsv" > "$T/no-tenant.tsv"
ok "R7 mutation: the map without its tenant lines no longer picks the cross-tenant suite for a route file (the map decides)" "$([ "$(RISK_SUITES_MAP="$T/no-tenant.tsv" list "$A/prototype/studio/api/src/front-office/sales/routes.ts")" = 0 ] && ! has check_pipe9_cross_tenant.ts && echo 1 || echo 0)" "$(head -c 600 "$T/out")"
printf 'tenant\t(\tcheck_x.ts\n' > "$T/bad.tsv"
ok "R8 a broken map stops the run: run-suites.sh exits 2, no suite chosen (fails closed)" "$([ "$(RISK_SUITES_MAP="$T/bad.tsv" list "$A/prototype/studio/api/src/front-office/sales/routes.ts")" = 2 ] && grep -q 'risk-suites.py failed; no suite was run' "$T/out" && echo 1 || echo 0)" "$(head -c 600 "$T/out")"
printf 'tenant\t/x/\tcheck_not_a_real_suite.ts\n' > "$T/missing.tsv"
ok "R9 a map naming a suite that does not exist fails --check" "$(RISK_SUITES_MAP="$T/missing.tsv" python3 -I "$TOOLS/risk-suites.py" --check > "$T/c" 2>&1; y $? 1)" "$(cat "$T/c")"
ok "R10 the full set stays: the nightly runs run-suites.sh with no --changed, and a merge-queue batch runs every suite" "$(grep -q 'run-suites.sh" --demo --shard' "$WF/nightly.yml" && ! grep 'bash .*run-suites.sh' "$WF/nightly.yml" | grep -q -- '--changed' && grep -q 'run-suites.sh" --demo --retry --skip-quarantined --shard' "$WF/ci.yml" && echo 1 || echo 0)"
ok "R11 a change to the map or this tool runs every suite (select-suites.mjs: it decides how the suites run)" "$(printf '%s\n' "$A/product/tools/risk-suites.tsv" "$A/product/tools/risk-suites.py" | node "$TOOLS/select-suites.mjs" | head -1 | grep -q '^ALL' && echo 1 || echo 0)"
printf 'tenant\tfirm-lock/\tcheck_csw4_walls.ts\tsometimes\n' > "$T/col4.tsv"
ok "R12 a 4th column other than \"full\" is refused (exit 2); \"full\" parses (R1)" "$(RISK_SUITES_MAP="$T/col4.tsv" python3 -I "$TOOLS/risk-suites.py" --check > "$T/c" 2>&1; y $? 2)" "$(cat "$T/c")"
finish
