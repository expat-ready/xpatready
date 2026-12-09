#!/usr/bin/env bash
# Test of PIPE-247d's migration stamp re-check (stamp-recheck.py and .github/workflows/migration-stamp-recheck.yml).
# (1) stamp-recheck.py on fixed PRs: a ready PR whose new migration is not after main's newest is listed (Done when:
# "the check fails a PR whose migration is older than main's newest"), a newer stamp, a draft, a fork, another base and
# a PR with no migration are not, an equal stamp is stale, a malformed folder is listed, bad input fails closed.
# (2) The workflow's own step, run here against a stub gh: it re-runs the stale PR's completed pr-rules run, only that
# one, leaves an in-progress run alone, and reads pages without --paginate. (3) The wiring: push to main on the
# migrations path, actions write, main's copy only, no PR code checked out. US$0, no network.
#   bash product/tools/check-stamp-recheck.sh      exit 0 when every case passes
set -u
TOOLS="$(cd "$(dirname "$0")" && pwd)"; ROOTD="$(cd "$TOOLS/../../../.." && pwd)"
WF="$ROOTD/.github/workflows/migration-stamp-recheck.yml"
pass=0; fail=0
ok() { if [ "$2" = 1 ]; then pass=$((pass + 1)); echo "PASS  $1"; else fail=$((fail + 1)); echo "FAIL  $1 — ${3:-}"; fi; }
T=$(mktemp -d "${TMPDIR:-/tmp}/srk.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T"' EXIT
M=ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/prisma/migrations
S40() { printf '%040d' "$1"; }   # a 40-hex sha per number
pr() {  # number draft base repo stamp-folder|none
  local f='[]'; [ "$5" = none ] || f="[{\"filename\":\"$M/$5/migration.sql\",\"status\":\"added\"},{\"filename\":\"$M/20261101000000_old__x/migration.sql\",\"status\":\"modified\"}]"
  printf '{"number":%s,"draft":%s,"base":"%s","head_repo":"%s","head_sha":"%s","files":%s}' "$1" "$2" "$3" "$4" "$(S40 "$1")" "$f"
}
REPO=expat-ready/xpatready; NEWEST=20261208230000_shared__cs98r_rule_tables
cat > "$T/prs.json" <<EOF
[$(pr 1 false main $REPO 20261208120000_cases__older),
 $(pr 2 false main $REPO 20261209010000_cases__newer),
 $(pr 3 true main $REPO 20261208120000_cases__draft),
 $(pr 4 false main someone/xpatready 20261208120000_cases__fork),
 $(pr 5 false lead/x $REPO 20261208120000_cases__base),
 $(pr 6 false main $REPO none),
 $(pr 7 false main $REPO 20261208230000_cases__equal),
 $(pr 8 false main $REPO nostamp_cases__bad)]
EOF
out=$(python3 -I "$TOOLS/stamp-recheck.py" --newest "$NEWEST" --repo "$REPO" < "$T/prs.json" 2>&1); r=$?
ok "a ready PR whose migration is older than main's newest is listed, with its head and stamp" "$([ $r = 0 ] && grep -qx "1 $(S40 1) 20261208120000" <<< "$out" && echo 1)" "exit $r: $out"
ok "a stamp after main's newest is not listed" "$(grep -q '^2 ' <<< "$out" || echo 1)" "$out"
ok "a draft, a fork's PR and another base are not listed" "$(grep -qE '^(3|4|5) ' <<< "$out" || echo 1)" "$out"
ok "a PR that adds no migration (a modified old one is not new) is not listed" "$(grep -q '^6 ' <<< "$out" || echo 1)" "$out"
ok "a stamp equal to main's newest is stale (not after it)" "$(grep -qx "7 $(S40 7) 20261208230000" <<< "$out" && echo 1)" "$out"
ok "a new folder with no stamp is listed (pr-rules names why)" "$(grep -q '^8 ' <<< "$out" && echo 1)" "$out"
ok "exactly those three lines" "$([ "$(wc -l <<< "$out")" = 3 ] && echo 1)" "$out"
out=$(echo 'not json' | python3 -I "$TOOLS/stamp-recheck.py" --newest "$NEWEST" --repo "$REPO" 2>&1); r=$?
ok "bad input fails closed (exit 2, nothing re-run)" "$([ $r = 2 ] && grep -q 'fails closed' <<< "$out" && echo 1)" "exit $r: $out"
out=$(echo '[]' | python3 -I "$TOOLS/stamp-recheck.py" --newest "migration_lock.toml" --repo "$REPO" 2>&1); r=$?
ok "a newest folder with no stamp fails closed (exit 2)" "$([ $r = 2 ] && echo 1)" "exit $r: $out"
out=$(echo "[$(pr 9 false main $REPO 20261208120000_cases__x | sed 's/"head_sha":"[0-9a-f]*"/"head_sha":"zz"/')]" | python3 -I "$TOOLS/stamp-recheck.py" --newest "$NEWEST" --repo "$REPO" 2>&1); r=$?
ok "a malformed head sha fails closed (exit 2)" "$([ $r = 2 ] && echo 1)" "exit $r: $out"

out=$(echo '[]' | python3 -I "$TOOLS/stamp-recheck.py" --newest "$NEWEST" 2>&1); r=$?
ok "no --repo is refused (exit 2; review N2: the repository comes from the workflow)" "$([ $r = 2 ] && echo 1)" "exit $r: $out"
out=$(python3 -I "$TOOLS/stamp-recheck.py" --newest "$NEWEST" --repo someone/xpatready < "$T/prs.json" 2>&1); r=$?
ok "another --repo lists only that repository's PRs (the fork's PR 4 here)" "$([ $r = 0 ] && [ "$(cut -d' ' -f1 <<< "$out")" = 4 ] && echo 1)" "exit $r: $out"

# (2) the workflow's step against a stub gh: PR 1 stale (pr-rules completed: re-run), PR 7 stale (pr-rules in progress:
# left alone), PR 2 fresh, PR 3 draft. The stub logs each call; a POST rerun names the run id.
G="$T/repo"; mkdir -p "$G/$M/20261101000000_old__x" "$G/$M/$NEWEST" "$G/bin" "$G/ai-workers/problem-1-pathway-setup-and-form-filling/product"
ln -s "$TOOLS" "$G/ai-workers/problem-1-pathway-setup-and-form-filling/product/tools"; touch "$G/$M/migration_lock.toml"
python3 - "$T/prs.json" "$T/gh-data" <<'PY'
import json, sys, os
prs = json.load(open(sys.argv[1])); d = sys.argv[2]; os.makedirs(d)
keep = [p for p in prs if p["number"] in (1, 2, 3, 7)]
json.dump([{"number": p["number"], "draft": p["draft"], "base": {"ref": p["base"]}, "head": {"repo": {"full_name": p["head_repo"]}, "sha": p["head_sha"]}} for p in keep], open(f"{d}/pulls.json", "w"))
for p in keep: json.dump(p["files"], open(f"{d}/files-{p['number']}.json", "w"))
json.dump({"workflow_runs": [{"id": 111, "status": "completed"}]}, open(f"{d}/runs-{keep[0]['head_sha']}.json", "w"))
json.dump({"workflow_runs": [{"id": 777, "status": "in_progress"}]}, open(f"{d}/runs-{keep[3]['head_sha']}.json", "w"))
PY
cat > "$G/bin/gh" <<'STUB'
#!/usr/bin/env bash
# stub: gh api [-X POST] <path> [--jq <filter>]
echo "$*" >> "$GH_LOG"; shift; method=GET; [ "$1" = -X ] && { method=$2; shift 2; }; path=$1; shift; jqf=.; [ "${1:-}" = --jq ] && jqf=$2
[[ "$*" == *--paginate* ]] && { echo "stub: --paginate" >&2; exit 9; }
case "$method $path" in
  "POST repos/"*"/actions/runs/"*"/rerun") exit 0;;
  "GET repos/"*"/pulls?"*"page=1") f="$GH_DATA/pulls.json";;
  "GET repos/"*"/pulls?"*) echo '[]' > "$GH_DATA/empty.json"; f="$GH_DATA/empty.json";;
  "GET repos/"*"/pulls/"*"/files?"*"page=1") n=${path#*pulls/}; f="$GH_DATA/files-${n%%/*}.json";;
  "GET repos/"*"/actions/workflows/pr-rules.yml/runs?head_sha="*) s=${path#*head_sha=}; f="$GH_DATA/runs-${s%%&*}.json";;
  *) echo "stub: unexpected $method $path" >&2; exit 8;;
esac
[ -f "$f" ] || { echo "stub: no data $f" >&2; exit 7; }
jq -r "$jqf" "$f"
STUB
chmod +x "$G/bin/gh"
python3 -c 'import yaml,sys; w=yaml.safe_load(open(sys.argv[1])); print(w["jobs"]["recheck"]["steps"][1]["run"])' "$WF" > "$T/step.sh" 2>/dev/null
out=$(cd "$G" && PATH="$G/bin:$PATH" GH_LOG="$T/gh.log" GH_DATA="$T/gh-data" R=$REPO M=$M T=ai-workers/problem-1-pathway-setup-and-form-filling/product/tools bash "$T/step.sh" 2>&1); r=$?
log=$(cat "$T/gh.log" 2>/dev/null)
ok "the workflow's step runs clean against the stub (exit 0)" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
ok "... it re-runs the stale PR's completed pr-rules run (POST runs/111/rerun) and names the PR" "$(grep -q 'api -X POST repos/expat-ready/xpatready/actions/runs/111/rerun' <<< "$log" && grep -q '#1: stamp 20261208120000 is not after main' <<< "$out" && echo 1)" "$log / $out"
ok "... it leaves a pr-rules run still in progress alone (no rerun of 777) and says so" "$(! grep -q 'runs/777/rerun' <<< "$log" && grep -q '#7: .*in_progress' <<< "$out" && echo 1)" "$log / $out"
ok "... exactly one re-run" "$([ "$(grep -c '/rerun' <<< "$log")" = 1 ] && echo 1)" "$log"
ok "... the draft's files are never read" "$(grep -q 'pulls/3/files' <<< "$log" || echo 1)" "$log"
ok "... main's newest is read from the checkout" "$(grep -q "main's newest migration: $NEWEST" <<< "$out" && echo 1)" "$out"

# (3) the wiring
y() { python3 -c "import yaml,sys; w=yaml.safe_load(open(sys.argv[1])); print(eval(sys.argv[2]))" "$WF" "$1" 2>/dev/null; }
ok "it runs on a push to main that touches the migrations folder" "$([ "$(y 'w[True]["push"]["branches"]')" = "['main']" ] && y 'w[True]["push"]["paths"]' | grep -q 'prisma/migrations/\*\*' && echo 1)"
ok "its token may re-run (actions: write) and read, nothing more" "$([ "$(y 'sorted(w["permissions"].items())')" = "[('actions', 'write'), ('contents', 'read'), ('pull-requests', 'read')]" ] && echo 1)" "$(y 'w["permissions"]')"
ok "it is never cancelled (P-371)" "$([ "$(y 'w["concurrency"]["cancel-in-progress"]')" = False ] && echo 1)"
ok "no pull_request trigger (no PR code runs with the write token) and no --paginate" "$(! y 'list(w[True])' | grep -q pull_request && ! grep -qE -- 'gh api .*--paginate' "$WF" && echo 1)"
ok "ci.yml runs this test" "$(grep -q 'check-stamp-recheck.sh' "$ROOTD/.github/workflows/ci.yml" && echo 1)"
echo "$pass passed, $fail failed"
[ "$fail" = 0 ]
