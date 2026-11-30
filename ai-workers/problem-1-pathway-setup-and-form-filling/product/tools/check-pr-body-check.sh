#!/usr/bin/env bash
# Throughput panel change 8 (30 Nov, lab lane L2): the test of product/tools/pr-body-check.py, pr-rules' body checks run
# in the lane before gh pr create, gh pr edit and git push. Each case feeds a body file and a fixed file list (--files,
# --base HEAD: no diff of this clone is read), so the real code changing never moves these. US$0, no network.
#   bash product/tools/check-pr-body-check.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
PRB="$TOOLS/pr-body-check.py"; WF="$(cd "$TOOLS/../../../.." && pwd)/.github/workflows/pr-rules.yml"
W=$(mktemp -d "${TMPDIR:-/tmp}/prbc.XXXXXXXX") && [ -d "$W" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$W"' EXIT
[ -z "${KEEP_W:-}" ] || { trap - EXIT; echo "kept: $W"; }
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
# Every case runs the tool's copy in a throwaway repository with a commit (fresh-review finding on #4397: check-guards.sh
# --mutate runs this test in a copy made with "git init" and no commit, where --base HEAD cannot be read). The copy is
# taken here, after any mutation of the tool, so a mutation row still reaches it.
R="$W/real"; mkdir -p "$R/.github/workflows" "$R/$(dirname "$S")"
mkdir -p "$R/ai-workers/problem-1-pathway-setup-and-form-filling/product" && cp -r "$TOOLS" "$R/ai-workers/problem-1-pathway-setup-and-form-filling/product/tools"
mkdir -p "$R/$S/tools" "$R/$S/api/src" && cp "$TOOLS/../../prototype/studio/tools/item-proof.mjs" "$R/$S/tools/" && cp "$WF" "$R/.github/workflows/"
mkdir -p "$R/ai-workers/problem-1-pathway-setup-and-form-filling/product/design" && cp "$TOOLS/../design/held-parts.txt" "$R/ai-workers/problem-1-pathway-setup-and-form-filling/product/design/"
printf '# throwaway\n' > "$R/AGENTS.md"; printf '__pycache__/\n*.pyc\n' > "$R/.gitignore"
seq 1 1000 | sed 's/^/export const v/;s/$/ = 1;/' > "$R/$S/api/src/big.ts"
( cd "$R" && git init -q -b main && git add -A && git -c user.name=t -c user.email=t@t commit -qm base )
RP="$R/ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/pr-body-check.py"
run() { (cd "$R" && python3 -I "$RP" --base HEAD "$@") > "$W/out" 2>&1; echo $?; }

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
(cd "$R" && python3 -I "$RP" --body /dev/null --list) > "$W/list" 2>&1; rc=$?
want=$(python3 - "$WF" <<'PY'
import sys, yaml
for jn, job in yaml.safe_load(open(sys.argv[1]))["jobs"].items():
    for s in job.get("steps") or []:
        r = str(s.get("run") or "")
        if '"$BODY"' in r or '"$TITLE"' in r or (jn != "pr-rules" and any("pull_request.body" in str(v) for v in (s.get("env") or {}).values())):
            print(s.get("name") or jn)
PY
)
got=$(sed -n 's/^\(run\|skip\)   *//p; s/^skip  \(.*\): .*/\1/p' "$W/list" | sed 's/: \(its\|it is\) .*//' | sort -u)
ok "--list: every pr-rules.yml step that reads the body or title (any job) is run or named as not run here ($(grep -c . <<< "$want") steps)" "$([ "$rc" = 0 ] && [ -n "$want" ] && [ "$(sort -u <<< "$want")" = "$got" ] && echo 1 || echo 0)" "$(diff <(sort -u <<< "$want") <(printf '%s\n' "$got") | head -6)"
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

# Review M1 on #4397: the mode lanes run (no --files): the file list and counts from git, HEAD^1 as the merge-base. A
# throwaway repository with the tools, pr-rules.yml and real commits on a branch.
( cd "$R" && git checkout -qb lane
  printf '{"name":"x","dependencies":{"left-pad":"1.3.0"}}\n' > package.json && git add -A && git -c user.name=t -c user.email=t@t commit -qm dep
  git mv "$S/api/src/big.ts" "$S/api/src/moved.ts" && printf 'export const x = 1;\n' > "$S/api/src/x.ts" && git add -A && git -c user.name=t -c user.email=t@t commit -qm move )
BASE=$(git -C "$R" rev-parse main)
real() { (cd "$R" && python3 -I "$RP" --base "$BASE" "$@") > "$W/out" 2>&1; echo $?; }
{ cat "$W/good.md"; printf '\nSTANDARDS §1: left-pad, a test fixture.\n'; } > "$W/good-dep.md"
rc=$(real --body "$W/bad.md")
ok "git mode: an app-code branch (from git, no --files) with no Mutation line exits 1 on LR-138's step" "$([ "$rc" = 1 ] && grep -q '^FAIL  an app-code PR names one mutation' "$W/out" && grep -q '3 changed file(s)' "$W/out" && echo 1 || echo 0)" "rc $rc; $(grep -E '^(FAIL|pr-body)' "$W/out")"
rc=$(real --body "$W/good.md")
ok "git mode: HEAD^1 is the merge-base, so the package added two commits back is seen: no STANDARDS §1 line fails E16's step" "$([ "$rc" = 1 ] && grep -q '^FAIL  a new package in any package.json' "$W/out" && echo 1 || echo 0)" "rc $rc; $(grep -E '^(FAIL|pr-body)' "$W/out")"
rc=$(real --body "$W/good-dep.md")
ok "git mode (review M2): a 1000-line file moved unchanged counts its changed lines only, as GitHub does: the size step passes, the whole body passes" "$([ "$rc" = 0 ] && grep -q '^PASS  under 800 changed lines' "$W/out" && echo 1 || echo 0)" "rc $rc; $(grep -vE '^PASS' "$W/out" | head -8)"
( cd "$R" && seq 1 900 | sed 's/^/export const w/;s/$/ = 1;/' > "$S/api/src/wide.ts" && git add -A && git -c user.name=t -c user.email=t@t commit -qm wide )
rc=$(real --body "$W/good-dep.md")
ok "git mode: 900 new lines fail the size step" "$([ "$rc" = 1 ] && grep -q '^FAIL  under 800 changed lines' "$W/out" && echo 1 || echo 0)" "rc $rc; $(grep -E '^(FAIL|pr-body)' "$W/out")"
{ cat "$W/good-dep.md"; printf '\nSize exception: a generated fixture of 900 lines.\n'; } > "$W/size.md"
rc=$(real --body "$W/size.md" --label "size: exception")
ok "git mode: with --label \"size: exception\" and a Size exception line it passes (the labels the stand-in gh answers)" "$([ "$rc" = 0 ] && echo 1 || echo 0)" "rc $rc; $(grep -E '^(FAIL|pr-body)' "$W/out"; grep -A4 '^FAIL' "$W/out")"
rc=$(real --body "$W/size.md")
ok "... and without the label it still fails" "$([ "$rc" = 1 ] && echo 1 || echo 0)" "rc $rc"
finish
