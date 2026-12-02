#!/usr/bin/env bash
# P-893 (founder A578, 2 Dec): the test of claude-approve.sh, the one reader of "claude[bot]'s GitHub review APPROVED on the
# exact head counts as the Approve line, on a records-only or tooling PR only". Runs it with GitHub answered by a stand-in
# curl (reviews and files from files): claude[bot]'s approval of the head passes on a tooling and on a records PR; of an
# older commit, by another account, followed by its own "changes requested", or on a PR with app code (also by a rename out
# of app code) it fails; unreadable reviews or files fail closed (exit 2). Then the two gates that call it from a workflow
# step, run as written with a stand-in gh: ci.yml's full run (workflow_dispatch) and pr-suites.yml's dispatched run, and
# pr-rules.yml's ready warning. The other gates' own tests cover them: check-queue-gate.sh (label, ready, status),
# check-label-guard.sh, check-comment-run.sh (inline copy), check-queue-rules.py (.mergify.yml). US$0, no network.
#   bash product/tools/check-claude-approve.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
command -v jq >/dev/null || { echo "jq is missing; nothing was checked"; exit 2; }
command -v python3 >/dev/null || { echo "python3 is missing; nothing was checked"; exit 2; }
T=$(mktemp -d "${TMPDIR:-/tmp}/clapp.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T"' EXIT
ROOTD="$(cd "$TOOLS/../../../.." && pwd)"
mkdir -p "$T/bin" "$T/fx"
cat > "$T/bin/curl" <<'EOF'
#!/usr/bin/env bash
u=""; while [ $# -gt 0 ]; do case "$1" in -H|-X|-d|--max-time) shift;; http*) u=$1;; esac; shift; done
pg=$(printf '%s' "$u" | sed -n 's/.*[?&]page=\([0-9]*\).*/\1/p')
case "$u" in
  */pulls/*/reviews*) [ -n "${FAIL_REVIEWS:-}" ] && { echo '{"message":"Server Error"}'; exit 22; }; [ "${pg:-1}" = 1 ] && cat "$FX/reviews.json" || echo '[]';;
  */pulls/*/files*) [ -n "${FAIL_FILES:-}" ] && { echo '{"message":"Server Error"}'; exit 22; }; [ "${pg:-1}" = 1 ] && cat "$FX/files.json" || echo '[]';;
  *) echo '{"message":"Not Found"}'; exit 22;;
esac
EOF
cat > "$T/bin/gh" <<'EOF'
#!/usr/bin/env bash
jqf() { local f=""; while [ $# -gt 0 ]; do [ "$1" = --jq ] && f="$2"; shift; done; if [ -n "$f" ]; then jq -r "$f"; else cat; fi; }
case "$*" in
  *"/comments"*) jqf "$@" < "$FX/comments.json";;
  *"/pulls/"*) jqf "$@" < "$FX/pull.json";;
  *) exit 1;;
esac
EOF
chmod +x "$T/bin/curl" "$T/bin/gh"
G="$TOOLS/claude-approve.sh"
H=0123456789abcdef0123456789abcdef01234567; OLD=fedcba9876543210fedcba9876543210fedcba98
R=ai-workers/problem-1-pathway-setup-and-form-filling/product; A=ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio
rv() {  # rv <login>:<state>:<sha> ... → reviews.json, oldest first
  printf '%s\n' "$@" | jq -R 'split(":") | {user: {login: .[0]}, state: .[1], commit_id: .[2], author_association: "NONE"}' | jq -s . > "$T/fx/reviews.json"; }
fl() { printf '%s\n' "$@" | jq -R 'split(" <- ") | {filename: .[0]} + (if .[1] then {previous_filename: .[1]} else {} end)' | jq -s . > "$T/fx/files.json"; }
chk() { out=$(PATH="$T/bin:$PATH" FX="$T/fx" GH_TOKEN=x REPO=o/r PR=7 HEAD_SHA="$H" FAIL_REVIEWS="${FR:-}" FAIL_FILES="${FF:-}" bash "$G" check 2>&1); r=$?; }

# --- 1. claude-approve.sh check
rv "claude[bot]:APPROVED:$H"; fl "$R/tools/queue-gate.sh" ".github/workflows/ci.yml"; chk
ok "a tooling PR, claude[bot] APPROVED on the head: counts" "$([ $r = 0 ] && grep -q 'tooling PR' <<< "$out" && echo 1)" "exit $r: $out"
fl "$R/STATE.md" "$R/qa/walks/x/shot.png"; chk
ok "a records-only PR, claude[bot] APPROVED on the head: counts" "$([ $r = 0 ] && grep -q 'records PR' <<< "$out" && echo 1)" "exit $r: $out"
rv "claude[bot]:APPROVED:$OLD"; chk
ok "claude[bot] APPROVED an older commit only: does not count (a new push voids it)" "$([ $r = 1 ] && grep -q 'missing' <<< "$out" && echo 1)" "exit $r: $out"
rv "claude[bot]:APPROVED:$H"; fl "$A/api/src/core.ts"; chk
ok "an app-code PR with only claude[bot]'s approval on the head: does not count (P-893 (2))" "$([ $r = 1 ] && grep -q 'app code' <<< "$out" && echo 1)" "exit $r: $out"
fl "$R/tools/queue-gate.sh" "$A/web/src/App.tsx"; chk
ok "a tool plus one app file: does not count" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
fl "$R/tools/moved.ts <- $A/api/src/moved.ts"; chk
ok "a rename out of app code into product/tools/: both sides are read, does not count" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
fl "$R/tools/queue-gate.sh"
rv "claude[bot]:APPROVED:$H" "claude[bot]:CHANGES_REQUESTED:$H"; chk
ok "claude[bot]'s later CHANGES_REQUESTED on the head wins" "$([ $r = 1 ] && grep -q CHANGES_REQUESTED <<< "$out" && echo 1)" "exit $r: $out"
rv "claude[bot]:CHANGES_REQUESTED:$H" "claude[bot]:APPROVED:$H" "claude[bot]:COMMENTED:$H"; chk
ok "an APPROVED after its CHANGES_REQUESTED counts; a later COMMENTED is no verdict" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
rv "claude[bot]:DISMISSED:$H"; chk
ok "a dismissed approval does not count" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
rv "someone:APPROVED:$H" "claude:APPROVED:$H" "claude[bot]x:APPROVED:$H"; chk
ok "another account's APPROVED (or a look-alike login) does not count" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
rv "claude[bot]:APPROVED:$H"; FR=1 chk
ok "reviews that cannot be read: exit 2 (fails closed)" "$([ $r = 2 ] && echo 1)" "exit $r: $out"
FF=1 chk
ok "files that cannot be read: exit 2 (fails closed)" "$([ $r = 2 ] && echo 1)" "exit $r: $out"
echo '[]' > "$T/fx/files.json"; chk
ok "a PR with no files listed: does not count" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
out=$(PATH="$T/bin:$PATH" FX="$T/fx" GH_TOKEN=x REPO=o/r PR=7 HEAD_SHA='$(touch pwned)' bash "$G" check 2>&1); r=$?
ok "a head that is not a 40-hex commit id: exit 2, nothing read" "$([ $r = 2 ] && [ ! -e pwned ] && echo 1)" "exit $r: $out"
st=$(bash "$G" --self-test 2>&1); r=$?
ok "claude-approve.sh --self-test (scope cases; SCOPE_RE matches .mergify.yml and comment-run.yml)" "$([ $r = 0 ] && echo 1)" "$(grep FAIL <<< "$st")"

# --- 2. the workflow steps that call it, run as written (main's tree: $P/tools/claude-approve.sh)
W="$T/wt"; mkdir -p "$W/$R/tools"; cp "$G" "$W/$R/tools/"
python3 -I - "$ROOTD/.github/workflows" "$T" <<'PY' || { ok "the gates' steps can be read from ci.yml, pr-suites.yml, pr-rules.yml" 0 "python failed"; finish; }
import sys, yaml
wf, t = sys.argv[1], sys.argv[2]
ci = yaml.safe_load(open(f"{wf}/ci.yml"))
b = next(s for s in ci["jobs"]["kind"]["steps"] if s.get("id") == "b")["run"]
blk = b.split('if [ "$GITHUB_EVENT_NAME" = workflow_dispatch ]; then', 1)[1].split("\nfi\n", 1)[0]   # the block's own fi (run: is dedented)
open(f"{t}/ci.sh", "w").write(blk)
ps = yaml.safe_load(open(f"{wf}/pr-suites.yml"))
s = next(s for s in ps["jobs"]["plan"]["steps"] if str(s.get("name", "")).startswith("a dispatched run (OS-87)"))["run"]
open(f"{t}/ps.sh", "w").write(s)
pr = yaml.safe_load(open(f"{wf}/pr-rules.yml"))
s = next(s for s in pr["jobs"]["pr-rules"]["steps"] if str(s.get("name", "")).startswith("a ready PR carries the reviewer's Approve"))["run"]
open(f"{t}/pr.sh", "w").write(s.replace("${{ github.repository }}", "o/r").replace("${{ github.event.pull_request.number }}", "7"))
PY
jq -n --arg h "$H" '{head: {sha: $h, repo: {full_name: "o/r"}}}' > "$T/fx/pull.json"
echo '[{"user":{"login":"o"},"author_association":"OWNER","body":"looks fine"}]' > "$T/fx/comments.json"
step() {  # step ci|ps → $r, $out
  out=$(cd "$W" && PATH="$T/bin:$PATH" FX="$T/fx" GH_TOKEN=x GITHUB_REPOSITORY=o/r REVIEWERS="" FULL_PR=7 PRN=7 HEAD_SHA="$H" \
    P="$R" bash --noprofile --norc -eo pipefail "$T/$1.sh" 2>&1); r=$?; }
for s in ci ps; do
  case $s in ci) what="ci.yml's full run";; ps) what="pr-suites.yml's dispatched run";; esac
  rv "claude[bot]:APPROVED:$H"; fl "$R/tools/queue-gate.sh"; step $s
  ok "$what: a tooling PR with claude[bot]'s approval of the head and no Approve line runs" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
  fl "$R/STATE.md"; step $s
  ok "$what: a records PR with claude[bot]'s approval of the head runs" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
  fl "$R/tools/queue-gate.sh"; rv "claude[bot]:APPROVED:$OLD"; step $s
  ok "$what: claude[bot]'s approval of an older commit is refused" "$([ $r != 0 ] && grep -q 'P-893' <<< "$out" && echo 1)" "exit $r: $out"
  rv "claude[bot]:APPROVED:$H"; fl "$A/api/src/core.ts"; step $s
  ok "$what: an app-code PR with only claude[bot]'s approval is refused" "$([ $r != 0 ] && grep -q 'Reviewer: Approve' <<< "$out" && echo 1)" "exit $r: $out"
  echo "[{\"user\":{\"login\":\"o\"},\"author_association\":\"OWNER\",\"body\":\"Reviewer: Approve $H\"}]" > "$T/fx/comments.json"; step $s
  ok "$what: app code with the owner's Approve line still runs (unchanged)" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
  echo '[{"user":{"login":"o"},"author_association":"OWNER","body":"looks fine"}]' > "$T/fx/comments.json"
done
# pr-rules.yml: the ready warning is skipped for a claude[bot]-approved tooling PR, still given for app code.
prs() { out=$(cd "$W" && PATH="$T/bin:$PATH" FX="$T/fx" GH_TOKEN=x GITHUB_REPOSITORY=o/r PRN=7 HEAD_SHA="$H" T="$R/tools" \
    bash --noprofile --norc -eo pipefail "$T/pr.sh" 2>&1); r=$?; }
cp "$TOOLS/ready-approve.py" "$W/$R/tools/"
rv "claude[bot]:APPROVED:$H"; fl "$R/tools/queue-gate.sh"; prs
ok "pr-rules.yml: no Approve-line warning on a tooling PR claude[bot] approved on the head" "$([ $r = 0 ] && ! grep -q '::warning' <<< "$out" && echo 1)" "exit $r: $out"
fl "$A/api/src/core.ts"; prs
ok "pr-rules.yml: the warning stays for an app-code PR with only claude[bot]'s approval" "$([ $r = 0 ] && grep -q '::warning' <<< "$out" && echo 1)" "exit $r: $out"
finish
