#!/usr/bin/env bash
# qa-pr-opener.sh (lab lane QA-PR) on fixtures: a throwaway git copy with origin/main and a stand-in gh answered from a
# file, every POST written to a log. Proves: a qa commit on a claude/ branch with no PR opens one (title = subject, body
# from the commits or from product/qa/pr-body/<slug>.md, no label, no approval); a non-qa commit opens none; app code,
# tools or workflows open none; an open PR, or one closed without merging, is not duplicated; a merged earlier PR does
# not block; a branch outside claude/ opens none.
#   bash product/tools/check-qa-pr-opener.sh
# US$0, no network.
set -u
. "$(dirname "$0")/guard-test-lib.sh"
command -v jq >/dev/null || { echo "jq is missing; nothing was checked"; exit 2; }
T=$(mktemp -d "${TMPDIR:-/tmp}/qapr.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T"' EXIT
mkdir -p "$T/bin" "$T/fx"
cat > "$T/bin/gh" <<'G'
#!/usr/bin/env bash
# gh api [-X M] PATH [-f k=v]... [--input F] [--jq Q]
[ "$1" = api ] || { echo "unexpected gh $*" >> "$FX/log"; exit 1; }; shift
m=GET; p=""; in=""; q=""
while [ $# -gt 0 ]; do case "$1" in -X) m=$2; shift;; -f) shift;; --input) in=$2; shift;; --jq) q=$2; shift;; *) p=$1;; esac; shift; done
case "$m $p" in
  "GET repos/o/r/pulls") jq -r "$q" "$FX/pulls.json";;
  "POST repos/o/r/pulls") echo "OPEN $(jq -c . "$in")" >> "$FX/log"; echo '{"number": 9, "html_url": "u"}' | jq -r "$q";;
  *) echo "unexpected $m $p" >> "$FX/log"; exit 1;;
esac
G
chmod +x "$T/bin/gh"
export FX="$T/fx" PATH="$T/bin:$PATH"
P="ai-workers/problem-1-pathway-setup-and-form-filling"
R="$T/repo"; git init -q -b main "$R"; g() { git -C "$R" "$@"; }
g config user.email t@t; g config user.name t; g config commit.gpgsign false
mkdir -p "$R/$P/product/qa" "$R/$P/prototype/studio/src"; echo base > "$R/$P/product/qa/BUGS.md"; echo x > "$R/$P/prototype/studio/src/a.ts"
g add -A; g commit -qm base; g update-ref refs/remotes/origin/main HEAD
# commit FILE MESSAGE: a commit on the current branch changing FILE
commit() { mkdir -p "$(dirname "$R/$1")"; echo "$RANDOM" >> "$R/$1"; g add -A; g commit -qm "$2"; }
put() { mkdir -p "$(dirname "$R/$1")"; printf '%s\n' "$2" > "$R/$1"; g add -A; g commit -qm "qa: body file"; }   # FILE TEXT
branch() { g checkout -q -B "$1" origin/main; }
prs() { echo "${1:-[]}" > "$FX/pulls.json"; }
run() { : > "$FX/log"; out=$(cd "$R" && REPO=o/r BRANCH="$1" SHA=$(g rev-parse HEAD) RUNNER_TEMP="$T" bash "$TOOLS/qa-pr-opener.sh" 2>&1); rc=$?; }
opened() { grep -q '^OPEN ' "$FX/log"; }
field() { sed -n 's/^OPEN //p' "$FX/log" | jq -r "$1"; }

QA_MSG=$'qa: after-merge — R1.55 verdict\n\nWalked j_6 on main abc123.\nDone when: CAPABILITIES row R1.55 reads Works.\nDuplicate check: no open PR names R1.55.\n\nCo-Authored-By: x <y>'

branch claude/qa-one; commit "$P/product/qa/reports/r.md" "$QA_MSG"; commit "$P/prototype/studio/tests/journeys/j_6.ts" "qa: add the j_6 replay"
prs; run claude/qa-one
ok "qa commit, qa paths only, no PR -> opens one" "$( [ $rc = 0 ] && opened && echo 1)" "rc=$rc $out"
ok "title is the newest commit subject" "$( [ "$(field .title)" = "qa: add the j_6 replay" ] && echo 1)" "$(field .title)"
ok "head and base" "$( [ "$(field .head) $(field .base)" = "claude/qa-one main" ] && echo 1)" "$(field .head) $(field .base)"
body=$(field .body)
ok "body carries Done when and Duplicate check lines" "$(grep -qx 'Done when: CAPABILITIES row R1.55 reads Works.' <<< "$body" && grep -qx 'Duplicate check: no open PR names R1.55.' <<< "$body" && echo 1)" "$body"
ok "body lists every commit, no attribution trailer" "$(grep -q 'qa: after-merge' <<< "$body" && grep -q 'qa: add the j_6' <<< "$body" && ! grep -q Co-Authored-By <<< "$body" && echo 1)" "$body"
ok "never labels or approves (only one POST, to /pulls, with no label field)" "$( [ "$(wc -l < "$FX/log")" = 1 ] && [ "$(field 'has("labels")')" = false ] && echo 1)" "$(cat "$FX/log")"

branch claude/qa-two; put "$P/product/qa/pr-body/qa-two.md" "**What and why.** From the file."; commit "$P/product/state/items.json" "qa: records"
prs; run claude/qa-two
ok "body file product/qa/pr-body/<slug>.md is used when present" "$(opened && [ "$(field .body | head -1)" = "**What and why.** From the file." ] && echo 1)" "$(field .body)"

branch claude/qa-nested/x; put "$P/product/qa/pr-body/qa-nested-x.md" "From nested."; commit "$P/product/qa/r.md" "qa: nested"
prs; run claude/qa-nested/x
ok "slug turns / into - " "$(opened && [ "$(field .body | head -1)" = "From nested." ] && echo 1)" "$(field .body)"

branch claude/qa-three; commit "$P/product/qa/r.md" "records: not a qa subject"
prs; run claude/qa-three
ok "non-qa commit subject -> no PR" "$( [ $rc = 0 ] && ! opened && grep -q "does not start with 'qa:'" <<< "$out" && echo 1)" "rc=$rc $out"

branch claude/qa-four; commit "$P/prototype/studio/src/a.ts" "fix: app"; commit "$P/product/qa/r.md" "qa: report"
prs; run claude/qa-four
ok "app code anywhere on the branch -> no PR" "$( [ $rc = 0 ] && ! opened && grep -q 'outside qa records' <<< "$out" && echo 1)" "rc=$rc $out"

branch claude/qa-five; commit ".github/workflows/x.yml" "qa: sneaky"
prs; run claude/qa-five
ok "a workflow file -> no PR" "$( ! opened && grep -q 'outside qa records' <<< "$out" && echo 1)" "$out"

branch claude/qa-six; commit "$P/product/tools/x.sh" "qa: tool"
prs; run claude/qa-six
ok "a product tool -> no PR" "$( ! opened && echo 1)" "$out"

branch claude/qa-seven; commit "$P/product/qa/r.md" "qa: again"
prs '[{"number": 5, "state": "open", "merged_at": null}]'; run claude/qa-seven
ok "an open PR is not duplicated" "$( [ $rc = 0 ] && ! opened && grep -q 'already has a PR (#5 open)' <<< "$out" && echo 1)" "rc=$rc $out"
prs '[{"number": 6, "state": "closed", "merged_at": null}]'; run claude/qa-seven
ok "a PR closed without merging is not reopened" "$( ! opened && grep -q '#6 closed' <<< "$out" && echo 1)" "$out"
prs '[{"number": 4, "state": "closed", "merged_at": "2026-11-29T00:00:00Z"}]'; run claude/qa-seven
ok "a merged earlier PR does not block a new one" "$(opened && echo 1)" "$out"

branch feature/qa; commit "$P/product/qa/r.md" "qa: elsewhere"
prs; run feature/qa
ok "a branch outside claude/ -> no PR" "$( ! opened && echo 1)" "$out"

branch claude/qa-eight; prs; run claude/qa-eight
ok "a branch with no change -> no PR" "$( ! opened && echo 1)" "$out"

# the workflow keeps its narrow token and its triggers
W="$TOOLS/../../../../.github/workflows/qa-pr-opener.yml"
ok "workflow: top permissions empty, job contents read + pull-requests write only" "$(python3 -I - "$W" <<'PY' && echo 1
import sys, yaml
w = yaml.safe_load(open(sys.argv[1])); j = w["jobs"]["open"]; on = w[True] if True in w else w["on"]
assert w["permissions"] == {}, w["permissions"]
assert j["permissions"] == {"contents": "read", "pull-requests": "write"}, j["permissions"]
assert sorted(on) == ["pull_request", "push"] and on["push"]["branches"] == ["claude/**"], on
assert "branches" not in on["pull_request"] and w["jobs"]["test"]["permissions"] == {"contents": "read"}
assert "push" in j["if"] and "pull_request" in w["jobs"]["test"]["if"]   # only the push job may open a PR
assert w["concurrency"]["cancel-in-progress"] is False
PY
)" "see the python error above"
# The workflow itself, on a simulated event: its trigger (branches + paths globs), the open job's `if`, its env with the
# ${{ github.* }} values filled in, then its own `run:` line in the fixture copy. wf EVENT REF DELETED CHANGED-FILE...
mkdir -p "$R/$P/product/tools" && cp "$TOOLS/qa-pr-opener.sh" "$R/$P/product/tools/" && echo "$P/product/tools/" >> "$R/.git/info/exclude"   # untracked: not in the branch diff
wf() { : > "$FX/log"; local plan; plan=$(python3 -I - "$W" "$@" <<'PY'
import fnmatch, re, shlex, sys, yaml
wfile, event, ref, deleted, *changed = sys.argv[1:]
w = yaml.safe_load(open(wfile)); on = w[True] if True in w else w["on"]
def glob(pat, path):   # GitHub filter globs: ** crosses "/", * does not
    rx = re.escape(pat).replace(r"\*\*", "\0").replace(r"\*", "[^/]*").replace("\0", ".*")
    return re.fullmatch(rx, path) is not None
trig = on.get(event)
if trig is None: print("echo 'not triggered: no such event'"); sys.exit()
branch = ref.removeprefix("refs/heads/")
if event == "push":
    if not any(glob(b, branch) for b in trig.get("branches", ["**"])): print("echo 'not triggered: branch'"); sys.exit()
    if "paths" in trig and not any(glob(g, f) for g in trig["paths"] for f in changed): print("echo 'not triggered: paths'"); sys.exit()
ctx = {"github.event_name": event, "github.event.deleted": deleted == "true", "github.token": "fake-token",
       "github.repository": "o/r", "github.ref_name": branch, "github.ref": ref, "github.sha": "HEAD",
       "github.event.repository.default_branch": "main"}
job = w["jobs"]["open"]
cond = job["if"].strip().removeprefix("${{").removesuffix("}}").strip()
expr = re.sub(r"github\.[\w.]+", lambda m: repr(ctx[m.group(0)]), cond).replace("&&", " and ").replace("!", " not ").replace("'", '"')
if not eval(expr.replace(" not =", "!=")): print("echo 'job skipped by its if'"); sys.exit()
step = job["steps"][-1]
val = lambda v: re.sub(r"\$\{\{\s*([\w.]+)\s*\}\}", lambda m: str(ctx[m.group(1)]), str(v))
env = " ".join(f"{k}={shlex.quote(val(v))}" for k, v in step["env"].items())
print(f"export {env}; export SHA=$(git rev-parse \"$SHA\"); {step['run']}")
PY
); out=$(cd "$R" && RUNNER_TEMP="$T" bash -c "$plan" 2>&1); }

branch claude/qa-wf; commit "$P/product/qa/reports/wf.md" "$QA_MSG"
prs; wf push refs/heads/claude/qa-wf false "$P/product/qa/reports/wf.md"
ok "WORKFLOW: a qa push to a claude/ branch with no PR runs the open job, which opens the PR" "$(opened && [ "$(field .head)" = claude/qa-wf ] && [ "$(field .title)" = "qa: after-merge — R1.55 verdict" ] && echo 1)" "$out"
branch claude/app-wf; commit "$P/prototype/studio/src/a.ts" "qa: app change"
prs; wf push refs/heads/claude/app-wf false "$P/prototype/studio/src/a.ts"
ok "WORKFLOW: a push of app code only does not trigger it" "$( ! opened && grep -q 'not triggered: paths' <<< "$out" && echo 1)" "$out"
prs; wf push refs/heads/main false "$P/product/qa/reports/wf.md"
ok "WORKFLOW: a push to main does not trigger it" "$( ! opened && grep -q 'not triggered: branch' <<< "$out" && echo 1)" "$out"
prs; wf push refs/heads/claude/qa-wf true "$P/product/qa/reports/wf.md"
ok "WORKFLOW: a branch deletion skips the open job" "$( ! opened && grep -q 'job skipped' <<< "$out" && echo 1)" "$out"
prs; wf pull_request refs/heads/claude/qa-wf false
ok "WORKFLOW: a pull_request event never runs the open job" "$( ! opened && grep -q 'job skipped' <<< "$out" && echo 1)" "$out"
finish
