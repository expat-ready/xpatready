#!/usr/bin/env bash
# Throughput panel change 8 (30 Nov, lab lane L2): the test of product/tools/pr-body-check.py, pr-rules' body checks run
# in the lane before gh pr create, gh pr edit and git push. Each case feeds a body file and a fixed file list (--files,
# --base HEAD: no diff of this clone is read), so the real code changing never moves these. US$0, no network.
#   bash product/tools/check-pr-body-check.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
PRB="$TOOLS/pr-body-check.py"; WF="$(cd "$TOOLS/../../../.." && pwd)/.github/workflows/pr-rules.yml"
W=$(mktemp -d "${TMPDIR:-/tmp}/prbc.XXXXXXXX") && [ -d "$W" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$W"' EXIT
S=ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio
printf '%s\n' "$S/api/src/x.ts" > "$W/app"
printf '%s\n' ".github/workflows/x.yml" > "$W/pipe"
printf '%s\n' "ai-workers/problem-1-pathway-setup-and-form-filling/product/STATE.md" > "$W/rec"
cat > "$W/bad.md" <<'EOF'
**What and why.** A fix.

**Done when:** `check_x.ts` passes (exit 0).

Duplicate check: read origin/main 0123456 at 10:00 IST.
EOF
sed 's#^\*\*Done when:\*\* .*#&\nMutation: remove the x rule -> check_x.ts fails (exit 1)#' "$W/bad.md" > "$W/good.md"
sed 's#^\*\*Done when:\*\* .*#&\nMutation: remove the x rule -> check_x.ts fails (exit 0)#' "$W/bad.md" > "$W/zero.md"
{ cat "$W/good.md"; printf '\n**Explainer**\nWhat changed: a workflow.\nWhy: a reason.\nWhat could break: a run.\n'; } > "$W/pipe-good.md"
run() { python3 -I "$PRB" --base HEAD "$@" > "$W/out" 2>&1; echo $?; }

rc=$(run --body "$W/bad.md" --files "$W/app")
ok "done when: an app-code PR whose body has no Mutation line exits 1, naming LR-138's step and the line it lacks" "$([ "$rc" = 1 ] && grep -q '^FAIL  an app-code PR names one mutation per rule under Done when (LR-138)' "$W/out" && grep -q 'MUTATION MISSING' "$W/out" && echo 1 || echo 0)" "rc $rc; $(tail -5 "$W/out")"
rc=$(run --body "$W/good.md" --files "$W/app")
ok "done when: the same PR with \"Mutation: <rule removed> -> <test> fails (exit 1)\" exits 0, every body step PASS" "$([ "$rc" = 0 ] && grep -q '^pr-body-check: PASS$' "$W/out" && ! grep -q '^FAIL' "$W/out" && echo 1 || echo 0)" "rc $rc; $(grep -v '^PASS' "$W/out" | tail -5)"
rc=$(run --body "$W/zero.md" --files "$W/app")
ok "a Mutation line whose test \"fails (exit 0)\" proves nothing: exit 1" "$([ "$rc" = 1 ] && echo 1 || echo 0)" "rc $rc"
rc=$(run --body "$W/good.md" --files "$W/pipe")
ok "a pipeline PR (.github/) with no Explainer exits 1 on LR-141's step" "$([ "$rc" = 1 ] && grep -q '^FAIL  a money, schema, permission or pipeline PR carries a plain-words explainer' "$W/out" && echo 1 || echo 0)" "rc $rc; $(grep '^FAIL' "$W/out")"
rc=$(run --body "$W/pipe-good.md" --files "$W/pipe")
ok "... and with its Explainer exits 0" "$([ "$rc" = 0 ] && echo 1 || echo 0)" "rc $rc; $(grep -v '^PASS' "$W/out" | tail -5)"
printf 'nothing here\n' > "$W/none.md"
rc=$(run --body "$W/none.md" --files "$W/app")
ok "a body with no Done when or Duplicate check fails brief-check's step" "$([ "$rc" = 1 ] && grep -q '^FAIL  body has a testable Done when and a Duplicate check line' "$W/out" && echo 1 || echo 0)" "rc $rc; $(grep '^FAIL' "$W/out")"
rc=$(run --body "$W/none.md" --files "$W/rec")
ok "a records-only file list skips the steps pr-rules skips for records (brief, mutation) and passes" "$([ "$rc" = 0 ] && grep -q 'records only: yes' "$W/out" && grep -q '^skip  body has a testable Done when' "$W/out" && grep -q '^skip  an app-code PR names one mutation' "$W/out" && echo 1 || echo 0)" "rc $rc; $(head -4 "$W/out")"
rc=$(run --body "$W/good.md" --files "$W/app" --title "runtime: R1.4 — part 2")
ok "the title reaches the steps that read it: a runtime title naming R1.4 with no Completes line warns (A274), never fails" "$([ "$rc" = 0 ] && grep -q '^WARN  a runtime/screens PR whose title names an R1 row' "$W/out" && grep -q 'Completes: R1.4' "$W/out" && echo 1 || echo 0)" "rc $rc; $(grep -A2 '^WARN' "$W/out")"
rc=$(run --body "$W/missing.md" --files "$W/app")
ok "no body file: exit 2, said, never a pass (LR-043)" "$([ "$rc" = 2 ] && grep -q 'nothing was checked' "$W/out" && echo 1 || echo 0)" "rc $rc; $(cat "$W/out")"

# The steps come from pr-rules.yml itself, not a copy: --list names every step whose script reads "$BODY" or "$TITLE",
# and this tool's source names none of the rule scripts.
python3 -I "$PRB" --body /dev/null --list > "$W/list" 2>&1; rc=$?
want=$(python3 - "$WF" <<'PY'
import sys, yaml
for s in yaml.safe_load(open(sys.argv[1]))["jobs"]["pr-rules"]["steps"]:
    r = str(s.get("run") or "")
    if '"$BODY"' in r or '"$TITLE"' in r: print(s["name"])
PY
)
got=$(sed -n 's/^\(run\|skip\)   *//p; s/^skip  \(.*\): .*/\1/p' "$W/list" | sed 's/: its .*//' | sort -u)
ok "--list: every pr-rules step that reads the body or title is run or named as not run here ($(grep -c . <<< "$want") steps)" "$([ "$rc" = 0 ] && [ -n "$want" ] && [ "$(sort -u <<< "$want")" = "$got" ] && echo 1 || echo 0)" "$(diff <(sort -u <<< "$want") <(printf '%s\n' "$got") | head -6)"
ok "no copy: pr-body-check.py names none of pr-rules' rule scripts" "$(grep -qE 'brief-check|mutation-check|explainer-check|names-check|held-check|pr-size|deps-line-check|cleanup-pr-check|item-proof' "$PRB" && echo 0 || echo 1)" "$(grep -nE 'brief-check|mutation-check|explainer-check' "$PRB" | head -3)"
# A step added to pr-rules.yml is run with no change here: a copy of the workflow with one more body step.
mkdir -p "$W/repo/.github/workflows" "$W/repo/t" && cp "$PRB" "$W/repo/t/" && cp "$TOOLS/records-only.sh" "$W/repo/t/"
python3 - "$WF" "$W/repo/.github/workflows/pr-rules.yml" <<'PY'
import sys, yaml
d = yaml.safe_load(open(sys.argv[1]))
d["jobs"]["pr-rules"]["steps"].append({"name": "a new body rule: the body says PINEAPPLE", "if": "${{ !cancelled() }}", "run": 'printf \'%s\\n\' "$BODY" | grep -q PINEAPPLE'})
yaml.safe_dump(d, open(sys.argv[2], "w"), sort_keys=False)
PY
( cd "$W/repo" && git init -q && git -c user.name=t -c user.email=t@t commit -q --allow-empty -m x )
python3 -I "$W/repo/t/pr-body-check.py" --base HEAD --body "$W/good.md" --files "$W/rec" > "$W/out" 2>&1; rc=$?
ok "a body step added to pr-rules.yml runs with no change to the tool (and fails a body without its word)" "$([ "$rc" = 1 ] && grep -q '^FAIL  a new body rule: the body says PINEAPPLE' "$W/out" && echo 1 || echo 0)" "rc $rc; $(grep -E '^(FAIL|pr-body)' "$W/out")"
finish
