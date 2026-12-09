#!/usr/bin/env bash
# PIPE-247b (P-973 (b), founder 9 Dec): the test of .github/workflows/flaky-rerun.yml, flaky-rerun.py and the list
# .github/flaky-jobs.txt. Done when: "a job on the list that fails is re-run once by the workflow, never twice and never
# off the list".
#   1. the workflow's shape: workflow_run of ci and pr-suites (completed) only; no token at the top; the job holds
#      actions: write and contents: read, nothing else; it starts only on a failed FIRST attempt of a pull request's run,
#      never a merge-queue batch; the one checkout is main's list and script (no ref, no credentials kept); no ${{ }}
#      inside a run: script; write-token.py has no finding on it; the real list parses;
#   2. flaky-rerun.py's rules: on the list → rerun; attempt 2 → no (never twice); a job off the list, alone or beside
#      listed ones → no; only report jobs → no; a batch, a push, a cancelled run → no; a broken list → exit 2, no verdict;
#   3. the workflow's own step, run as written with a stand-in gh that logs its calls: a listed failure makes exactly one
#      rerun-failed-jobs call; attempt 2 and an off-list failure make none. US$0, no network.
#   bash product/tools/check-flaky-rerun.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
ROOTD="$(cd "$TOOLS/../../../.." && pwd)"
WF="$ROOTD/.github/workflows/flaky-rerun.yml"; LIST="$ROOTD/.github/flaky-jobs.txt"; PY="$TOOLS/flaky-rerun.py"
for f in "$WF" "$LIST" "$PY"; do [ -f "$f" ] || { echo "no $f: nothing was checked"; exit 2; }; done
W=$(mktemp -d "${TMPDIR:-/tmp}/frr.XXXXXXXX") && [ -d "$W" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$W"' EXIT

# --- 1. shape
shape=$(python3 - "$WF" "$W" <<'PY' 2>&1
import sys, re, yaml
wf, w = sys.argv[1], sys.argv[2]
d = yaml.safe_load(open(wf))
on = d.get("on", d.get(True))
res = []
def r(name, good, detail=""): res.append(f"{1 if good else 0}\t{name}\t{detail}")
r("trigger is workflow_run of ci and pr-suites (completed) only", on == {"workflow_run": {"workflows": ["ci", "pr-suites"], "types": ["completed"]}}, str(on))
r("no token at the top (permissions: {})", d.get("permissions") == {}, str(d.get("permissions")))
r("no concurrency group (nothing cancels a run, P-371)", "concurrency" not in d and all("concurrency" not in j for j in d["jobs"].values()), "")
jobs = d.get("jobs") or {}
r("one job", len(jobs) == 1, str(list(jobs)))
job = next(iter(jobs.values()))
r("the job holds actions: write and contents: read, nothing else", job.get("permissions") == {"actions": "write", "contents": "read"}, str(job.get("permissions")))
cond = re.sub(r"\s+", " ", str(job.get("if", "")))
for part, name in [("github.event.workflow_run.conclusion == 'failure'", "only a failed run"),
                   ("github.event.workflow_run.run_attempt == 1", "only a first attempt (never twice)"),
                   ("github.event.workflow_run.event == 'pull_request'", "only a pull request's run"),
                   ("!startsWith(github.event.workflow_run.head_branch, 'mergify/')", "never a merge-queue batch")]:
    r(f"job if: {name}", part in cond and " || " not in cond, cond)
steps = job.get("steps") or []
uses = [s for s in steps if "uses" in s]
r("one checkout, of main (no ref), no credentials kept, sparse: the list and the script only",
  len(uses) == 1 and uses[0]["uses"].startswith("actions/checkout@") and "ref" not in (uses[0].get("with") or {})
  and (uses[0].get("with") or {}).get("persist-credentials") is False
  and sorted(str((uses[0].get("with") or {}).get("sparse-checkout", "")).split()) == [".github/flaky-jobs.txt", "ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/flaky-rerun.py"],
  str(uses))
r("no ${{ }} inside any run: script", all("${{" not in str(s.get("run", "")) for s in steps), "")
runs = [s for s in steps if "run" in s]
r("one run step", len(runs) == 1, "")
if runs:
    open(f"{w}/step.sh", "w").write(runs[0]["run"])
    r("the only POST is rerun-failed-jobs", re.findall(r"-X\s+(\w+)\s+\"([^\"]+)\"", runs[0]["run"]) == [("POST", "repos/$REPO/actions/runs/$RUN_ID/rerun-failed-jobs")], "")
for line in res: print(line)
PY
)
while IFS=$'\t' read -r good name detail; do ok "shape: $name" "$good" "$detail"; done <<< "$shape"
wt=$(python3 "$TOOLS/write-token.py" --dir "$(dirname "$WF")" 2>&1 | grep 'flaky-rerun.yml')
ok "write-token.py: no finding on flaky-rerun.yml" "$([ -z "$wt" ] && echo 1 || echo 0)" "$wt"
jobs_json() {  # name:conclusion ... → a jobs API page
  python3 -c 'import json,sys; print(json.dumps({"total_count": len(sys.argv)-1, "jobs": [{"name": a.rsplit(":",1)[0], "conclusion": a.rsplit(":",1)[1]} for a in sys.argv[1:]]}))' "$@"; }
jobs_json "kind:success" > "$W/none.json"
out=$(python3 -I "$PY" --list "$LIST" --jobs "$W/none.json" --workflow ci --attempt 1 --event pull_request --branch claude/x --conclusion failure 2>&1); rc=$?
ok "the real list parses" "$([ $rc = 0 ] && echo 1 || echo 0)" "rc $rc: $out"
out=$(jobs_json "ci:failure" > "$W/ci.json"; python3 -I "$PY" --list "$LIST" --jobs "$W/ci.json" --workflow ci --attempt 1 --event pull_request --branch claude/x --conclusion failure)
ok "the real list: ci's summary job alone is a report job, never re-run by itself" "$([ "$out" = "no: only report jobs failed (nothing on the rerun list)" ] && echo 1 || echo 0)" "$out"

# --- 2. rules
printf '# test list\n\nrerun\tci\tshard (*)\nrerun\tpr-suites\tparts (*)\nreport\tci\tci\n' > "$W/list.txt"
dec() {  # attempt event branch conclusion workflow jobs...
  local a="$1" e="$2" b="$3" c="$4" wfn="$5"; shift 5; jobs_json "$@" > "$W/j.json"
  python3 -I "$PY" --list "$W/list.txt" --jobs "$W/j.json" --workflow "$wfn" --attempt "$a" --event "$e" --branch "$b" --conclusion "$c" 2>&1; }
out=$(dec 1 pull_request claude/x failure ci "kind:success" "shard (2):failure" "ci:failure")
ok "a job on the list fails (with the summary job) → rerun, naming both" "$([ "$out" = "rerun: ci, shard (2)" ] && echo 1 || echo 0)" "$out"
out=$(dec 1 pull_request claude/x failure ci "shard (19):timed_out" "ci:failure")
ok "a listed job that timed out → rerun" "$([ "$out" = "rerun: ci, shard (19)" ] && echo 1 || echo 0)" "$out"
out=$(dec 1 pull_request claude/x failure pr-suites "parts (3):failure")
ok "the other workflow's own line → rerun" "$([ "$out" = "rerun: parts (3)" ] && echo 1 || echo 0)" "$out"
out=$(dec 2 pull_request claude/x failure ci "shard (2):failure" "ci:failure")
ok "never twice: attempt 2 of the same failure → no" "$([ "$out" = "no: attempt 2 (only a first attempt is re-run, once)" ] && echo 1 || echo 0)" "$out"
out=$(dec 1 pull_request claude/x failure ci "gates:failure" "ci:failure")
ok "never off the list: a failed job not on it → no, named" "$([ "$out" = "no: off the list: gates" ] && echo 1 || echo 0)" "$out"
out=$(dec 1 pull_request claude/x failure ci "shard (2):failure" "fast:failure" "ci:failure")
ok "one failed job off the list beside a listed one → no" "$([ "$out" = "no: off the list: fast" ] && echo 1 || echo 0)" "$out"
out=$(dec 1 pull_request claude/x failure ci "shard (2):cancelled" "fast:cancelled")
ok "a cancelled job counts as failed (fast is off the list) → no" "$([ "$out" = "no: off the list: fast" ] && echo 1 || echo 0)" "$out"
out=$(dec 1 pull_request claude/x failure pr-suites "shard (2):failure")
ok "a line names its workflow: ci's shard line does not cover pr-suites → no" "$([ "$out" = "no: off the list: shard (2)" ] && echo 1 || echo 0)" "$out"
out=$(dec 1 pull_request claude/x failure ci "shardX (2):failure")
ok "a glob is exact around its *: shardX (2) is off the list → no" "$([ "$out" = "no: off the list: shardX (2)" ] && echo 1 || echo 0)" "$out"
out=$(dec 1 pull_request claude/x failure ci "ci:failure")
ok "only the summary (report) job failed → no" "$([ "$out" = "no: only report jobs failed (nothing on the rerun list)" ] && echo 1 || echo 0)" "$out"
out=$(dec 1 pull_request mergify/merge-queue/abc failure ci "shard (2):failure")
ok "a merge-queue batch → no" "$([ "$out" = "no: a merge-queue batch (Mergify splits a failed batch at once)" ] && echo 1 || echo 0)" "$out"
out=$(dec 1 push main failure ci "shard (2):failure")
ok "not a pull request's run → no" "$([ "$out" = "no: event push (only a pull request's run)" ] && echo 1 || echo 0)" "$out"
out=$(dec 1 pull_request claude/x cancelled ci "shard (2):cancelled")
ok "a cancelled run → no (P-371)" "$([ "$out" = "no: the run ended cancelled, not failure" ] && echo 1 || echo 0)" "$out"
out=$(dec 1 pull_request claude/x failure ci "kind:success")
ok "a failed run with no failed job → no" "$([ "$out" = "no: no failed job found" ] && echo 1 || echo 0)" "$out"
printf 'rerun ci shard (*)\n' > "$W/bad.txt"; jobs_json "shard (2):failure" > "$W/j.json"
out=$(python3 -I "$PY" --list "$W/bad.txt" --jobs "$W/j.json" --workflow ci --attempt 1 --event pull_request --branch claude/x --conclusion failure 2>/dev/null); rc=$?
ok "a broken list line (spaces, not tabs) → exit 2, no verdict" "$([ $rc = 2 ] && [ -z "$out" ] && echo 1 || echo 0)" "rc $rc: $out"
printf 'rerun\tci\tshard ([0-9])\n' > "$W/br.txt"
out=$(python3 -I "$PY" --list "$W/br.txt" --jobs "$W/j.json" --workflow ci --attempt 1 --event pull_request --branch claude/x --conclusion failure 2>/dev/null); rc=$?
ok "a pattern with [ ] (a character class to fnmatch) → exit 2, no verdict (Copilot on #6119)" "$([ $rc = 2 ] && [ -z "$out" ] && echo 1 || echo 0)" "rc $rc: $out"
echo '{"message":"Not Found"}' > "$W/nf.json"
out=$(python3 -I "$PY" --list "$W/list.txt" --jobs "$W/nf.json" --workflow ci --attempt 1 --event pull_request --branch claude/x --conclusion failure 2>/dev/null); rc=$?
ok "an answer that is not the jobs API's → exit 2, no verdict" "$([ $rc = 2 ] && [ -z "$out" ] && echo 1 || echo 0)" "rc $rc: $out"

# --- 3. the workflow's own step, run as written (stand-in gh; the repo layout copied with the test list)
step() {  # attempt jobs...  → runs step.sh in a copy; prints the gh log
  local a="$1"; shift; local c="$W/copy$RANDOM"; mkdir -p "$c/.github" "$c/ai-workers/problem-1-pathway-setup-and-form-filling/product/tools" "$c/bin"
  cp "$W/list.txt" "$c/.github/flaky-jobs.txt"; cp "$PY" "$c/ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/"
  jobs_json "$@" > "$c/page1.json"
  cat > "$c/bin/gh" <<EOF
#!/usr/bin/env bash
echo "\$*" >> "$c/log"
case "\$*" in
  *"jobs?per_page=100&page=1"*) cat "$c/page1.json";;
  *"jobs?per_page=100&page="*) echo '{"total_count":0,"jobs":[]}';;
  *"actions/workflows/7/runs?event=pull_request&per_page=1&branch=claude%2Fx"*) echo "\${NEWEST-42 0123456789abcdef0123456789abcdef01234567}";;
  *) ;;
esac
EOF
  chmod +x "$c/bin/gh"; : > "$c/log"
  ( cd "$c" && PATH="$c/bin:$PATH" GH_TOKEN=x REPO=o/r RUN_ID=42 ATTEMPT="$a" WORKFLOW=ci EVENT=pull_request BRANCH=claude/x \
      CONCLUSION=failure RUN_URL=https://github.com/o/r/actions/runs/42 WORKFLOW_ID=7 HEAD_SHA=0123456789abcdef0123456789abcdef01234567 RUNNER_TEMP="$c" GITHUB_STEP_SUMMARY="$c/summary" \
      bash -e "$W/step.sh" > "$c/out" 2>&1 ); echo "rc=$?"; cat "$c/log"; }
out=$(step 1 "shard (2):failure" "ci:failure")
ok "step: a listed failure → exactly one rerun-failed-jobs call, for that run" "$(grep -q '^rc=0' <<< "$out" && [ "$(grep -c 'rerun-failed-jobs' <<< "$out")" = 1 ] && grep -qxF 'api -X POST repos/o/r/actions/runs/42/rerun-failed-jobs' <<< "$out" && echo 1 || echo 0)" "$out"
out=$(step 2 "shard (2):failure" "ci:failure")
ok "step: attempt 2 of it → no re-run call (never twice)" "$(grep -q '^rc=0' <<< "$out" && ! grep -q 'rerun-failed-jobs' <<< "$out" && echo 1 || echo 0)" "$out"
out=$(step 1 "gates:failure" "ci:failure")
ok "step: a failure off the list → no re-run call" "$(grep -q '^rc=0' <<< "$out" && ! grep -q 'rerun-failed-jobs' <<< "$out" && echo 1 || echo 0)" "$out"
out=$(NEWEST="43 fedcba9876543210fedcba9876543210fedcba98" step 1 "shard (2):failure" "ci:failure")
ok "step: the PR moved on (a newer run exists) → no re-run call, it would cancel the newer run (review Important)" "$(grep -q '^rc=0' <<< "$out" && ! grep -q 'rerun-failed-jobs' <<< "$out" && grep -q 'actions/workflows/7/runs' <<< "$out" && echo 1 || echo 0)" "$out"
out=$(NEWEST="42 fedcba9876543210fedcba9876543210fedcba98" step 1 "shard (2):failure" "ci:failure")
ok "step: same run id, another head → no re-run call" "$(grep -q '^rc=0' <<< "$out" && ! grep -q 'rerun-failed-jobs' <<< "$out" && echo 1 || echo 0)" "$out"
out=$(NEWEST="" step 1 "shard (2):failure" "ci:failure")
ok "step: no newest run found → no re-run call" "$(grep -q '^rc=0' <<< "$out" && ! grep -q 'rerun-failed-jobs' <<< "$out" && echo 1 || echo 0)" "$out"
# review Nits: a page that says more jobs exist than were read → exit 2; a job name never reaches the log raw
echo '[{"total_count": 301, "jobs": [{"name": "shard (2)", "conclusion": "failure"}]}]' > "$W/short.json"
out=$(python3 -I "$PY" --list "$W/list.txt" --jobs "$W/short.json" --workflow ci --attempt 1 --event pull_request --branch claude/x --conclusion failure 2>/dev/null); rc=$?
ok "more jobs than were read (total_count 301, 1 read) → exit 2, no verdict (review Nit 2)" "$([ $rc = 2 ] && [ -z "$out" ] && echo 1 || echo 0)" "rc $rc: $out"
python3 -c 'import json; print(json.dumps({"total_count": 1, "jobs": [{"name": "x\n::error::boom", "conclusion": "failure"}]}))' > "$W/inj.json"
out=$(python3 -I "$PY" --list "$W/list.txt" --jobs "$W/inj.json" --workflow ci --attempt 1 --event pull_request --branch claude/x --conclusion failure)
ok "a job name with a newline and :: is printed cleaned, one line, no workflow command (review Nit 1)" "$([ "$(wc -l <<< "$out")" = 1 ] && ! grep -q '::' <<< "$out" && grep -q '^no: off the list: x?' <<< "$out" && echo 1 || echo 0)" "$out"
finish
