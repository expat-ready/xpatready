#!/usr/bin/env bash
# B194: the queue gate. Runs queue-gate.sh with GitHub answered by a stand-in curl (PRs, files, comments, the check
# "ci", runs from files; POSTs written to a log) and main's history from a scratch git copy, then checks .mergify.yml
# needs "queue-fresh" for app code and queue-gate.yml runs main's copy. Allowed and refused cases for the label; stale,
# fresh, queued and capped cases for the status. CI-PRE (P-731): the full run before the label (green, red, missing,
# stale, forged, records-only) and the relabel after a failed merge batch. P-743: the full run is asked only of a PR a
# failed merge batch held (none, passed, failed). B206 part 2: it starts by itself on dequeue and on an Approve; no
# FULL_RUN_FROM. US$0, no network.
#   bash product/tools/check-queue-gate.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
command -v jq >/dev/null || { echo "jq is missing; nothing was checked"; exit 2; }
T=$(mktemp -d "${TMPDIR:-/tmp}/qgate.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T"' EXIT
mkdir -p "$T/bin" "$T/fx"
cat > "$T/bin/curl" <<'EOF'
#!/usr/bin/env bash
m=GET; d=""; u=""
while [ $# -gt 0 ]; do case "$1" in -X) m=$2; shift;; -d) d=$2; shift;; -H) shift;; http*) u=$1;; esac; shift; done
p=${u#https://api.test/repos/o/r/}; pg=$(printf '%s' "$u" | sed -n 's/.*[?&]page=\([0-9]*\).*/\1/p')
serve() { [ -f "$FX/$1" ] && cat "$FX/$1" || { echo '{"message":"Not Found"}'; exit 22; }; }
case "$m $p" in
  "GET pulls/"*/commits*) n=${p#pulls/}; n=${n%%/*}; [ "${pg:-1}" = 1 ] && [ -f "$FX/prcommits-$n.json" ] && cat "$FX/prcommits-$n.json" || echo '[]';;   # A552
  "GET pulls/"*/files*) n=${p#pulls/}; n=${n%%/*}; [ "${pg:-1}" = 1 ] && serve "files-$n.json" || echo '[]';;
  "GET pulls/"*/reviews*) n=${p#pulls/}; n=${n%%/*}; [ "${pg:-1}" = 1 ] && [ -f "$FX/reviews-$n.json" ] && cat "$FX/reviews-$n.json" || echo '[]';;   # P-893
  "GET commits/"*/status) s=${p#commits/}; [ -f "$FX/cstatus-${s%%/*}.json" ] && cat "$FX/cstatus-${s%%/*}.json" || echo '{"statuses":[]}';;   # P-893
  "GET pulls/"*) serve "pr-${p#pulls/}.json"; [ -f "$FX/pr-${p#pulls/}.after.json" ] && mv "$FX/pr-${p#pulls/}.after.json" "$FX/pr-${p#pulls/}.json" || true;;   # .after: the head moves after the first read
  "GET pulls?"*) if [ -f "$FX/pulls-p${pg:-1}.json" ]; then cat "$FX/pulls-p${pg:-1}.json"; elif [ "${pg:-1}" = 1 ] && [ -f "$FX/pulls.json" ]; then cat "$FX/pulls.json"; else echo '[]'; fi;;
  "GET actions/workflows/ci.yml/runs?event=workflow_dispatch"*) [ -n "${FAIL_FULL:-}" ] && { echo '{"message":"Server Error"}'; exit 22; }
    [ "${pg:-1}" = 1 ] && [ -f "$FX/fullruns.json" ] && cat "$FX/fullruns.json" || echo '{"workflow_runs":[]}';;
  "GET actions/runs/"*/jobs*) r=${p#actions/runs/}; serve "jobs-${r%%/*}.json";;
  "GET issues/"*/comments*) n=${p#issues/}; n=${n%%/*}; [ "${pg:-1}" = 1 ] || { echo '[]'; exit 0; }
    if [ -f "$FX/comments-extra-$n.json" ] && [ -f "$FX/comments-$n.json" ]; then jq -s add "$FX/comments-$n.json" "$FX/comments-extra-$n.json"; else serve "comments-$n.json"; fi;;
  "GET issues?"*) [ "${pg:-1}" = 1 ] && serve issues.json || echo '[]';;
  "GET actions/workflows/pr-suites.yml/runs?event=workflow_dispatch"*) [ -f "$FX/sdisp.json" ] && cat "$FX/sdisp.json" || echo '{"workflow_runs":[]}';;   # OS-87
  "POST actions/workflows/pr-suites.yml/dispatches") [ -n "${FAIL_SDISPATCH:-}" ] && { echo '{"message":"no"}'; exit 22; }; echo "SDISPATCH $(echo "$d" | jq -r '.ref + " " + .inputs.pr + " " + .inputs.head')" >> "$FX/log"; echo '';;
  "GET actions/workflows/pr-suites.yml/runs"*) [ -f "$FX/suiteruns.json" ] && cat "$FX/suiteruns.json" || echo '{"workflow_runs":[]}';;   # OS-82
  "GET check-runs/"*/annotations*) c=${p#check-runs/}; serve "annot-${c%%/*}.json";;
  "GET commits/"*/check-runs?check_name=pr-suites*) s=${p#commits/}; serve "suites-${s%%/*}.json";;   # P-822
  "GET commits/"*/check-runs*) s=${p#commits/}; serve "checks-${s%%/*}.json";;
  "GET actions/runs/"*) serve "run-${p#actions/runs/}.json";;
  "GET compare/"*) c=${p#compare/}; serve "compare-${c%%...*}.json";;   # A552: is a merge commit main's own?
  "GET git/matching-refs/heads/review"*) [ -f "$FX/reviewrefs.json" ] && cat "$FX/reviewrefs.json" || echo '[]';;   # A552; GitHub ignores page= here, as this does
  "GET git/ref/heads/review/"*) [ -n "${FAIL_RREF:-}" ] && { echo '{"message":"Server Error"}'; exit 22; }; serve "rref-${p#git/ref/heads/review/}.json";;
  "GET commits/"*) serve "commit-${p#commits/}.json";;
  "GET activity?"*) r=$(printf '%s' "$p" | sed -n 's#.*ref=refs/heads/review/\([0-9]*\).*#\1#p'); serve "activity-$r.json";;
  "POST https://api.test/graphql") [ -n "${FAIL_READY:-}" ] && { echo '{"errors":[{"message":"no"}]}'; exit 0; }; echo "READY $(echo "$d" | jq -r .variables.id)" >> "$FX/log"; echo '{"data":{"markPullRequestReadyForReview":{"pullRequest":{"isDraft":false}}}}';;
  "POST issues/"*/labels) n=${p#issues/}; l=$(echo "$d" | jq -r '.labels[0]'); case "$l" in after-read*) [ -n "${FAIL_AFTERLABEL:-}" ] && { echo '{"message":"no"}'; exit 22; };; esac; if [ "$l" = "review: approved" ]; then echo "LABEL ${n%%/*}"; else echo "LABELNAME ${n%%/*} $l"; fi >> "$FX/log"; echo '[]';;
  "POST issues/"*/comments) n=${p#issues/}; echo "COMMENT ${n%%/*} $(echo "$d" | jq -r .body | head -1 | cut -c1-700)" >> "$FX/log"; echo '{}';;
  "POST statuses/"*) echo "STATUS ${p#statuses/} $(echo "$d" | jq -r '.context + " " + .state')" >> "$FX/log"; echo '{}';;
  "POST actions/runs/"*/rerun) r=${p#actions/runs/}; echo "RERUN ${r%%/*}" >> "$FX/log"; echo '{}';;
  "DELETE issues/"*/labels/*) n=${p#issues/}; echo "UNLABEL ${n%%/*}" >> "$FX/log"; echo '[]';;
  "POST actions/workflows/ci.yml/dispatches") [ -n "${FAIL_DISPATCH:-}" ] && { echo '{"message":"no"}'; exit 22; }; echo "DISPATCH $(echo "$d" | jq -r '.ref + " " + .inputs.pr + " " + .inputs.head')" >> "$FX/log"; echo '';;
  *) echo "unexpected $m $p" >> "$FX/log"; exit 22;;
esac
EOF
chmod +x "$T/bin/curl"
G="$TOOLS/queue-gate.sh"
if [ ! -f "$G" ]; then ok "queue-gate.sh exists (B194)" 0 "no $G: nobody labels a reviewed, green PR but a lane, and a stale check joins the queue"; finish; fi
S=ai-workers/x/prototype/studio; HEAD1=1111111111111111111111111111111111111111; OLD=2222222222222222222222222222222222222222
prj() {  # prj <n> <head> [draft] [labels csv] → pulls/<n>
  jq -n --argjson n "$1" --arg h "$2" --argjson d "${3:-false}" --arg l "${4:-}" '{number: $n, state: "open", draft: $d,
    base: {ref: "main"}, head: {sha: $h, ref: "claude/x", repo: {full_name: "o/r"}}, labels: ($l | split(",") | map(select(length > 0)) | map({name: .}))}' > "$T/fx/pr-$1.json"; }
files() { local n=$1; shift; printf '%s\n' "$@" | jq -R '{filename: .}' | jq -s . > "$T/fx/files-$n.json"; }
cmt() {  # cmt <n> <login> <association> <body>
  jq -n --arg l "$2" --arg a "$3" --arg b "$4" '[{user: {login: $l}, author_association: $a, body: $b}]' > "$T/fx/comments-$1.json"; }
cirun() {  # cirun <head> <status> <conclusion> <started> [attempt] → the check "ci" and run 77
  jq -n --arg s "$2" --arg c "$3" '{check_runs: [{name: "ci", app: {slug: "github-actions"}, status: $s, conclusion: (if $c == "" then null else $c end),
    started_at: "2026-11-15T10:30:00Z", details_url: "https://github.test/o/r/actions/runs/77/job/1"}]}' > "$T/fx/checks-$1.json"
  jq -n --arg t "$4" --argjson a "${5:-1}" --arg s "$2" '{id: 77, run_started_at: $t, run_attempt: $a, status: $s}' > "$T/fx/run-77.json"
  [ -n "${NOSUITES:-}" ] || suites "$1" completed success; }
suites() {  # suites <head> <status> <conclusion> [workflow path] [event] → the check "pr-suites" on it, run 88 (P-822),
  # in check suite 880, the run of PRs 7 and 9 into main on that head; SR_* change the run (breaker M1 cases)
  jq -n --arg s "$2" --arg c "$3" --argjson cs "${SR_CS:-880}" '{check_runs: [{app: {slug: "github-actions"}, status: $s, conclusion: (if $c == "" then null else $c end),
    started_at: "2026-11-15T10:40:00Z", details_url: "https://github.test/o/r/actions/runs/88/job/2", check_suite: {id: $cs}}]}' > "$T/fx/suites-$1.json"
  jq -n --arg p "${4:-.github/workflows/pr-suites.yml}" --arg e "${5:-pull_request}" --arg h "${SR_HEAD:-$1}" --arg b "${SR_BASE:-main}" --argjson n "${SR_PRS:-[7,9]}" \
    --arg st "${SR_STATUS:-$2}" --arg co "${SR_CONC:-$3}" \
    '{id: 88, path: $p, event: $e, head_sha: $h, check_suite_id: 880, status: $st, conclusion: (if $co == "" then null else $co end), pull_requests: ($n | map({number: ., base: {ref: $b}}))}' > "$T/fx/run-88.json"; }
run() {  # run <mode> <pr> → $out $log $r
  : > "$T/fx/log"; out=$(cd "$T/git" && PATH="$T/bin:$PATH" FX="$T/fx" GH_TOKEN=x REPO=o/r API=https://api.test MAIN_REF=main PR=$2 \
    QG_POLL=0 QG_SUITES_GATE="${SG:-}" REVIEWERS="${REV:-}" LABELED_AT="${LAT:-}" TRIGGER="${TRIG:-}" HEADS="${HEADS:-}" RELABEL="${RELABEL:-}" FAIL_FULL="${FAIL_FULL:-}" bash "$G" "$1" 2>&1); r=$?; log=$(cat "$T/fx/log"); }
# CI-PRE: full <id> <pr> <head> <status> <conclusion> [main's commit] [branch] [event] [path] [repo] → one run of fullruns.json (newest first)
FR='[]'; fullset() { jq -n --argjson r "$FR" '{workflow_runs: $r}' > "$T/fx/fullruns.json"; }
full() { FR=$(jq -c --argjson id "$1" --arg t "full-run PR #$2 $3" --arg s "$4" --arg c "$5" --arg sha "${6:-$MAINSHA}" --arg b "${7:-main}" --arg e "${8:-workflow_dispatch}" --arg p "${9:-.github/workflows/ci.yml}" --arg r "${10:-o/r}" \
    '[{id: $id, display_title: $t, status: $s, conclusion: (if $c == "" then null else $c end), html_url: ("https://github.test/o/r/actions/runs/" + ($id | tostring)), head_sha: $sha, head_branch: $b, event: $e, path: $p, head_repository: {full_name: $r}}] + .' <<< "$FR"); fullset; }
nofull() { FR='[]'; fullset; }
jobs() {  # jobs <run id> <name:conclusion>...
  local id=$1; shift; printf '%s\n' "$@" | jq -R 'capture("^(?<name>.*):(?<conclusion>[a-z_]+)$")' | jq -s '{jobs: .}' > "$T/fx/jobs-$id.json"; }
# main's history: a base, then at 11:00 UTC a merge touching form.ts, at 12:00 one adding a migration.
mkdir -p "$T/git" && cd "$T/git" && git init -q -b main && git config user.email t@t && git config user.name t
mkdir -p "$S/api/src" "$S/prisma/migrations/1_a" && echo a > "$S/api/src/form.ts" && echo a > "$S/api/src/other.ts" && git add -A && GIT_COMMITTER_DATE=2026-11-15T09:00:00Z git commit -qm base
mrg() {  # mrg <time> <n> <file>
  git checkout -qb "b$2" main~0 2>/dev/null || git checkout -qb "b$2"; mkdir -p "$(dirname "$3")"; echo "$2" >> "$3"; git add -A; GIT_COMMITTER_DATE=$1 git commit -qm "x$2"
  git checkout -q main; GIT_COMMITTER_DATE=$1 git merge -q --no-ff "b$2" -m "Merge pull request #$2 from o/b$2"; }
mrg 2026-11-15T11:00:00Z 501 "$S/api/src/form.ts"; mrg 2026-11-15T12:00:00Z 502 "$S/prisma/migrations/2_b/migration.sql"
MAINSHA=$(git rev-parse main); git checkout -qb notmain main && GIT_COMMITTER_DATE=2026-11-15T12:10:00Z git commit -q --allow-empty -m "a PR's own commit" && OFFMAIN=$(git rev-parse HEAD) && git checkout -q main; cd - >/dev/null
# CI-PRE: the earlier cases hold with a green full run on the head (PRs 7 and 9); the full-run cases are below.
full 41 7 $HEAD1 completed success; full 42 9 $HEAD1 completed success

# --- label: allowed and refused
prj 7 $HEAD1; files 7 "$S/api/src/form.ts"; cmt 7 o OWNER "Reviewer: Approve $HEAD1

* **Reviewer (Opus, high):** fine."; cirun $HEAD1 completed success 2026-11-15T13:00:00Z
run label 7
ok "label: the owner's \"Reviewer: Approve <head>\", ci green, no Lead-read path: labelled, with a comment" "$([ $r = 0 ] && grep -qx 'LABEL 7' <<< "$log" && grep -q '^COMMENT 7 \*\*Queue gate (B194):\*\* `review: approved` put on' <<< "$log" && echo 1)" "exit $r: $out / $log"
cmt 7 o OWNER "**Reviewer: Approve** \`$HEAD1\`"; run label 7
ok "label: markdown around the Approve line is read as the line" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "$out / $log"
cmt 7 o OWNER "Reviewer: Approve $OLD"; TRIG=approve run label 7
ok "label refused: the Approve names an older commit (with a comment, as the Approve started the run)" "$(! grep -q '^LABEL' <<< "$log" && grep -q '^COMMENT 7 \*\*Queue gate (B194):\*\* `review: approved` not put on' <<< "$log" && echo 1)" "$out / $log"
cmt 7 o OWNER "Reviewer: Approve ${HEAD1:0:9}"; run label 7
ok "label refused: a short SHA is not the head (the full 40 characters, B194)" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "$out / $log"
cmt 7 someone NONE "Reviewer: Approve $HEAD1"; run label 7
ok "label refused: an Approve from an account that is not the owner's nor a known reviewer" "$(! grep -q '^LABEL' <<< "$log" && grep -q 'is not an Approve' <<< "$out" && echo 1)" "$out / $log"
cmt 7 helper COLLABORATOR "Reviewer: Approve $HEAD1"; run label 7
ok "label refused: a collaborator not in REVIEWERS" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "$out / $log"
REV="other helper" run label 7
ok "label: a known reviewer (REVIEWERS) with write access is allowed" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "$out / $log"
cmt 7 helper NONE "Reviewer: Approve $HEAD1"; REV=helper run label 7
ok "label refused: a known reviewer's login without write access (author_association NONE)" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "$out / $log"
cmt 7 o OWNER "Reviewer: Approve $HEAD1"
for f in ".github/workflows/x.yml" ".mergify.yml" "ai-workers/x/product/tools/queue-gate.sh" "ai-workers/x/product/tools/lead-read-paths.txt" ".githooks/pre-push" ".claude/skills/next/SKILL.md" "$S/prisma/schema/cases.prisma" "$S/prisma/migrations/3_c/migration.sql" "$S/prisma/schema/client-money.prisma"; do   # the last three: no patch given, so read first (P-823 fails closed)
  files 7 "$S/api/src/form.ts" "$f"; run label 7
  ok "label refused: $f keeps the Lead's read (P-423)" "$(! grep -q '^LABEL' <<< "$log" && grep -q "Lead's read" <<< "$out" && echo 1)" "$out / $log"
done
# B206 part 3 (P-751): money and permissions keep the Lead's read; a screenshot (*.png under screens/), an image or .txt
# under product/, or a records-only PR (records-only.sh and the "records" label) sets off only the guard lines, never money.
PR3=ai-workers/problem-1-pathway-setup-and-form-filling/product
for f in "$S/api/src/permissions.ts" "$S/api/src/platform/identity/roles.ts" "ai-workers/x/product/tools/fees.md" "ai-workers/x/product/tools/screens/fee.png" ".github/screens/fee.png" "$PR3/tools/fees-shot.png" "$S/prisma/migrations/9_fee/README.md" "$PR3/screens/B119/fee-notes.md" "$PR3/screens/B119/shot.png"; do
  files 7 "$S/api/src/form.ts" "$f"; run label 7
  ok "label refused: $f keeps the Lead's read (B206 part 3: money, permissions, the guard lines, and a .md or .html beside code: a suite may read it)" "$(! grep -q '^LABEL' <<< "$log" && grep -q "Lead's read" <<< "$out" && echo 1)" "$out / $log"
done
# P-823: money is read after the label: labelled, the line "Lead after-read owed: money #7 <head>" and the money label
for f in "$S/web/src/runtime/fees.tsx" "$S/api/src/rounds.ts" "$PR3/screens/R1.58/fees.json" "$PR3/qa/walks/payment/walk.cjs" "$PR3/qa/reports/2026-11-19-fees/README.md" "$PR3/screens/R1.58/payment-rules.md" "$PR3/screens/R1.58/payment-board.html"; do
  files 7 "$S/api/src/form.ts" "$f"; run label 7
  ok "P-823 label: $f is money: labelled, with \"Lead after-read owed: money\" and the label after-read: money" "$(grep -qx 'LABEL 7' <<< "$log" && grep -q "^COMMENT 7 \*\*Queue gate (P-823):\*\* Lead after-read owed: money #7 $HEAD1 (money: within the hour" <<< "$log" && grep -qx 'LABELNAME 7 after-read: money' <<< "$log" && echo 1)" "$out / $log"
done
for f in "$PR3/screens/R1.58/payment-shot.png" "$PR3/qa/reports/2026-11-19-fees/invoice-run.txt" "$PR3/qa/reports/2026-11-19-fees/ledger.jpg" "$S/web/screens/fee-form.png"; do
  files 7 "$S/api/src/form.ts" "$f"; run label 7
  ok "label: $f is a screenshot, or an image or .txt under product/: no Lead read for it, and no after-read either (B206 part 3, P-823)" "$(grep -qx 'LABEL 7' <<< "$log" && ! grep -q 'after-read' <<< "$log" && echo 1)" "$out / $log"
done
nofull; prj 7 $HEAD1 false records; files 7 "$PR3/qa/reports/2026-11-19-fees/README.md" "$PR3/qa/BUGS.md"; run label 7
ok "label: a records-only PR (records label and records-only.sh) with a fees-named report: no Lead read, no after-read either (B206 part 3)" "$(grep -qx 'LABEL 7' <<< "$log" && ! grep -q 'after-read' <<< "$log" && echo 1)" "$out / $log"
prj 7 $HEAD1; run label 7
ok "label: the same files without the records label (set from a full checkout; this job's checkout cannot see a suite reading a .md) owe the money after-read (P-823)" "$(grep -qx 'LABEL 7' <<< "$log" && grep -qx 'LABELNAME 7 after-read: money' <<< "$log" && echo 1)" "$out / $log"
prj 7 $HEAD1 false records; RECORDS_ONLY=/nonexistent; export RECORDS_ONLY; run label 7; unset RECORDS_ONLY
ok "label: records-only.sh cannot answer, so the records label alone exempts nothing: the money after-read is owed (fails closed)" "$(grep -qx 'LABELNAME 7 after-read: money' <<< "$log" && echo 1)" "$out / $log"
prj 7 $HEAD1 false records; files 7 "$PR3/screens/B119/notes.md"; run label 7
ok "label refused: a records-only PR touching a guard line (screens/B119/) still keeps the Lead's read" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "$out / $log"
prj 7 $HEAD1; full 41 7 $HEAD1 completed success
grep -v '^# --- records-exempt' "$TOOLS/lead-read-paths.txt" > "$T/lrp.txt"; files 7 "$S/api/src/form.ts" "$PR3/screens/R1.58/payment-shot.png"; LEAD_READ_PATHS="$T/lrp.txt"; export LEAD_READ_PATHS; run label 7
ok "label refused: no records-exempt marker in the list: nothing is labelled (fails closed)" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "$out / $log"
LEAD_READ_PATHS="$T/no-such-file"; run label 7; unset LEAD_READ_PATHS
ok "label refused: the list cannot be read: nothing is labelled (fails closed; it used to match nothing)" "$(! grep -q '^LABEL' <<< "$log" && grep -q 'unreadable' <<< "$out" && echo 1)" "$out / $log"
files 7 "$S/api/src/form.ts"
cmt 7 o OWNER "> Reviewer: Approve $HEAD1"; run label 7
ok "label refused: a quoted Approve line (> ...) is not the reviewer's own" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "$out / $log"
jq -n --arg h $HEAD1 '[{user: {login: "o"}, author_association: "OWNER", body: ("Reviewer: Approve " + $h)},
  {user: {login: "o"}, author_association: "OWNER", body: ("Reviewer: Changes needed " + $h + " (round 2: M1)")}]' > "$T/fx/comments-7.json"; run label 7
ok "label refused: a later \"Reviewer: Changes needed\" on the same head wins over the Approve (review m3)" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "$out / $log"
jq -n --arg h $HEAD1 '[{user: {login: "o"}, author_association: "OWNER", body: ("Reviewer: Approve " + $h)},
  {user: {login: "o"}, author_association: "OWNER", body: "**Reviewer: Changes requested**: fix M1 first"}]' > "$T/fx/comments-7.json"; run label 7
ok "label refused: a later verdict naming no SHA (\"Reviewer: Changes requested\") wins (round 2 m2)" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "$out / $log"
jq -n --arg h $HEAD1 '[{user: {login: "o"}, author_association: "OWNER", body: ("Reviewer: Approve " + $h)},
  {user: {login: "o"}, author_association: "OWNER", body: "Reviewer: Approve 2222222222222222222222222222222222abcdef (another PR quoted)"}]' > "$T/fx/comments-7.json"; run label 7
ok "label: a later verdict about another commit does not undo the head's Approve" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "$out / $log"
for w in "ci run 19283746501 failed" "date 20261115" "the page was defaced"; do
  jq -n --arg h $HEAD1 --arg w "$w" '[{user: {login: "o"}, author_association: "OWNER", body: ("Reviewer: Approve " + $h)},
    {user: {login: "o"}, author_association: "OWNER", body: ("Reviewer: Changes requested: " + $w)}]' > "$T/fx/comments-7.json"; run label 7
  ok "label refused: a later Changes requested mentioning \"$w\" (not a SHA) still wins (round 3 m1)" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "$out / $log"
done
cmt 7 o OWNER "Reviewer: Approve $HEAD1"
cirun $HEAD1 in_progress "" 2026-11-15T13:00:00Z; run label 7
ok "label refused: ci still running on the head" "$(! grep -q '^LABEL' <<< "$log" && grep -q 'ci on 111111111 is pending' <<< "$out" && echo 1)" "$out / $log"
cirun $HEAD1 completed failure 2026-11-15T13:00:00Z; run label 7
ok "label refused: ci red on the head" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "$out / $log"
cirun $HEAD1 completed success 2026-11-15T13:00:00Z; prj 7 $HEAD1 true; run label 7
ok "label refused: a draft" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "$out / $log"
prj 7 $HEAD1 false "review: approved"; run label 7
ok "label: already labelled, nothing posted" "$([ -z "$log" ] && echo 1)" "$out / $log"
prj 7 $HEAD1; run eligible 7
ok "eligible: exit 0 for the allowed case (label-sweep.sh keeps such a label)" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
cmt 7 o OWNER "Reviewer: Approve $OLD"; run eligible 7
ok "eligible: exit 1 for a refused case" "$([ $r = 1 ] && echo 1)" "exit $r: $out"

# --- CI-PRE (P-731): one green full run on the exact head before the label
REC=ai-workers/problem-1-pathway-setup-and-form-filling/product
cmt 7 o OWNER "Reviewer: Approve $HEAD1"; files 7 "$S/api/src/form.ts"; prj 7 $HEAD1; cirun $HEAD1 completed success 2026-11-15T13:00:00Z
nolabel() { ! grep -q '^LABEL' <<< "$log"; }
BSHA=3333333333333333333333333333333333333333; BOK=4444444444444444444444444444444444444444; BHELD=6666666666666666666666666666666666666666
batch() {  # batch <n> <head sha> <title> [login] [body] → one PR of pulls.json (newest first)
  PL=$(jq -c --argjson n "$1" --arg s "$2" --arg t "$3" --arg u "${4:-mergify[bot]}" --arg b "${5:-}" '[{number: $n, title: $t, body: $b, user: {login: $u}, head: {sha: $s, ref: "mergify/merge-queue/abc", repo: {full_name: "o/r"}}}] + .' <<< "${PL:-[]}"); echo "$PL" > "$T/fx/pulls.json"; }
bci() { jq -n --arg c "$2" --arg id "$3" '{check_runs: [{name: "ci", app: {slug: "github-actions"}, status: "completed", conclusion: $c, started_at: "2026-11-19T04:00:00Z", completed_at: "2026-11-19T04:30:00Z", details_url: ("https://github.test/o/r/actions/runs/" + $id + "/job/1")}]}' > "$T/fx/checks-$1.json"; }
# P-743 (founder 19 Nov 23:5x IST): the full run is asked only of a PR that a failed merge batch held
held() {  # held <pr>...: a failed batch 890 (shard (1)) holds them, and a write-access line covers it, so only the full-run rule speaks
  local n t="merge queue: checking"; for n in "$@"; do t="$t #$n"; done; PL='[]'; batch 890 $BHELD "$t together on main"; bci $BHELD failure 890; jobs 890 "shard (1):failure" "ci:failure"
  for n in "$@"; do jq -n '[{user: {login: "x"}, author_association: "MEMBER", body: "Batch failures covered: 890: shard (1)"}]' > "$T/fx/comments-extra-$n.json"; done; }
unheld() { rm -f "$T/fx/pulls.json" "$T/fx/comments-extra-"*.json; PL='[]'; }
nofull; unheld; run label 7
ok "P-743: no merge batch ever held the PR: labelled with no full run (every batch runs every suite, P-651)" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "$out / $log"
run eligible 7
ok "P-743: ... and eligible (label-sweep.sh keeps such a label)" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
HEADS=$HEAD1 RELABEL=1 run proof 7
ok "P-743: ... and proof exits 0 (label-guard.sh keeps it)" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
batch 891 $BOK "merge queue: checking #7 on main"; bci $BOK success 891; run label 7
ok "P-743: the newest batch that held it passed: labelled with no full run" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "$out / $log"
held 7; TRIG=approve run label 7
ok "P-743: a failed batch held it and no full run on the head: refused, the comment asks for /run full and names the batch run" "$(nolabel && grep -qF 'no full run on 111111111 yet: comment `/run full`' <<< "$log" && grep -qF 'asked because the merge batch run 890 failed with this PR in it, P-743' <<< "$log" && echo 1)" "$out / $log"
ok "B206 part 2: ... and that reviewer's Approve starts the full run on the head by itself, with a comment" "$(grep -qx "DISPATCH main 7 $HEAD1" <<< "$log" && grep -q '^COMMENT 7 \*\*Queue gate (B206):\*\* it was in the failed merge batch run 890, so the full run' <<< "$log" && echo 1)" "$out / $log"
batch 892 $BOK "merge queue: checking #7 on main"; bci $BOK success 892; run label 7
ok "P-743: a newer batch holding it passed after the failed one: labelled with no full run" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "$out / $log"
held 7; full 51 7 $HEAD1 completed failure; jobs 51 "shard (4):failure" "ci:failure"; run label 7
ok "P-743: a failed batch held it and the full run is red: refused, naming the full run's failed parts and the batch run" "$(nolabel && grep -qF 'the full run on 111111111 failed: `shard (4)`' <<< "$out" && grep -q 'run 890 failed' <<< "$out" && echo 1)" "$out / $log"
nofull; held 7; cmt 7 o OWNER "Reviewer: Approve $HEAD1"; rm -f "$T/fx/comments-extra-7.json"; full 52 7 $HEAD1 completed success; run label 7
ok "P-743: a failed batch held it, the full run is green but no line names the batch's failed parts: refused (P-731 (4) unchanged)" "$(nolabel && grep -qF 'failed merge batch run 890 (failed: `shard (1)`)' <<< "$out" && echo 1)" "$out / $log"
held 7; run label 7
ok "P-743: a failed batch held it, the full run is green and the line names its parts: labelled" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "$out / $log"
nofull; held 7; mv "$T/fx/checks-$BHELD.json" "$T/fx/checks-hidden.json"; run eligible 7
ok "P-743: the batches cannot be read: not eligible, exit 3 (label-sweep.sh keeps the label and tries again; never passed)" "$([ $r = 3 ] && echo 1)" "exit $r: $out"
mv "$T/fx/checks-hidden.json" "$T/fx/checks-$BHELD.json"
# review M1: no failed batch held it, but a full run on the head ended red: refused, and the run is told (never labelled)
unheld; nofull; full 53 7 $HEAD1 completed failure; jobs 53 "shard (6):failure" "ci:failure"; TRIG=full run label 7
ok "P-743 (review M1): no failed batch, but the head's full run is red: refused, the comment names its failed parts" "$(nolabel && grep -qF 'the full run on 111111111 failed: `shard (6)`' <<< "$log" && echo 1)" "$out / $log"
nofull; FAIL_FULL=1 run eligible 7
ok "P-743 (review M1): no failed batch and the full runs cannot be read: nothing is asked, eligible exits 0 (not 3)" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
nofull; full 54 7 $HEAD1 in_progress ""; run label 7
ok "P-743 (review M1): no failed batch and a full run still running: labelled (nothing is asked)" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "$out / $log"
# review m2: a failed batch whose run id cannot be read is refused, never passed
nofull; held 7; jq '.check_runs[0].details_url = "https://github.test/elsewhere"' "$T/fx/checks-$BHELD.json" > "$T/fx/x.json" && mv "$T/fx/x.json" "$T/fx/checks-$BHELD.json"; run label 7
ok "P-743 (review m2): a failed batch whose run id cannot be read: refused" "$(nolabel && grep -q "failed merge batch's run cannot be read" <<< "$out" && echo 1)" "$out / $log"
# review m3: the incident itself: the sweep and an innocent batch-mate with no full run
nofull; held 7; LAT=2026-11-19T04:10:00Z run eligible 7
ok "P-743 (review m3): sweep, labelled before the batch failed, no full run: eligible, the batch-mate keeps its label" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
LAT=2026-11-19T05:00:00Z run eligible 7
ok "P-743 (review m3): sweep, label put back after the batch failed, no full run: not eligible, the full run is asked" "$([ $r = 1 ] && grep -q '/run full' <<< "$out" && echo 1)" "exit $r: $out"
# review m1: two PRs in one workflow_run, the held one first: the cache never serves one PR's batch to the other
prj 9 $HEAD1; files 9 "$S/api/src/form.ts"; cmt 9 o OWNER "Reviewer: Approve $HEAD1"; cirun $HEAD1 completed success 2026-11-15T13:00:00Z
nofull; held 9; prj 7 $HEAD1; cmt 7 o OWNER "Reviewer: Approve $HEAD1"
printf '{"workflow_run": {"pull_requests": [{"number": 9}, {"number": 7}]}}' > "$T/fx/ev.json"
: > "$T/fx/log"; out=$(cd "$T/git" && PATH="$T/bin:$PATH" FX="$T/fx" GH_TOKEN=x REPO=o/r API=https://api.test MAIN_REF=main GITHUB_EVENT_NAME=workflow_run GITHUB_EVENT_PATH="$T/fx/ev.json" bash "$G" event 2>&1); r=$?; log=$(cat "$T/fx/log")
ok "P-743 (review m1): one workflow_run naming a held PR (9) then an unheld one (7): 7 labelled, 9 refused" "$(grep -qx 'LABEL 7' <<< "$log" && ! grep -qx 'LABEL 9' <<< "$log" && echo 1)" "$out / $log"
unheld; prj 9 $HEAD1; prj 7 $HEAD1
# The cases below are CI-PRE's full-run rule itself; since P-743 it applies to a PR a failed batch held, so PR 7 is held.
held 7; full 41 7 $HEAD1 completed success; full 42 9 $HEAD1 completed success
run label 7
ok "full run: green on the exact head: labelled" "$(grep -qx 'LABEL 7' <<< "$log" && grep -q 'green full run' <<< "$out" && echo 1)" "$out / $log"
nofull; TRIG=approve run label 7
ok "full run: none on the head: refused, and the comment says /run full" "$(nolabel && grep -q '^COMMENT 7 .*not put on by itself: no full run on 111111111 yet: comment `/run full`' <<< "$log" && echo 1)" "$out / $log"
run eligible 7
ok "full run: none on the head: not eligible (label-sweep.sh takes a workflow's own label off)" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
full 43 7 $OLD completed success; run label 7
ok "full run: green only on an older head (stale): refused" "$(nolabel && grep -q 'no full run on 111111111' <<< "$out" && echo 1)" "$out / $log"
nofull; full 44 7 $HEAD1 completed failure; jobs 44 "kind:success" "shard (3):failure" "shard (5):timed_out" 'packs (C7.3 <img src=x> @someone `id`):failure' "regression (C1.1 C1.2, 2):cancelled" "types:skipped" "ci:failure" "retry-comment:failure"
TRIG=approve run label 7
ok "full run: red: refused, naming the failed parts (the summary job aside)" "$(nolabel && grep -qF 'the full run on 111111111 failed: `shard (3)`; `shard (5)`; `packs (C7.3 img srcx someone id)`; `regression (C1.1 C1.2, 2)` (https://github.test/o/r/actions/runs/44)' <<< "$log" && echo 1)" "$out / $log"
ok "full run: ... and a job's name reaches the comment as plain marks in a code span (no markup, mention or link)" "$(! grep -qE '<img|@someone|`id`' <<< "$log" && echo 1)" "$log"
nofull; full 45 7 $HEAD1 in_progress ""; run label 7
ok "full run: still running: refused" "$(nolabel && grep -q 'has not ended' <<< "$out" && echo 1)" "$out / $log"
nofull; full 46 7 $HEAD1 completed success; full 47 7 $HEAD1 completed failure; jobs 47 "shard (1):failure"; run label 7
ok "full run: a green run and a newer red one on the same head: a green is a green, labelled" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "$out / $log"
nofull; full 48 7 $HEAD1 completed success "$OFFMAIN"; run label 7
ok "full run forged: a run whose own commit is not on main's history (a tag or branch named main, the PR's ci.yml): refused" "$(nolabel && echo 1)" "$out / $log"
nofull; full 48 7 $HEAD1 completed success "$(git -C "$T/git" rev-parse b501)"; run label 7
ok "full run forged: a run on an intermediate commit of a merged PR (an ancestor of main, not on its first-parent chain: that commit's own ci.yml): refused" "$(nolabel && echo 1)" "$out / $log"
nofull; full 48 7 $HEAD1 completed success "$(git -C "$T/git" rev-parse main~1)"; run label 7
ok "full run: a run on an earlier commit of main's own chain counts (main moved on since): labelled" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "$out / $log"
nofull; full 48 7 $HEAD1 completed success "$MAINSHA" claude/x; run label 7
ok "full run forged: a dispatch on the PR's own branch: refused" "$(nolabel && echo 1)" "$out / $log"
nofull; full 48 7 $HEAD1 completed success "$MAINSHA" main pull_request; run label 7
ok "full run forged: a pull_request run titled like a full run (a PR's title): refused" "$(nolabel && echo 1)" "$out / $log"
nofull; full 48 7 $HEAD1 completed success "$MAINSHA" main workflow_dispatch .github/workflows/other.yml; run label 7
ok "full run forged: another workflow named like it: refused" "$(nolabel && echo 1)" "$out / $log"
nofull; full 48 7 $HEAD1 completed success "$MAINSHA" main workflow_dispatch .github/workflows/ci.yml evil/fork; run label 7
ok "full run forged: a run of another repository: refused" "$(nolabel && echo 1)" "$out / $log"
nofull; full 48 8 $HEAD1 completed success; run label 7
ok "full run: another PR's run on the same commit is not this PR's: refused" "$(nolabel && echo 1)" "$out / $log"
nofull; full 48 7 $HEAD1 completed success; FAIL_FULL=1 run label 7
ok "full run: the runs cannot be read: refused (fails closed)" "$(nolabel && grep -q 'cannot be read' <<< "$out" && echo 1)" "$out / $log"
nofull; files 7 "$REC/STATE.md" "$REC/qa/BUGS.md"; prj 7 $HEAD1 false records; run label 7
ok "full run: a records-only PR (main's records-only.sh on its files, and the records label) is exempt: labelled with no full run" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "$out / $log"
prj 7 $HEAD1; run label 7
ok "full run: records-looking files without the records label (set from a full checkout: a .md a suite reads is code) are not exempt: refused" "$(nolabel && echo 1)" "$out / $log"
prj 7 $HEAD1 false records; files 7 "$REC/STATE.md" "$S/api/src/form.ts"; run label 7
ok "full run: the records label on a PR that also changes code (a label anyone can set) is not exempt: refused" "$(nolabel && echo 1)" "$out / $log"
prj 7 $HEAD1; files 7 "$S/api/src/form.ts"; nofull; FAIL_FULL=1 run eligible 7
ok "full run: the runs cannot be read: eligible exits 3 (label-sweep.sh keeps the label and tries again)" "$([ $r = 3 ] && echo 1)" "exit $r: $out"
# proof (label-guard.sh): any commit of the walk back to the approved one may carry the run
full 49 7 $OLD completed success
HEADS="$HEAD1 $OLD" run proof 7
ok "proof: a green full run on the approved commit under a pure merge of main (HEADS): exit 0" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
HEADS="$HEAD1" run proof 7
ok "proof: no run on any of HEADS: exit 1 with the reason" "$([ $r = 1 ] && grep -q '/run full' <<< "$out" && echo 1)" "exit $r: $out"
run proof 7
ok "proof: HEADS not set: exit 2" "$([ $r = 2 ] && echo 1)" "exit $r: $out"
# ENF-746a (P-746): qa's proof PR (only qa/ records, the records label) needs no full run for label-guard.sh either
# (#2328 lost its label to "no full run"); one app file among them and the run is needed again.
nofull; prj 7 $HEAD1 false records; files 7 "$REC/qa/BUGS.md" "$REC/qa/CAPABILITIES.md" "$REC/qa/reports/2026-11-19-after-merge-r128-works/README.md" "$REC/qa/reports/2026-11-19-after-merge-r128-works/shot.png" "$REC/qa/reports/2026-11-19-after-merge-r128-works/run.txt"
HEADS="$HEAD1" run proof 7
ok "ENF-746a proof: a qa-only proof PR with the records label, no full run anywhere: exit 0 (label kept)" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
files 7 "$REC/qa/BUGS.md" "$REC/qa/reports/2026-11-19-after-merge-r128-works/README.md" "$S/api/src/form.ts"; HEADS="$HEAD1" run proof 7
ok "ENF-746a proof: the same PR with one app file (records label or not): exit 1, the full run is still needed" "$([ $r = 1 ] && grep -q '/run full' <<< "$out" && echo 1)" "exit $r: $out"
prj 7 $HEAD1; files 7 "$S/api/src/form.ts"   # back as the cases below expect

# --- CI-PRE (d): a relabel after a failed merge batch names every failed part of that run
unheld
cov() { jq -n --arg h $HEAD1 --arg a "${2:-OWNER}" --arg b "$1" '[{user: {login: "o"}, author_association: "OWNER", body: ("Reviewer: Approve " + $h)}, {user: {login: "x"}, author_association: $a, body: $b}]' > "$T/fx/comments-7.json"; }
nofull; full 50 7 $HEAD1 completed success; PL='[]'; batch 900 $BSHA "merge queue: checking #6 + #7 together on main"; bci $BSHA failure 900; jobs 900 "shard (3):failure" "regression (C1.1 C1.2, 2):failure" "ci:failure" "fast:success"
cov "nothing yet"; TRIG=approve run label 7
ok "failed batch: no \"Batch failures covered\" line: refused, naming the run and its failed parts" "$(nolabel && grep -qF 'failed merge batch run 900 (failed: `regression (C1.1 C1.2, 2)`; `shard (3)`) and no PR comment line "Batch failures covered: 900:' <<< "$log" && echo 1)" "$out / $log"
cov "Batch failures covered: 900: shard (3)"; TRIG=approve run label 7
ok "failed batch: one failed part missing from the line: refused, naming it" "$(nolabel && grep -qF 'does not name every failed part of that merge batch run: missing `regression (C1.1 C1.2, 2)`' <<< "$log" && echo 1)" "$out / $log"
cov "Fixed both.

**Batch failures covered:** 900: \`shard (3)\`, regression (C1.1 C1.2, 2)"; run label 7
ok "failed batch: every failed part named: labelled" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "$out / $log"
cov "Batch failures covered: 900: shard (3), regression (C1.1 C1.2, 2)" NONE; run label 7
ok "failed batch: the line by someone without write access does not count: refused" "$(nolabel && echo 1)" "$out / $log"
cov "Batch failures covered: 901: shard (3), regression (C1.1 C1.2, 2)"; run label 7
ok "failed batch: a line for another run does not count: refused" "$(nolabel && echo 1)" "$out / $log"
cov "Batch failures covered: 900: shard (30), regression (C1.1 C1.2, 2)"; run label 7
ok "failed batch: shard (30) does not name shard (3): refused" "$(nolabel && echo 1)" "$out / $log"
cov "Batch failures covered: 900: shard (3) and regression (C1.1 C1.2, 2)x"; run label 7
ok "failed batch: a part's name inside a longer word does not name it: refused" "$(nolabel && echo 1)" "$out / $log"
jobs 900 "kind:failure" "ci:failure"; cov "Batch failures covered: 900: kindly fixed"; run label 7
ok "failed batch: \"kindly\" does not name the part kind: refused" "$(nolabel && grep -qF 'missing `kind`' <<< "$out" && echo 1)" "$out / $log"
jobs 900 "ci:failure" "fast:success"; cov "Batch failures covered: 900:"; run label 7
ok "failed batch: only the summary job failed (a notes batch): it is the part to name, an empty line is refused" "$(nolabel && grep -qF 'missing `ci`' <<< "$out" && echo 1)" "$out / $log"
cov "Batch failures covered: 900: ci"; run label 7
ok "failed batch: ... and naming it is allowed" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "$out / $log"
rm -f "$T/fx/jobs-900.json"; run label 7
ok "failed batch: its failed parts cannot be read: refused, never passed by an empty list" "$(nolabel && grep -q 'cannot be read' <<< "$out" && echo 1)" "$out / $log"
jobs 900 "shard (3):failure" "regression (C1.1 C1.2, 2):failure" "ci:failure" "fast:success"
# OS-05 (Lead 3's ruling, 27 Nov): the covered line from run data. Full run 50 is green on the head (above).
jobs 50 "shard (3):success" "regression (C1.1 C1.2, 2):success" "fast:success" "ci:success"; cov "nothing yet"; run label 7
ok "OS-05: every failed part passed in the green full run on the head, no person's line: labelled, and the gate writes the line naming each part with its run" "$(grep -qx 'LABEL 7' <<< "$log" && grep -qF 'COMMENT 7 Batch failures covered: 900: `regression (C1.1 C1.2, 2)` (run 50), `shard (3)` (run 50)' <<< "$log" && echo 1)" "$out / $log"
jq -n --arg h $HEAD1 '[{user: {login: "o"}, author_association: "OWNER", body: ("Reviewer: Approve " + $h)}, {user: {login: "github-actions[bot]"}, author_association: "NONE", body: "Batch failures covered: 900: `regression (C1.1 C1.2, 2)` (run 50), `shard (3)` (run 50)\n\n**Queue gate (OS-05):** written from run data"}]' > "$T/fx/comments-7.json"; run label 7
ok "OS-05: the gate's line already on the PR: labelled, never posted twice" "$(grep -qx 'LABEL 7' <<< "$log" && ! grep -q '^COMMENT 7 Batch failures covered' <<< "$log" && echo 1)" "$out / $log"
jobs 50 "shard (3):failure" "regression (C1.1 C1.2, 2):success" "ci:failure"; cov "nothing yet"; run label 7
ok "OS-05: a part still red in the full run: refused, a person writes the line" "$(nolabel && ! grep -q '^COMMENT 7 Batch failures covered' <<< "$log" && grep -q 'Batch failures covered: 900' <<< "$out" && echo 1)" "$out / $log"
jobs 50 "regression (C1.1 C1.2, 2):success" "fast:success"; cov "nothing yet"; run label 7
ok "OS-05: a failed part missing from the full run's jobs: refused" "$(nolabel && echo 1)" "$out / $log"
jobs 50 "shard (3):success" "regression (C1.1 C1.2, 2):success"; nofull; full 51 7 $HEAD1 completed failure; full 50 7 $OLD completed success; cov "nothing yet"; run label 7
ok "OS-05: the green full run is on another head, the head's own is red: refused" "$(nolabel && ! grep -q '^COMMENT 7 Batch failures covered' <<< "$log" && echo 1)" "$out / $log"
nofull; full 50 7 $HEAD1 completed success; HEADS=$HEAD1 RELABEL=1 run proof 7
ok "OS-05: proof with RELABEL=1 and every failed part green in the full run: exit 0 (no person's line needed)" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
jobs 50 "shard (3):success" "regression (C1.1 C1.2, 2):failure"; HEADS=$HEAD1 RELABEL=1 run proof 7
ok "OS-05: proof with RELABEL=1 and a part red in the full run: exit 1, the line is asked" "$([ $r = 1 ] && grep -q 'Batch failures covered: 900' <<< "$out" && echo 1)" "exit $r: $out"
rm -f "$T/fx/jobs-50.json"
cov "nothing yet"; run eligible 7
ok "failed batch: eligible (the sweep) does not ask for the line: a batch's other PRs keep their label" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
LAT=2026-11-19T04:10:00Z run eligible 7
ok "failed batch: eligible with LABELED_AT before the batch failed (a member that kept its label): the line is not asked" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
LAT=2026-11-19T05:00:00Z run eligible 7
ok "failed batch: eligible with LABELED_AT after the batch failed (a workflow's token put the label back on): the line is asked, exit 1" "$([ $r = 1 ] && grep -q 'Batch failures covered: 900' <<< "$out" && echo 1)" "exit $r: $out"
HEADS=$HEAD1 RELABEL=1 run proof 7
ok "proof with RELABEL=1 (the label was just put on by hand): exit 1 without the line" "$([ $r = 1 ] && grep -q 'Batch failures covered: 900' <<< "$out" && echo 1)" "exit $r: $out"
HEADS=$HEAD1 run proof 7
ok "proof without RELABEL (a push, Mergify's queued): the batch rule is not asked" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
# a re-run of the failed batch's run (anyone with write access can start one) changes nothing: every attempt counts
jq -n '{check_runs: [{name: "ci", app: {slug: "github-actions"}, status: "completed", conclusion: "failure", started_at: "2026-11-19T04:00:00Z", completed_at: "2026-11-19T04:30:00Z", details_url: "https://github.test/o/r/actions/runs/900/job/1"},
  {name: "ci", app: {slug: "github-actions"}, status: "completed", conclusion: "success", started_at: "2026-11-19T08:00:00Z", completed_at: "2026-11-19T08:40:00Z", details_url: "https://github.test/o/r/actions/runs/900/job/9"}]}' > "$T/fx/checks-$BSHA.json"
run label 7
ok "failed batch: its run re-run to green later is still a failed batch: refused" "$(nolabel && grep -q 'run 900' <<< "$out" && echo 1)" "$out / $log"
jq '.check_runs[1].conclusion = "failure"' "$T/fx/checks-$BSHA.json" > "$T/fx/x.json" && mv "$T/fx/x.json" "$T/fx/checks-$BSHA.json"; LAT=2026-11-19T05:00:00Z run eligible 7
ok "failed batch: its run re-run red after the label was put back: the first failure's time counts, the line is still asked" "$([ $r = 1 ] && grep -q 'run 900' <<< "$out" && echo 1)" "exit $r: $out"
bci $BSHA failure 900
batch 902 $BOK "merge queue: checking #7 on main"; bci $BOK success 902; run label 7
ok "failed batch: a newer batch holding the PR passed: nothing to cover, labelled" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "$out / $log"
PL='[]'; batch 900 $BSHA "merge queue: checking #6 + #7 together on main" someone; run label 7
ok "failed batch: a PR that only looks like a batch (not mergify[bot]'s) is not one: labelled" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "$out / $log"
PL='[]'; batch 900 $BSHA "merge queue: checking #6 + #77 together on main"; run label 7
ok "failed batch: a batch of other PRs (#77 is not #7): labelled" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "$out / $log"
PL='[]'; batch 900 $BSHA "merge queue: embarking" "mergify[bot]" "pull_requests:
  - number: 6
  - number: 7
"; run label 7
ok "failed batch: members from the body's pull_requests: block when the title names none: refused" "$(nolabel && grep -q 'run 900' <<< "$out" && echo 1)" "$out / $log"
PL='[]'; batch 900 $BSHA "merge queue: checking #6 + #5 together on main" "mergify[bot]" "pull_requests:
  - number: 7
"; run label 7
ok "failed batch: a member the title leaves out is found in the body (title and body together): refused" "$(nolabel && grep -q 'run 900' <<< "$out" && echo 1)" "$out / $log"
PL='[]'; batch 900 $BSHA "merge queue: checking #6 + #7 together on main"; mv "$T/fx/pulls.json" "$T/fx/pulls-p2.json"
seq 1000 1099 | jq -c --arg big "$(head -c 12000 /dev/zero | tr '\0' x)" '{number: ., title: "x", body: $big, user: {login: "someone"}, head: {sha: "5555555555555555555555555555555555555555", ref: "claude/y", repo: {full_name: "o/r"}}}' | jq -s . > "$T/fx/pulls-p1.json"; run label 7
ok "failed batch: a batch older than the 100 newest PRs, each page over 1 MB as GitHub's are, is still found (every PR opened after this one is read): refused" "$(nolabel && grep -q 'run 900' <<< "$out" && echo 1)" "$out / $log"
rm -f "$T/fx/pulls.json" "$T/fx/pulls-p1.json" "$T/fx/pulls-p2.json"; cmt 7 o OWNER "Reviewer: Approve $HEAD1"; nofull; full 41 7 $HEAD1 completed success; full 42 9 $HEAD1 completed success

# --- fresh: the status queue-fresh
cmt 7 o OWNER "Reviewer: Approve $HEAD1"
prj 8 $HEAD1 false "review: approved"; files 8 "$S/api/src/form.ts"; cirun $HEAD1 completed success 2026-11-15T10:00:00Z; run fresh 8
ok "fresh: main merged #501 touching the same file after this ci started: failure, and the labelled PR's ci is re-run" "$(grep -qx "STATUS $HEAD1 queue-fresh failure" <<< "$log" && grep -qx 'RERUN 77' <<< "$log" && grep -q '#501' <<< "$out" && echo 1)" "$out / $log"
jq -n --arg n "$S/api/src/form-v2.ts" --arg o "$S/api/src/form.ts" '[{filename: $n, previous_filename: $o}]' > "$T/fx/files-8.json"; run fresh 8
ok "fresh: a PR that renamed form.ts is stale when main changed form.ts (the old name counts, Devin on #1861)" "$(grep -qx "STATUS $HEAD1 queue-fresh failure" <<< "$log" && echo 1)" "$out / $log"
prj 8 $HEAD1 false "review: approved"; cp "$T/fx/pr-8.json" "$T/fx/pr-8.keep"; prj 8 $OLD false "review: approved"; mv "$T/fx/pr-8.json" "$T/fx/pr-8.after.json"; mv "$T/fx/pr-8.keep" "$T/fx/pr-8.json"
files 8 "$S/api/src/form.ts"; run fresh 8
ok "fresh (SPD-2 item 5, m2): the head moved after it was read: failure, but no re-run (it would supersede the new head's ci)" "$(grep -qx "STATUS $HEAD1 queue-fresh failure" <<< "$log" && ! grep -q RERUN <<< "$log" && grep -q 'head moved' <<< "$out" && echo 1)" "$out / $log"
prj 8 $HEAD1 false "review: approved"; rm -f "$T/fx/pr-8.after.json"
files 8 "$S/api/src/other.ts"; run fresh 8
ok "fresh: no merge since touches its files: success, no re-run" "$(grep -qx "STATUS $HEAD1 queue-fresh success" <<< "$log" && ! grep -q RERUN <<< "$log" && echo 1)" "$out / $log"
files 8 "$S/prisma/migrations/20261115120500_cases__z/migration.sql"; run fresh 8
ok "fresh: both add migrations (#502 after this ci started): failure and a re-run" "$(grep -qx "STATUS $HEAD1 queue-fresh failure" <<< "$log" && grep -qx 'RERUN 77' <<< "$log" && echo 1)" "$out / $log"
# SPD-2 (P-802): only a migration of the same area re-checks. Main's #503 at 12:30 adds a client-money migration.
( cd "$T/git" && mrg 2026-11-15T12:30:00Z 503 "$S/prisma/migrations/20261115123000_client-money__c/migration.sql" )   # in the fixture's own repository
cirun $HEAD1 completed success 2026-11-15T12:10:00Z
files 8 "$S/prisma/migrations/20261115130000_cases__d/migration.sql"; run fresh 8
ok "fresh (SPD-2): main merged another area's migration after this ci started: success, no re-run" "$(grep -qx "STATUS $HEAD1 queue-fresh success" <<< "$log" && ! grep -q RERUN <<< "$log" && echo 1)" "$out / $log"
files 8 "$S/prisma/migrations/20261115130000_client-money__d/migration.sql"; run fresh 8
ok "fresh (SPD-2): main merged a migration of the same area after this ci started: failure and a re-run" "$(grep -qx "STATUS $HEAD1 queue-fresh failure" <<< "$log" && grep -qx 'RERUN 77' <<< "$log" && grep -q 'same area' <<< "$out" && echo 1)" "$out / $log"
files 8 "$S/prisma/migrations/20261115130000_shared__d/migration.sql"; run fresh 8
ok "fresh (SPD-2): a shared migration waits for any area's: failure" "$(grep -qx "STATUS $HEAD1 queue-fresh failure" <<< "$log" && echo 1)" "$out / $log"
# SPD-2 fault 3 (Lead 4 on #3035, 23 Nov: nine open PRs add migrations that name no area): such a PR holds no
# mig-<area> slot, and its green ci ran a ci.yml without the slot check; a re-run keeps that ci.yml (GitHub re-runs the
# event's commit), so only a push with the printed git mv frees it. queue-fresh holds it: failure, no re-run.
cirun $HEAD1 completed success 2026-11-15T13:00:00Z
files 8 "$S/prisma/migrations/20261115130000_cases__d/migration.sql"; run fresh 8
ok "fresh (SPD-2 fault 3): a named migration, nothing merged since its ci: success (the control)" "$(grep -qx "STATUS $HEAD1 queue-fresh success" <<< "$log" && echo 1)" "$out / $log"
files 8 "$S/prisma/migrations/20261115130000_d/migration.sql"; run fresh 8
ok "fresh (SPD-2 fault 3): a new migration that names no area: failure naming it, and no re-run" "$(grep -qx "STATUS $HEAD1 queue-fresh failure" <<< "$log" && ! grep -q RERUN <<< "$log" && grep -q 'names no area' <<< "$out" && grep -q '20261115130000_d' <<< "$out" && echo 1)" "$out / $log"
cirun $HEAD1 completed success 2026-11-15T13:00:00Z 3; run fresh 8
ok "fresh (SPD-2 fault 3): 3 ci attempts do not free an unnamed migration" "$(grep -qx "STATUS $HEAD1 queue-fresh failure" <<< "$log" && echo 1)" "$out / $log"
prj 8 $HEAD1 false "review: approved,queued"; cirun $HEAD1 completed success 2026-11-15T13:00:00Z; run fresh 8
ok "fresh (SPD-2 fault 3): a queued PR with an unnamed migration: failure (out before its batch fails)" "$(grep -qx "STATUS $HEAD1 queue-fresh failure" <<< "$log" && echo 1)" "$out / $log"
prj 8 $HEAD1 false "review: approved"
files 8 "$S/prisma/migrations/2_b/migration.sql"; run fresh 8
ok "fresh (SPD-2 fault 3): an edit to a migration already on main (a checksum repair) is not a new unnamed one: success" "$(grep -qx "STATUS $HEAD1 queue-fresh success" <<< "$log" && echo 1)" "$out / $log"
files 8 "$S/api/src/form.ts"; cirun $HEAD1 completed success 2026-11-15T11:30:00Z; run fresh 8
ok "fresh: a ci started after the merge touching its file: success" "$(grep -qx "STATUS $HEAD1 queue-fresh success" <<< "$log" && echo 1)" "$out / $log"
cirun $HEAD1 completed success 2026-11-15T10:00:00Z; prj 8 $HEAD1; run fresh 8
ok "fresh: not labelled: pending, never a success a later label could meet (review M2), no re-run" "$(grep -qx "STATUS $HEAD1 queue-fresh pending" <<< "$log" && ! grep -q RERUN <<< "$log" && echo 1)" "$out / $log"
prj 8 $HEAD1 false "review: approved,queued"; run fresh 8
ok "fresh: a queued PR stays success (its batch is built on today's main), no re-run" "$(grep -qx "STATUS $HEAD1 queue-fresh success" <<< "$log" && ! grep -q RERUN <<< "$log" && echo 1)" "$out / $log"
prj 8 $HEAD1 false "review: approved"; cirun $HEAD1 completed success 2026-11-15T10:00:00Z 3; run fresh 8
ok "fresh: after 3 ci attempts it is success (no loop under churn)" "$(grep -qx "STATUS $HEAD1 queue-fresh success" <<< "$log" && ! grep -q RERUN <<< "$log" && echo 1)" "$out / $log"
cirun $HEAD1 in_progress "" 2026-11-15T10:00:00Z; run fresh 8
ok "fresh: ci running: pending, never a cancel or a second run" "$(grep -qx "STATUS $HEAD1 queue-fresh pending" <<< "$log" && ! grep -q RERUN <<< "$log" && echo 1)" "$out / $log"
files 8 "ai-workers/x/product/STATE.md"; run fresh 8
ok "fresh: no app code: success" "$(grep -qx "STATUS $HEAD1 queue-fresh success" <<< "$log" && echo 1)" "$out / $log"

# --- review M2: at labelling, the verdict is posted before the label (Mergify reacts to the label within seconds)
prj 9 $HEAD1; files 9 "$S/api/src/form.ts"; cmt 9 o OWNER "Reviewer: Approve $HEAD1"; cirun $HEAD1 completed success 2026-11-15T10:00:00Z; run label 9
ok "label on a stale head: queue-fresh failure and a re-run come before the label (review M2)" "$(grep -n . <<< "$log" | awk -F: '/STATUS/ && /failure/ {s=$1} /LABEL 9/ {l=$1} END {exit !(s && l && s < l)}' && grep -qx 'RERUN 77' <<< "$log" && echo 1)" "$out / $log"
cirun $HEAD1 completed success 2026-11-15T13:00:00Z; run label 9
ok "label on a fresh head: queue-fresh success before the label" "$(grep -n . <<< "$log" | awk -F: '/STATUS/ && /success/ {s=$1} /LABEL 9/ {l=$1} END {exit !(s && l && s < l)}' && echo 1)" "$out / $log"
# --- events, as GitHub sends them
printf '%s' "{\"issue\": {\"number\": 9, \"pull_request\": {}}, \"comment\": {\"body\": \"Reviewer: Approve $HEAD1\"}}" > "$T/fx/ev.json"
ev() { : > "$T/fx/log"; out=$(cd "$T/git" && PATH="$T/bin:$PATH" FX="$T/fx" QG_POLL=0 GH_TOKEN=x REPO=o/r API=https://api.test MAIN_REF=main GITHUB_EVENT_NAME=$1 GITHUB_EVENT_PATH="$T/fx/ev.json" bash "$G" event 2>&1); r=$?; log=$(cat "$T/fx/log"); }
ev issue_comment
ok "event issue_comment: an Approve comment labels the PR and sets queue-fresh once (no second verdict)" "$([ $r = 0 ] && grep -qx 'LABEL 9' <<< "$log" && [ "$(grep -c '^STATUS' <<< "$log")" = 1 ] && echo 1)" "exit $r: $out / $log"
printf '{"workflow_run": {"pull_requests": [{"number": 9}]}}' > "$T/fx/ev.json"; ev workflow_run
ok "event workflow_run: the PR of a finished ci is labelled and judged" "$([ $r = 0 ] && grep -qx 'LABEL 9' <<< "$log" && grep -q '^STATUS' <<< "$log" && echo 1)" "exit $r: $out / $log"
# CI-PRE: a full run that ended (a workflow_dispatch run of ci.yml): its PR comes from the run's name
prj 9 $HEAD1; printf '{"workflow_run": {"event": "workflow_dispatch", "display_title": "full-run PR #9 %s", "pull_requests": []}}' $HEAD1 > "$T/fx/ev.json"; ev workflow_run
ok "event workflow_run, a green full run: its PR is judged and labelled" "$([ $r = 0 ] && grep -qx 'LABEL 9' <<< "$log" && echo 1)" "exit $r: $out / $log"
nofull; full 60 9 $HEAD1 completed failure; jobs 60 "shard (2):failure" "ci:failure"; held 9; ev workflow_run
ok "event workflow_run, a red full run: the PR is told the failed parts, no label" "$([ $r = 0 ] && ! grep -q '^LABEL' <<< "$log" && grep -qF 'the full run on 111111111 failed: `shard (2)` ' <<< "$log" && grep -q '^COMMENT 9 ' <<< "$log" && echo 1)" "exit $r: $out / $log"
nofull; full 61 9 $HEAD1 completed success; cmt 9 o OWNER "no verdict yet"; ev workflow_run; unheld
ok "event workflow_run, a green full run before the Approve: the PR is told it is green and what the label waits for" "$(! grep -q '^LABEL' <<< "$log" && grep -q '^COMMENT 9 .*full run 61 green on 111111111; the label waits: .*not an Approve' <<< "$log" && echo 1)" "$out / $log"
cmt 9 o OWNER "Reviewer: Approve $HEAD1"
for t in "nightly" "full-run PR #9 $HEAD1; id" "full-run PR #9x $HEAD1" "full-run PR #0 $HEAD1" "x full-run PR #9 $HEAD1"; do
  jq -n --arg t "$t" '{workflow_run: {event: "workflow_dispatch", display_title: $t, pull_requests: []}}' > "$T/fx/ev.json"; ev workflow_run
  ok "event workflow_run: a run by hand named \"$t\" is not a full run: nothing read, nothing posted" "$([ $r = 0 ] && [ -z "$log" ] && echo 1)" "exit $r: $out / $log"
done
nofull; full 41 7 $HEAD1 completed success; full 42 9 $HEAD1 completed success
printf '{"workflow_run": {"pull_requests": [{"number": 404}]}}' > "$T/fx/ev.json"; ev workflow_run
ok "event: a PR that cannot be read makes the run red (exit 2, review m6)" "$([ $r = 2 ] && echo 1)" "exit $r: $out"
printf '[{"number": 9, "pull_request": {}}]' > "$T/fx/issues.json"; ev workflow_dispatch
ok "event workflow_dispatch: a run by hand judges the labelled PRs like a schedule (Lead 84, 19 Nov)" "$([ $r = 0 ] && grep -q '^STATUS' <<< "$log" && ! grep -q 'not handled' <<< "$out" && echo 1)" "exit $r: $out / $log"
rm -f "$T/fx/issues.json"; ev push
ok "event push: the labelled PRs cannot be listed: red (exit 2, round 2 m5)" "$([ $r = 2 ] && echo 1)" "exit $r: $out"
# B206 part 2: Mergify's "dequeued" on a PR a failed batch held starts its full run by itself (no "/run full" by hand)
F7=3330000000000000000000000000000000000000
fail7() { jq -n --arg s $F7 '[{number: 880, title: "merge queue: checking #7 on main", body: "", user: {login: "mergify[bot]"}, head: {sha: $s, ref: "mergify/merge-queue/f", repo: {full_name: "o/r"}}}]' > "$T/fx/pulls.json"
  jq -n '{check_runs: [{name: "ci", app: {slug: "github-actions"}, status: "completed", conclusion: "failure", started_at: "2026-11-19T04:00:00Z", completed_at: "2026-11-19T04:30:00Z", details_url: "https://github.test/o/r/actions/runs/880/job/1"}]}' > "$T/fx/checks-$F7.json"
  jq -n '{jobs: [{name: "shard (9)", conclusion: "failure"}]}' > "$T/fx/jobs-880.json"; }
deq() { jq -n --arg a "${2:-labeled}" --arg l "${3:-dequeued}" --argjson n "$1" '{action: $a, label: {name: $l}, pull_request: {number: $n}}' > "$T/fx/ev.json"; ev pull_request_target; }
# LR-192: held() counts every check a batch must pass (ci, and skeleton where it runs), and a cancelled one fails it
b7() {  # b7 <name>:<conclusion>... → the checks on batch 880's commit (F7)
  local js='[]' x; for x in "$@"; do js=$(jq --arg n "${x%%:*}" --arg c "${x#*:}" '. + [{name: $n, app: {slug: "github-actions"}, status: "completed", conclusion: $c, started_at: "2026-11-19T04:00:00Z", completed_at: "2026-11-19T04:30:00Z", details_url: "https://github.test/o/r/actions/runs/880/job/1"}]' <<< "$js"); done
  jq -n --argjson r "$js" '{check_runs: $r}' > "$T/fx/checks-$F7.json"; }
prj 7 $HEAD1 false "review: approved,dequeued"; files 7 "$S/api/src/form.ts"; cmt 7 o OWNER "Reviewer: Approve $HEAD1"; fail7; nofull
b7 "ci:success" "skeleton:failure"; deq 7
ok "LR-192: a batch whose ci passed but whose skeleton failed held the PR: dequeued takes the label off and starts the full run" "$([ $r = 0 ] && grep -q '^UNLABEL 7' <<< "$log" && grep -qx "DISPATCH main 7 $HEAD1" <<< "$log" && echo 1)" "exit $r: $out / $log"
prj 7 $HEAD1 false "review: approved,dequeued"; nofull; b7 "ci:cancelled"; deq 7
ok "LR-192: a batch whose ci was cancelled held the PR: dequeued takes the label off and starts the full run" "$([ $r = 0 ] && grep -q '^UNLABEL 7' <<< "$log" && grep -qx "DISPATCH main 7 $HEAD1" <<< "$log" && echo 1)" "exit $r: $out / $log"
prj 7 $HEAD1 false "review: approved,dequeued"; nofull; b7 "ci:success" "guards:failure" "xfa-engine:failure"; deq 7
ok "LR-192 (review I1): guards and xfa-engine are queue conditions on the PR, not a batch's: their failure in a passed batch holds nothing" "$([ $r = 0 ] && ! grep -qE 'UNLABEL|DISPATCH' <<< "$log" && echo 1)" "exit $r: $out / $log"
F8=4440000000000000000000000000000000000000
jq -n --arg s7 $F7 --arg s8 $F8 '[{number: 881, title: "merge queue: checking #7 on main", body: "", user: {login: "mergify[bot]"}, head: {sha: $s8, ref: "mergify/merge-queue/g", repo: {full_name: "o/r"}}},
  {number: 880, title: "merge queue: checking #7 on main", body: "", user: {login: "mergify[bot]"}, head: {sha: $s7, ref: "mergify/merge-queue/f", repo: {full_name: "o/r"}}}]' > "$T/fx/pulls.json"
jq -n '{check_runs: [{name: "skeleton", app: {slug: "github-actions"}, status: "completed", conclusion: "success", completed_at: "2026-11-19T05:00:00Z", details_url: "https://github.test/o/r/actions/runs/881/job/1"}]}' > "$T/fx/checks-$F8.json"
prj 7 $HEAD1 false "review: approved,dequeued"; nofull; b7 "ci:failure"; deq 7
ok "LR-192 (review I3): a newer batch with only skeleton green (its ci not ended) has not passed: the older failed batch still decides (label off, full run)" "$([ $r = 0 ] && grep -q '^UNLABEL 7' <<< "$log" && grep -qx "DISPATCH main 7 $HEAD1" <<< "$log" && echo 1)" "exit $r: $out / $log"
fail7
prj 7 $HEAD1 false "review: approved,dequeued"; nofull; b7 "ci:success" "walk j_6:failure"; deq 7
ok "LR-192: a check no merge condition asks (a walk) failing in a passed batch holds nothing: no label off, no full run" "$([ $r = 0 ] && ! grep -qE 'UNLABEL|DISPATCH' <<< "$log" && echo 1)" "exit $r: $out / $log"
fail7; nofull
prj 7 $HEAD1 false "review: approved,dequeued"; files 7 "$S/api/src/form.ts"; cmt 7 o OWNER "Reviewer: Approve $HEAD1"; fail7; nofull; deq 7
ok "event dequeued after a failed batch: the label comes off, then the full run starts on the head (ci.yml on main, inputs pr and head), with a comment" "$([ $r = 0 ] && grep -n . <<< "$log" | awk -F: '/UNLABEL 7/ {u=$1} /DISPATCH main 7 '"$HEAD1"'/ {d=$1} END {exit !(u && d && u < d)}' && grep -q '^COMMENT 7 \*\*Queue gate (B206):\*\*' <<< "$log" && ! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
nofull; full 75 7 $HEAD1 completed success; HEADS="$HEAD1" run proof 7
ok "proof on a PR carrying dequeued (no RELABEL), full run green, no covered line: refused, the batch rule is asked (part 2 review M1)" "$([ $r = 1 ] && grep -q 'Batch failures covered: 880' <<< "$out" && echo 1)" "exit $r: $out"
prj 7 $HEAD1 false "review: approved"; HEADS="$HEAD1" run proof 7
ok "proof on the same PR without dequeued (a push, Mergify's queued): the batch line is not asked" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
prj 7 $HEAD1 false "review: approved,dequeued"; nofull
cirun $HEAD1 completed failure 2026-11-15T13:00:00Z; nofull; deq 7
ok "event dequeued: ci red on the head: no full run (fix it first)" "$([ $r = 0 ] && ! grep -q DISPATCH <<< "$log" && grep -q 'ci is red' <<< "$out" && echo 1)" "exit $r: $out / $log"
cirun $HEAD1 completed success 2026-11-15T13:00:00Z; FAIL_FULL=1; export FAIL_FULL; deq 7; unset FAIL_FULL
ok "event dequeued: the full runs cannot be read: the job is red (exit 2), never a silent no-start" "$([ $r = 2 ] && ! grep -q DISPATCH <<< "$log" && echo 1)" "exit $r: $out / $log"
full 70 7 $HEAD1 in_progress ""; deq 7
ok "event dequeued: a full run already running on the head: nothing started" "$([ $r = 0 ] && ! grep -q DISPATCH <<< "$log" && grep -q 'has not ended' <<< "$out" && echo 1)" "exit $r: $out / $log"
nofull; full 71 7 $HEAD1 completed success; jobs 71 "shard (9):failure"; deq 7
ok "event dequeued: a full run already green on the head: nothing started" "$([ $r = 0 ] && ! grep -q DISPATCH <<< "$log" && echo 1)" "exit $r: $out / $log"
# LR-189: Mergify's dequeued again on a PR whose failed batch is already covered keeps the label (#4174, 28 Nov)
c2() { jq -n --arg b "$1" --arg h "$HEAD1" '[{user: {login: "o"}, author_association: "OWNER", body: ("Reviewer: Approve " + $h)}, {user: {login: "o"}, author_association: "OWNER", body: $b}]' > "$T/fx/comments-7.json"; }
prj 7 $HEAD1 false "review: approved,dequeued"; nofull; full 71 7 $HEAD1 completed success; jobs 71 "shard (9):failure"; c2 "Batch failures covered: 880: shard (9) (passed in the full run)"; deq 7
ok "LR-189: event dequeued, the failed batch covered by a write-access line, full run green on the head: the label stays, nothing started" "$([ $r = 0 ] && ! grep -qE 'UNLABEL|DISPATCH' <<< "$log" && grep -q 'kept' <<< "$out" && echo 1)" "exit $r: $out / $log"
prj 7 $HEAD1 false "review: approved,dequeued"; c2 "Batch failures covered: 881: shard (9)"; deq 7
ok "LR-189: event dequeued, the line names another batch run: the label comes off" "$([ $r = 0 ] && grep -q '^UNLABEL 7' <<< "$log" && echo 1)" "exit $r: $out / $log"
prj 7 $HEAD1 false "review: approved,dequeued"; c2 "Batch failures covered: 880: shard (3)"; deq 7
ok "LR-189: event dequeued, the line misses the failed part: the label comes off" "$([ $r = 0 ] && grep -q '^UNLABEL 7' <<< "$log" && echo 1)" "exit $r: $out / $log"
prj 7 $HEAD1 false "review: approved,dequeued"; jobs 71 "shard (9):success"; c2 "no line"; deq 7
ok "LR-189: event dequeued, no line but every failed part passed in the green full run (OS-05): the label stays" "$([ $r = 0 ] && ! grep -qE 'UNLABEL|DISPATCH' <<< "$log" && grep -q 'kept' <<< "$out" && echo 1)" "exit $r: $out / $log"
prj 7 $HEAD1 false "review: approved,dequeued"; nofull; full 73 7 $OLD completed success; c2 "Batch failures covered: 880: shard (9)"; deq 7
ok "LR-189: event dequeued, covered but the green full run is on an older head: the label comes off, the full run starts on the head" "$([ $r = 0 ] && grep -q '^UNLABEL 7' <<< "$log" && grep -qx "DISPATCH main 7 $HEAD1" <<< "$log" && echo 1)" "exit $r: $out / $log"
# LR-191: a read error in covered() keeps the label and is red (exit 2); a missing part still takes it off
prj 7 $HEAD1 false "review: approved,dequeued"; nofull; full 71 7 $HEAD1 completed success; rm -f "$T/fx/jobs-71.json"; mv "$T/fx/comments-7.json" "$T/fx/c7.json"; deq 7
ok "LR-191: event dequeued, the PR's comments cannot be read: the label stays, the job is red (exit 2), nothing started" "$([ $r = 2 ] && ! grep -qE 'UNLABEL|DISPATCH' <<< "$log" && grep -q 'comments cannot be read' <<< "$out" && echo 1)" "exit $r: $out / $log"
mv "$T/fx/c7.json" "$T/fx/comments-7.json"; c2 "Batch failures covered: 880: shard (9)"; mv "$T/fx/jobs-880.json" "$T/fx/j880.json"; deq 7
ok "LR-191: event dequeued, the failed batch's jobs cannot be read: the label stays, the job is red (exit 2), nothing started" "$([ $r = 2 ] && ! grep -qE 'UNLABEL|DISPATCH' <<< "$log" && grep -q 'failed parts cannot be read' <<< "$out" && echo 1)" "exit $r: $out / $log"
mv "$T/fx/j880.json" "$T/fx/jobs-880.json"; jobs 71 "shard (9):failure"; c2 "Batch failures covered: 880: shard (3)"; deq 7
ok "LR-191: event dequeued, everything readable but the line misses the part: the label still comes off (exit 0)" "$([ $r = 0 ] && grep -q '^UNLABEL 7' <<< "$log" && echo 1)" "exit $r: $out / $log"
# LR-193: autocover's and fullproof's reads too: a read error keeps the label and is red (exit 2)
prj 7 $HEAD1 false "review: approved,dequeued"; nofull; full 71 7 $HEAD1 completed success; rm -f "$T/fx/jobs-71.json"; c2 "no line"; deq 7
ok "LR-193: event dequeued, no line and the green full run's jobs cannot be read (OS-05 cannot judge): the label stays, red (exit 2), nothing started" "$([ $r = 2 ] && ! grep -qE 'UNLABEL|DISPATCH' <<< "$log" && grep -q "full run 71's jobs cannot be read" <<< "$out" && echo 1)" "exit $r: $out / $log"
c2 "Batch failures covered: 880: shard (9)"; deq 7
ok "LR-193: event dequeued, the green full run's jobs cannot be read but a line covers and the full run is green: the label stays (exit 0)" "$([ $r = 0 ] && ! grep -qE 'UNLABEL|DISPATCH' <<< "$log" && grep -q 'kept' <<< "$out" && echo 1)" "exit $r: $out / $log"
prj 7 $HEAD1 false "review: approved,dequeued"; c2 "Batch failures covered: 880: shard (9)"; FAIL_FULL=1; export FAIL_FULL; deq 7; unset FAIL_FULL
ok "LR-193: event dequeued, covered by a line but the full runs cannot be read (fullproof): the label stays, red (exit 2), nothing started" "$([ $r = 2 ] && ! grep -qE 'UNLABEL|DISPATCH' <<< "$log" && grep -q 'full runs cannot be read' <<< "$out" && echo 1)" "exit $r: $out / $log"
prj 7 $HEAD1 false "review: approved,dequeued"; c2 "no line"; FAIL_FULL=1; export FAIL_FULL; deq 7; unset FAIL_FULL
ok "LR-193: event dequeued, no line and the full runs cannot be read (OS-05 cannot judge): the label stays, red (exit 2), nothing started" "$([ $r = 2 ] && ! grep -qE 'UNLABEL|DISPATCH' <<< "$log" && grep -q 'full runs cannot be read' <<< "$out" && echo 1)" "exit $r: $out / $log"
prj 7 $HEAD1 false "review: approved,dequeued"; nofull; full 71 7 $HEAD1 completed success; jobs 71 "shard (9):failure"; c2 "no line"; deq 7
ok "LR-193: event dequeued, everything readable, no line and the part red in the full run: the label still comes off (exit 0)" "$([ $r = 0 ] && grep -q '^UNLABEL 7' <<< "$log" && echo 1)" "exit $r: $out / $log"
cmt 7 o OWNER "Reviewer: Approve $HEAD1"; prj 7 $HEAD1 false "review: approved,dequeued"
nofull; full 72 7 $HEAD1 completed failure; jobs 72 "shard (9):failure"; deq 7
ok "event dequeued: a red full run on the same head: nothing started (a fix and a push first; never a cancel)" "$([ $r = 0 ] && ! grep -qE 'DISPATCH|RERUN' <<< "$log" && echo 1)" "exit $r: $out / $log"
nofull; rm -f "$T/fx/pulls.json"; deq 7
ok "event dequeued with no failed batch (a conflict, or by hand): no full run" "$([ $r = 0 ] && [ -z "$log" ] && grep -q 'no failed batch' <<< "$out" && echo 1)" "exit $r: $out / $log"
fail7; deq 7 labeled "review: approved"
ok "OS-87 (a): the review label put on a head a failed batch held, with no full run: the full run starts by itself (was: fresh only)" "$(grep -qx "DISPATCH main 7 $HEAD1" <<< "$log" && grep -q '^COMMENT 7 \*\*Queue gate (B206):\*\*' <<< "$log" && echo 1)" "exit $r: $out / $log"
rm -f "$T/fx/pulls.json"; deq 7 labeled "review: approved"
ok "OS-87 (a): the review label on a PR no failed batch held: no full run" "$(! grep -q '^DISPATCH' <<< "$log" && echo 1)" "exit $r: $out / $log"
fail7
deq 7 unlabeled dequeued
ok "event: dequeued taken off: no full run" "$(! grep -q DISPATCH <<< "$log" && echo 1)" "exit $r: $out / $log"
cmt 7 o OWNER "Reviewer: Approve $OLD"; deq 7
ok "event dequeued: the head has no reviewer's Approve: no full run (its code would run in a run of main)" "$([ $r = 0 ] && ! grep -q DISPATCH <<< "$log" && grep -q 'not an Approve' <<< "$out" && echo 1)" "exit $r: $out / $log"
cmt 7 o OWNER "Reviewer: Approve $HEAD1"; jq '.head.repo.full_name = "evil/fork"' "$T/fx/pr-7.json" > "$T/fx/x.json" && mv "$T/fx/x.json" "$T/fx/pr-7.json"; deq 7
ok "event dequeued: a fork's head: no full run (main's cache side)" "$([ $r = 0 ] && ! grep -q DISPATCH <<< "$log" && echo 1)" "exit $r: $out / $log"
prj 7 $HEAD1 false "review: approved,dequeued"; FAIL_DISPATCH=1; export FAIL_DISPATCH; deq 7; unset FAIL_DISPATCH
ok "event dequeued: GitHub refuses the dispatch: the run is red (exit 2), no comment claims a start" "$([ $r = 2 ] && ! grep -q '^COMMENT' <<< "$log" && echo 1)" "exit $r: $out / $log"
mv "$T/fx/checks-$F7.json" "$T/fx/x.json"; deq 7
ok "event dequeued: the batch's ci cannot be read: red (exit 2), nothing started" "$([ $r = 2 ] && ! grep -q DISPATCH <<< "$log" && echo 1)" "exit $r: $out / $log"
mv "$T/fx/x.json" "$T/fx/checks-$F7.json"; run start 7
ok "start (by hand): the same full run" "$([ $r = 0 ] && grep -qx "DISPATCH main 7 $HEAD1" <<< "$log" && echo 1)" "exit $r: $out / $log"
# Approve on a PR with no failed batch whose label waits (ci pending): no full run (P-743: never on every PR)
rm -f "$T/fx/pulls.json"; prj 7 $HEAD1; nofull; cirun $HEAD1 in_progress "" 2026-11-15T13:00:00Z; TRIG=approve run label 7
ok "approve, no failed batch, label waiting on ci: no full run started (P-743)" "$(! grep -q DISPATCH <<< "$log" && ! grep -q '^LABEL' <<< "$log" && echo 1)" "$out / $log"
cirun $HEAD1 completed success 2026-11-15T13:00:00Z; fail7
# a "Batch failures covered:" comment wakes the gate: the label goes on when the full run is green
prj 7 $HEAD1; full 73 7 $HEAD1 completed success
jq -n --arg h $HEAD1 '[{user: {login: "o"}, author_association: "OWNER", body: ("Reviewer: Approve " + $h)}, {user: {login: "o"}, author_association: "OWNER", body: "Batch failures covered: 880: shard (9)"}]' > "$T/fx/comments-7.json"
printf '{"issue": {"number": 7, "pull_request": {}}, "comment": {"body": "Batch failures covered: 880: shard (9)"}}' > "$T/fx/ev.json"; ev issue_comment
ok "event issue_comment: a Batch failures covered line wakes the gate: labelled (full run green, failures named)" "$([ $r = 0 ] && grep -qx 'LABEL 7' <<< "$log" && echo 1)" "exit $r: $out / $log"
rm -f "$T/fx/pulls.json"; prj 7 $HEAD1; cmt 7 o OWNER "Reviewer: Approve $HEAD1"; nofull; full 41 7 $HEAD1 completed success; full 42 9 $HEAD1 completed success

# --- review m1: a long file list is read whole (pipefail and SIGPIPE once made it "no app code")
prj 8 $HEAD1 false "review: approved"; cirun $HEAD1 completed success 2026-11-15T10:00:00Z
{ seq 1 2500 | sed "s|^|$S/api/src/f|; s|$|.ts|"; echo "$S/api/src/form.ts"; } | jq -R '{filename: .}' | jq -s . > "$T/fx/files-8.json"; run fresh 8
ok "fresh: 2,501 files with app code are app code (review m1): stale, failure" "$(grep -qx "STATUS $HEAD1 queue-fresh failure" <<< "$log" && echo 1)" "$out / $log"
( cd "$T/git" && git checkout -qb big main~0 && for i in $(seq 1 3000); do echo "$S/api/src/g$i.ts"; done | while read -r f; do echo x > "$f"; done && git add -A && GIT_COMMITTER_DATE=2026-11-15T12:30:00Z git commit -qm big && git checkout -q main && GIT_COMMITTER_DATE=2026-11-15T12:30:00Z git merge -q --no-ff big -m "Merge pull request #503 from o/big" )
seq 1 3000 | sed "s|^|$S/api/src/g|; s|$|.ts|" | jq -R '{filename: .}' | jq -s . > "$T/fx/files-8.json"; cirun $HEAD1 completed success 2026-11-15T12:10:00Z; run fresh 8
ok "fresh: 3,000 files shared with a merge are still a hit (round 2 m1: no grep -q in a pipe)" "$(grep -qx "STATUS $HEAD1 queue-fresh failure" <<< "$log" && echo 1)" "$out / $log"
files 8 "$S/api/src/form.ts"; rm -f "$T/fx/run-77.json"; run fresh 8
ok "fresh: the ci run cannot be read: pending, no re-run" "$(grep -qx "STATUS $HEAD1 queue-fresh pending" <<< "$log" && ! grep -q RERUN <<< "$log" && echo 1)" "$out / $log"

# --- P-822 (founder, 25 Nov): pr-suites green on the exact head before the label. SG=block: the rule as it will block;
# the default (warn, P-717 (2)) labels and says why. Only "success" counts: a PR whose plan picks no suite gets success
# from pr-suites.yml's job "pr-suites" (it runs always()), so skipped and neutral never stand for green.
rm -f "$T/fx/pulls.json"; prj 7 $HEAD1; files 7 "$S/api/src/form.ts"; cmt 7 o OWNER "Reviewer: Approve $HEAD1"; cirun $HEAD1 completed success 2026-11-15T13:00:00Z
SG=block run label 7
ok "P-822 block: pr-suites green on the head: labelled" "$(grep -qx 'LABEL 7' <<< "$log" && ! grep -q 'Warning' <<< "$log" && echo 1)" "$out / $log"
suites $HEAD1 completed failure; SG=block TRIG=approve run label 7
ok "P-822 block: pr-suites red on the head: refused, and the comment says \"pr-suites is not green on <sha>\"" "$(! grep -q '^LABEL' <<< "$log" && grep -q "^COMMENT 7 .*not put on by itself: pr-suites is not green on ${HEAD1:0:9}: failure" <<< "$log" && echo 1)" "$out / $log"
for st in completed:skipped completed:neutral completed:cancelled completed:timed_out in_progress:; do
  suites $HEAD1 "${st%%:*}" "${st#*:}"; SG=block run label 7
  ok "P-822 block: pr-suites \"$st\" on the head: refused (only success counts)" "$(! grep -q '^LABEL' <<< "$log" && grep -q 'pr-suites is not green' <<< "$out" && echo 1)" "$out / $log"
done
echo '{"check_runs": []}' > "$T/fx/suites-$HEAD1.json"; SG=block run label 7
ok "P-822 block: no pr-suites run on the head: refused" "$(! grep -q '^LABEL' <<< "$log" && grep -q 'no pr-suites run' <<< "$out" && echo 1)" "$out / $log"
suites $OLD completed success; SG=block run label 7
ok "P-822 block: pr-suites green only on an older head: refused" "$(! grep -q '^LABEL' <<< "$log" && grep -q "not green on ${HEAD1:0:9}: no pr-suites run" <<< "$out" && echo 1)" "$out / $log"
suites $HEAD1 completed success .github/workflows/other.yml; SG=block run label 7
ok "P-822 block: a green \"pr-suites\" from another workflow is not pr-suites.yml's: refused" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "$out / $log"
suites $HEAD1 completed success .github/workflows/pr-suites.yml workflow_dispatch; SG=block run label 7
ok "P-822 block: a green pr-suites run by hand (not the PR's pull_request run): refused" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "$out / $log"
suites $HEAD1 completed success; rm -f "$T/fx/run-88.json"; SG=block run eligible 7
ok "P-822 block: the pr-suites run cannot be read: not eligible, exit 3 (the sweep keeps the label, tries again)" "$([ $r = 3 ] && echo 1)" "exit $r: $out"
suites $HEAD1 completed failure; SG=block run eligible 7
ok "P-822 block: eligible says no on a red pr-suites (the sweep takes a bot's label off)" "$([ $r = 1 ] && grep -q 'pr-suites is not green' <<< "$out" && echo 1)" "exit $r: $out"
SG=warn run label 7
ok "P-822 warn (the kill switch): pr-suites red: labelled, and the comment warns it will refuse" "$(grep -qx 'LABEL 7' <<< "$log" && grep -q "^COMMENT 7 .*put on: .*\*\*Warning:\*\* pr-suites is not green on ${HEAD1:0:9}: failure.*warn-only for its first 24 h" <<< "$log" && echo 1)" "$out / $log"
ok "P-822: the switch is one line in queue-gate.sh, block by default (founder, 25 Nov: blocks on landing)" "$([ "$(grep -c '^SUITES_GATE=' "$G")" = 1 ] && grep -qx 'SUITES_GATE="${QG_SUITES_GATE:-block}"   # block | warn (the kill switch; any other value blocks)' "$G" && echo 1)" "$(grep -n '^SUITES_GATE=' "$G")"
suites $HEAD1 completed failure; run label 7
ok "P-822 default (no switch set): pr-suites red: refused, the comment says pr-suites is not green" "$(! grep -q '^LABEL' <<< "$log" && grep -q 'pr-suites is not green' <<< "$out" && echo 1)" "$out / $log"
# a person's label (label-guard.sh asks proof with RELABEL=1): the same rule, on the head or its walk back to the Approve
SG=block HEADS="$HEAD1" RELABEL=1 run proof 7
ok "P-822 block proof: a label just put on with pr-suites red: exit 1 naming it" "$([ $r = 1 ] && grep -q 'pr-suites is not green' <<< "$out" && echo 1)" "exit $r: $out"
suites $OLD completed success; SG=block HEADS=" $HEAD1 $OLD" RELABEL=1 run proof 7
ok "P-822 block proof: green only on the approved commit under a merge of main: refused, the head itself decides (breaker m1)" "$([ $r = 1 ] && grep -q "not green on ${HEAD1:0:9}" <<< "$out" && echo 1)" "exit $r: $out"
suites $HEAD1 completed success; SG=block HEADS=" $HEAD1 $OLD" RELABEL=1 run proof 7
ok "P-822 block proof: green on the head (HEADS as label-guard.sh gives it, a leading space): exit 0" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
suites $HEAD1 completed failure
SG=block HEADS="$HEAD1" run proof 7
ok "P-822 proof: a push (not a new label) never takes the label off for pr-suites (a merge of main re-runs it)" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
SG=warn HEADS="$HEAD1" RELABEL=1 run proof 7
ok "P-822 warn proof: a label just put on with pr-suites red is kept (warn)" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
# breaker M1: a check run counts only in its own run's check suite, that run on this head, of this PR into main, ended green
for c in "SR_CS=881:a check run in another check suite (made by another workflow's token)" "SR_HEAD=$OLD:a run of another commit" \
         "SR_BASE=side:a run of a PR into a side branch (its pr-suites.yml is that branch's)" "SR_PRS=[8]:a run of another PR" \
         "SR_CONC=failure:a green check run whose run ended red" "SR_STATUS=in_progress:a green check run whose run has not ended"; do
  ( export "${c%%:*}"; suites $HEAD1 completed success ); SG=block run label 7
  ok "P-822 block (breaker M1): ${c#*:}: refused" "$(! grep -q '^LABEL' <<< "$log" && grep -q 'pr-suites is not green' <<< "$out" && echo 1)" "$out / $log"
done
suites $HEAD1 completed success; jq '.check_runs = [.check_runs[0] + {conclusion: "failure", started_at: "2026-11-15T11:00:00Z"}, .check_runs[0]]' "$T/fx/suites-$HEAD1.json" > "$T/fx/x.json" && mv "$T/fx/x.json" "$T/fx/suites-$HEAD1.json"
SG=block run label 7
ok "P-822 block (breaker m2): a newer red run beside an older green one on the head: refused, the newest decides" "$(! grep -q '^LABEL' <<< "$log" && grep -q 'failure on' <<< "$out" && echo 1)" "$out / $log"
suites $HEAD1 in_progress ""; SG=block run eligible 7
ok "P-822 block (review m3): a re-run in progress: eligible exits 3, the sweep keeps the label and tries again" "$([ $r = 3 ] && echo 1)" "exit $r: $out"
suites $HEAD1 completed failure; SG=Block run label 7
ok "P-822: a switch value other than warn blocks (fails closed)" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "$out / $log"
suites $HEAD1 completed success; rm -f "$T/fx/run-88.json"; SG=warn run eligible 7
ok "P-822 warn (review m2): an unreadable pr-suites never makes eligible exit 3 by itself: eligible" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
suites $HEAD1 completed success
W2="$(git -C "$TOOLS" rev-parse --show-toplevel)/.github/workflows/queue-gate.yml"
ok "P-822: queue-gate.yml wakes when pr-suites ends, as when ci ends" "$(python3 -I -c 'import sys,yaml; d=yaml.safe_load(open(sys.argv[1])); print("ok" if set(d[True]["workflow_run"]["workflows"]) == {"ci", "pr-suites"} else "no")' "$W2" | grep -qx ok && echo 1)" "$(grep -n 'workflows:' "$W2")"
suites $HEAD1 completed success; prj 7 $HEAD1

# --- OS-82 (OS-PM 4, 26 Nov): a tools-only PR whose only pr-suites run predates the job "pr-suites" (#3632, 25 Nov 19:16
# UTC) has no "pr-suites" check run: its plan succeeded and the job "parts" was skipped (the change reaches no suite).
# label-guard.sh asks proof with RELABEL=1; #3693 lost its label this way at 05:43 UTC. Only that exact shape counts.
oldrun() {  # oldrun <head> <run conclusion> <parts conclusion> [plan annotation title] [pr-suites job conclusion] → run 99
  echo '{"check_runs": []}' > "$T/fx/suites-$1.json"
  jq -n --arg h "${SR_HEAD:-$1}" --arg co "$2" --argjson n "${SR_PRS:-[7]}" --arg b "${SR_BASE:-main}" --arg st "${SR_STATUS:-completed}" '{workflow_runs: [{id: 99,
    path: ".github/workflows/pr-suites.yml", event: "pull_request", head_sha: $h, status: $st, conclusion: (if $co == "" then null else $co end),
    run_started_at: "2026-11-25T16:48:17Z", created_at: (env.SR_CREATED // "2026-11-25T16:48:15Z"), pull_requests: ($n | map({number: ., base: {ref: $b}}))}]}' > "$T/fx/suiteruns.json"
  jq -n --arg pc "$3" --arg x "${5:-}" '{jobs: ([{id: 990, name: "plan", conclusion: "success"},
    {id: 991, name: (if $pc == "skipped" then "parts" else "parts (1)" end), conclusion: $pc}]
    + (if $x == "" then [] else [{id: 992, name: "pr-suites", conclusion: $x}] end))}' > "$T/fx/jobs-99.json"
  jq -n --arg t "${4:-}" --arg lv "${SR_LEVEL:-warning}" 'if $t == "" then [] elif $t == "-" then [{title: "", annotation_level: $lv}] else [{title: $t, annotation_level: $lv}] end' > "$T/fx/annot-990.json"; }
TOOLF=ai-workers/x/product/tools/records-pr.sh
prj 7 $HEAD1 false "review: approved"; files 7 "$TOOLF"; cmt 7 o OWNER "Reviewer: Approve $HEAD1"; NOSUITES=1 cirun $HEAD1 completed success 2026-11-15T13:00:00Z
oldrun $HEAD1 success skipped; SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
ok "OS-82: tools-only PR, its pr-suites run skipped parts (no job pr-suites yet): a label just put on is kept (label-guard proof exit 0)" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
oldrun $HEAD1 success skipped "pr-suites (report only)"; SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
ok "OS-82: the old plan warned (pr-base or the picker failed, so parts were skipped): refused" "$([ $r = 1 ] && grep -q 'pr-suites is not green' <<< "$out" && echo 1)" "exit $r: $out"
oldrun $HEAD1 success success; SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
ok "OS-82: parts ran (no check pr-suites): refused, only skipped parts count" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
oldrun $HEAD1 success skipped "" failure; SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
ok "OS-82: the run has a job pr-suites (red) but no check run read: refused, that job decides" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
oldrun $HEAD1 failure skipped; SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
ok "OS-82: the run itself ended red: refused" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
SR_STATUS=in_progress oldrun $HEAD1 "" skipped; QG_NOW=1795626000 SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
ok "OS-82: the run has not ended: pending, exit 3 (LR-169: label-guard keeps the label; the run's end judges it)" "$([ $r = 3 ] && grep -q 'has not ended (LR-169)' <<< "$out" && echo 1)" "exit $r: $out"
for c in "SR_HEAD=$OLD:a run on another head" "SR_PRS=[8]:a run of another PR" "SR_BASE=side:a run of a PR into a side branch"; do
  ( export "${c%%:*}"; oldrun $HEAD1 success skipped ); SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
  ok "OS-82: ${c#*:}: refused" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
done
oldrun $HEAD1 success skipped -; SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
ok "OS-82 (review M1): the old plan step died before its warning (an untitled warning): refused" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
SR_LEVEL=failure oldrun $HEAD1 success skipped -; SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
ok "OS-82 (review M1): a failure annotation on plan (\"Process completed with exit code 1\"): refused" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
SR_LEVEL=notice oldrun $HEAD1 success skipped "pr-suites (report only)"; SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
ok "OS-82: a pr-suites-titled annotation at any level: refused" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
SR_LEVEL=notice oldrun $HEAD1 success skipped "Some notice"; SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
ok "OS-82: a notice annotation on plan is no failure: kept" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
files 7 "$TOOLF" "$S/api/src/form.ts"; oldrun $HEAD1 success skipped; SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
ok "OS-82 (review M1): the PR changes app code (change-kind.sh may have crashed into \"no suite\"): refused" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
files 7 "$TOOLF" "$S/README.md" "ai-workers/x/product/STATE.md"; oldrun $HEAD1 success skipped; SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
ok "OS-82: a doc under prototype/ is not app code: kept" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
files 7 "$TOOLF"; SR_CREATED=2026-11-25T19:16:45Z oldrun $HEAD1 success skipped; SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
ok "OS-82 (review m1): a run created when #3632 merged or later (it should have the job pr-suites): refused" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
oldrun $HEAD1 success skipped; rm -f "$T/fx/jobs-99.json"; SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
ok "OS-82: the run's jobs cannot be read: proof exit 2 (the guard fails closed, never a silent keep)" "$([ $r = 2 ] && echo 1)" "exit $r: $out"
oldrun $HEAD1 success skipped; rm -f "$T/fx/annot-990.json"; SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
ok "OS-82: the plan's annotations cannot be read: proof exit 2" "$([ $r = 2 ] && echo 1)" "exit $r: $out"
oldrun $HEAD1 success skipped; suites $HEAD1 completed failure; SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
ok "OS-82: a real pr-suites check run (red) on the head wins over an old run's skipped parts" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
rm -f "$T/fx/suiteruns.json" "$T/fx/jobs-99.json" "$T/fx/annot-990.json"; prj 7 $HEAD1; files 7 "$S/api/src/form.ts"; suites $HEAD1 completed success

# --- OS-87 (Lead 2, 26 Nov): a reviewed head with no pr-suites run of its own (or a skipped one: pushed while a draft) gets
# one by workflow_dispatch, once per head, logged on the PR; that run, named "pr-suites PR #<n> <head>", counts for P-822.
sd() {  # sd <id> <pr> <head> <status> <conclusion> [branch] [job pr-suites conclusion] → the newest dispatched pr-suites run
  jq -n --argjson id "$1" --arg t "pr-suites PR #$2 $3" --arg s "$4" --arg c "$5" --arg b "${6:-main}" '{workflow_runs: [{id: $id, display_title: $t,
    path: ".github/workflows/pr-suites.yml", event: "workflow_dispatch", head_branch: $b, status: $s, conclusion: (if $c == "" then null else $c end), created_at: "2026-11-26T08:00:00Z"}]}' > "$T/fx/sdisp.json"
  jq -n --arg j "${7:-success}" '{jobs: [{name: "plan", conclusion: "success"}, {name: "pr-suites", conclusion: $j}]}' > "$T/fx/jobs-$1.json"; }
rm -f "$T/fx/pulls.json" "$T/fx/sdisp.json"; prj 7 $HEAD1; files 7 "$S/api/src/form.ts"; cmt 7 o OWNER "Reviewer: Approve $HEAD1"; NOSUITES=1 cirun $HEAD1 completed success 2026-11-15T13:00:00Z
suites $HEAD1 completed skipped; SG=block TRIG=approve run label 7
ok "OS-87 (b): Approve on a head whose only pr-suites run was skipped (a draft's push): a pr-suites run starts on it, with a comment; no label yet" "$(grep -qx "SDISPATCH main 7 $HEAD1" <<< "$log" && grep -q '^COMMENT 7 \*\*Queue gate (OS-87):\*\* the head 111111111 has no pr-suites run of its own' <<< "$log" && ! grep -q '^LABEL' <<< "$log" && echo 1)" "$out / $log"
echo '{"check_runs": []}' > "$T/fx/suites-$HEAD1.json"; SG=block TRIG=approve run label 7
ok "OS-87 (b): Approve on a head with no pr-suites run at all: one starts" "$(grep -qx "SDISPATCH main 7 $HEAD1" <<< "$log" && echo 1)" "$out / $log"
sd 61 7 $HEAD1 in_progress ""; SG=block TRIG=approve run label 7
ok "OS-87: once per head: the gate's run already running: nothing started, the label waits (pending)" "$(! grep -q SDISPATCH <<< "$log" && ! grep -q '^LABEL' <<< "$log" && grep -q 'pr-suites run 61 (started by the queue gate) has not ended' <<< "$out" && echo 1)" "$out / $log"
sd 61 7 $HEAD1 completed success; SG=block TRIG=approve run label 7
ok "OS-87: the gate's run green (its job pr-suites success): labelled, nothing started" "$(grep -qx 'LABEL 7' <<< "$log" && ! grep -q SDISPATCH <<< "$log" && echo 1)" "$out / $log"
SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
ok "OS-87: ... and the label guard's proof keeps a label put on that head (exit 0)" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
sd 61 7 $HEAD1 completed success main failure; SG=block TRIG=approve run label 7
ok "OS-87: the gate's run whose job pr-suites is red: refused, nothing started again (fix and push)" "$(! grep -q '^LABEL' <<< "$log" && ! grep -q SDISPATCH <<< "$log" && grep -q 'failure on 111111111: its pr-suites run 61' <<< "$out" && echo 1)" "$out / $log"
for c in "side:a run on another ref (a branch's pr-suites.yml)" "$OLD:a run named for another head"; do
  if [ "${c%%:*}" = side ]; then sd 61 7 $HEAD1 completed success side; else sd 61 7 $OLD completed success; fi
  SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
  ok "OS-87: ${c#*:} does not count: refused" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
done
rm -f "$T/fx/sdisp.json"; rm -f "$T/fx/jobs-61.json"
printf '{"workflow_run": {"event": "workflow_dispatch", "path": ".github/workflows/pr-suites.yml", "display_title": "pr-suites PR #7 %s", "pull_requests": []}}' $HEAD1 > "$T/fx/ev.json"; sd 61 7 $HEAD1 completed success; ev workflow_run
ok "OS-87: the gate's pr-suites run ends (workflow_run): the gate judges PR 7 from the run's name and labels it" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "exit $r: $out / $log"
rm -f "$T/fx/sdisp.json"
cmt 7 o OWNER "Reviewer: Approve $OLD"; SG=block TRIG=approve run label 7
ok "OS-87: no Approve on the head: no pr-suites run started (its code would run in a run of main)" "$(! grep -q SDISPATCH <<< "$log" && echo 1)" "$out / $log"
cmt 7 o OWNER "Reviewer: Approve $HEAD1"; prj 7 $HEAD1 true; SG=block TRIG=approve run label 7
ok "OS-87: a draft: no pr-suites run started" "$(! grep -q SDISPATCH <<< "$log" && echo 1)" "$out / $log"
prj 7 $HEAD1; jq '.head.repo.full_name = "evil/fork"' "$T/fx/pr-7.json" > "$T/fx/x.json" && mv "$T/fx/x.json" "$T/fx/pr-7.json"; SG=block TRIG=approve run label 7
ok "OS-87: a fork's head: no pr-suites run started" "$(! grep -q SDISPATCH <<< "$log" && echo 1)" "$out / $log"
prj 7 $HEAD1 false "review: approved"; SG=block TRIG=approve run label 7
ok "OS-87: a head already labelled gets its missing pr-suites run on an Approve too" "$(grep -qx "SDISPATCH main 7 $HEAD1" <<< "$log" && echo 1)" "$out / $log"
prj 7 $HEAD1; export FAIL_SDISPATCH=1; SG=block TRIG=approve run label 7; unset FAIL_SDISPATCH
ok "OS-87: GitHub refuses the dispatch: the run is red (exit 2), no comment claims a start" "$([ $r = 2 ] && ! grep -q '(OS-87)' <<< "$log" && echo 1)" "exit $r: $out / $log"
suites $HEAD1 completed success; rm -f "$T/fx/sdisp.json"
W87="$(git -C "$TOOLS" rev-parse --show-toplevel)/.github/workflows/queue-gate.yml"
ok "OS-87: queue-gate.yml wakes when the gate's pr-suites run (workflow_dispatch on main, \"pr-suites PR #\") ends" "$(grep -qF "(github.event.workflow_run.event == 'workflow_dispatch' && github.event.workflow_run.head_branch == 'main' && startsWith(github.event.workflow_run.display_title, 'pr-suites PR #'))" "$W87" && echo 1)" "no wake clause"
# --- P-823 (founder, 25 Nov): read first (workflows, permissions, destructive migrations) or read after the label (money,
# additive migrations, public routes); a migration is judged on the PR's added lines, never its name. PR 9 is drawn for
# the 1-in-3 after-read (9 mod 3 = 0), PR 7 is not.
fp() {  # fp <n> <path> <status> <patch> ... → files-<n>.json with status and patch (GitHub's form)
  local n=$1; shift; local a='[]'
  while [ $# -ge 3 ]; do a=$(jq -c --arg f "$1" --arg s "$2" --arg p "$3" '. + [{filename: $f, status: $s, patch: $p, changes: 1}]' <<< "$a"); shift 3; done
  echo "$a" > "$T/fx/files-$n.json"; }
MG="$S/prisma/migrations/20261125090000_cases__add_case_notes/migration.sql"
ADD=$'@@ -0,0 +1,5 @@\n+-- Adds case notes; we never drop or delete one (comment lines are not read)\n+CREATE TABLE "case_note" ("id" TEXT NOT NULL, "case_id" TEXT NOT NULL);\n+CREATE INDEX "case_note_case_idx" ON "case_note"("case_id");\n+ALTER TABLE "case" ADD COLUMN "notes" TEXT;'
prj 9 $HEAD1; cmt 9 o OWNER "Reviewer: Approve $HEAD1"; cirun $HEAD1 completed success 2026-11-15T13:00:00Z
fp 9 "$MG" added "$ADD"; run label 9
ok "P-823 plant: an additive migration (ON DELETE CASCADE onto its own new table and a comment saying drop are not destructive), drawn: labelled, \"Lead after-read owed: migration\" and after-read: other" "$(grep -qx 'LABEL 9' <<< "$log" && grep -q "^COMMENT 9 \*\*Queue gate (P-823):\*\* Lead after-read owed: migration #9 $HEAD1 (1 in 3" <<< "$log" && grep -qx 'LABELNAME 9 after-read: other' <<< "$log" && echo 1)" "$out / $log"
fp 7 "$MG" added "$ADD"; run label 7
ok "P-823: the same additive migration, not drawn (7 mod 3 = 1): labelled, says so, no after-read label" "$(grep -qx 'LABEL 7' <<< "$log" && grep -q '^COMMENT 7 \*\*Queue gate (P-823):\*\* read after the label (migration), not drawn' <<< "$log" && ! grep -q '^LABELNAME' <<< "$log" && echo 1)" "$out / $log"
for c in 'DROP COLUMN:+ALTER TABLE "case" DROP COLUMN "notes";' 'named additive, adds a DROP:+ALTER TABLE "case" DROP CONSTRAINT "case_pkey";' 'lower case:+drop table "old_case";' \
         'RENAME:+ALTER TABLE "case" RENAME COLUMN "a" TO "b";' 'TRUNCATE:+TRUNCATE "case_note";' 'DELETE FROM over two lines:+DELETE'$'\n''+  FROM "case_note" WHERE true;'; do
  fp 9 "$MG" added "@@ -0,0 +1,3 @@"$'\n'"+CREATE TABLE \"x\" (\"id\" TEXT);"$'\n'"${c#*:}"; TRIG=approve run label 9
  ok "P-823 plant: a migration named additive whose added lines say ${c%%:*}: refused, read first" "$(! grep -q '^LABEL' <<< "$log" && grep -q "keeps the Lead's read first" <<< "$out" && grep -q 'a migration that is not additive' <<< "$out" && grep -q '^COMMENT 9 .*not put on by itself' <<< "$log" && echo 1)" "$out / $log"
done
# The scanner's own cases (comments, strings, $ bodies, calls, dots, operators, the narrowing): check-migration-additive.sh
ALLF=$(cat <<'SQL'
@@ -0,0 +1,6 @@
+CREATE TABLE "n" ("id" TEXT NOT NULL, "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "amt" DECIMAL(65,30), "p" TEXT REFERENCES "p"("id") ON DELETE CASCADE, CONSTRAINT "n_pkey" PRIMARY KEY ("id"));
+CREATE UNIQUE INDEX "n_p_key" ON "n"("p");
+ALTER TABLE "case" ADD COLUMN "kind" TEXT;
+ALTER TABLE "case" ADD COLUMN "score" DOUBLE PRECISION NOT NULL;
+ALTER TABLE "case" ADD COLUMN "seen_at" TIMESTAMP(3);
+ALTER TABLE "case" ADD COLUMN "tags" TEXT[];
SQL
)
fp 9 "$MG" added "$ALLF"; run label 9
ok "P-823: an additive migration of the three allowed forms (the tech lead, 12:50 IST): a new table, an index on it, ADD COLUMN of a built-in type with no default: labelled, read after" "$(grep -qx 'LABEL 9' <<< "$log" && grep -q 'Lead after-read owed: migration #9' <<< "$log" && echo 1)" "$out / $log"
fp 9 "$MG" modified "$ADD"; run label 9
ok "P-823 plant: an edit to a migration (status modified), additive lines or not: refused, read first" "$(! grep -q '^LABEL' <<< "$log" && grep -q 'an edit, rename or removal of a migration' <<< "$out" && echo 1)" "$out / $log"
fp 9 "$MG" removed ""; run label 9
ok "P-823 plant: a migration removed (no patch): refused, read first" "$(! grep -q '^LABEL' <<< "$log" && grep -q "read first" <<< "$out" && echo 1)" "$out / $log"
fp 9 "$S/prisma/schema/cases.prisma" modified $'@@ -1,2 +1,3 @@\n model Case {\n+  notes String?\n }' "$MG" added "$ADD"; run label 9
ok "P-823: a schema change that only adds lines, with its additive migration: labelled, read after (migration)" "$(grep -qx 'LABEL 9' <<< "$log" && grep -q 'Lead after-read owed: migration #9' <<< "$log" && echo 1)" "$out / $log"
fp 9 "$S/prisma/schema/cases.prisma" modified $'@@ -1,3 +1,2 @@\n model Case {\n-  notes String?\n }'; run label 9
ok "P-823 plant: a schema change that removes a line: refused, read first" "$(! grep -q '^LABEL' <<< "$log" && grep -q 'a schema change that removes' <<< "$out" && echo 1)" "$out / $log"
for f in ".github/workflows/ci.yml" "$S/api/src/platform/identity/keys.ts" "$S/api/src/permissions.ts"; do
  fp 9 "$f" modified $'@@ -1 +1,2 @@\n x\n+y' "$MG" added "$ADD"; run label 9
  ok "P-823 plant: $f beside an additive migration: refused, read first (workflows and permissions)" "$(! grep -q '^LABEL' <<< "$log" && grep -q "read first" <<< "$out" && echo 1)" "$out / $log"
done
fp 9 "$S/api/src/front-office/booking/public.controller.ts" modified $'@@ -1 +1,2 @@\n x\n+y'; run label 9
ok "P-823: a public route file: labelled, \"Lead after-read owed: public\"" "$(grep -qx 'LABEL 9' <<< "$log" && grep -q "Lead after-read owed: public #9 $HEAD1" <<< "$log" && grep -qx 'LABELNAME 9 after-read: other' <<< "$log" && echo 1)" "$out / $log"
fp 9 "$S/api/src/platform/settings/routes.ts" modified $'@@ -1 +1,3 @@\n x\n+  @OpenRead("a door without sign-in")\n+  @Get("hours")'; run label 9
ok "P-823: an API file that adds an OpenRead( route: read after as a public route" "$(grep -qx 'LABEL 9' <<< "$log" && grep -q 'Lead after-read owed: public #9' <<< "$log" && echo 1)" "$out / $log"
fp 9 "$S/api/src/billing/invoice.ts" modified $'@@ -1 +1,2 @@\n x\n+y' "$MG" added "$ADD"; run label 9
ok "P-823: money and an additive migration: the money line wins (within the hour)" "$(grep -q 'Lead after-read owed: migration, money #9 .*(money: within the hour' <<< "$log" && grep -qx 'LABELNAME 9 after-read: money' <<< "$log" && echo 1)" "$out / $log"
fp 9 "$S/api/src/billing/invoice.ts" modified $'@@ -1 +1,2 @@\n x\n+y'; FAIL_AFTERLABEL=1; export FAIL_AFTERLABEL; run label 9; unset FAIL_AFTERLABEL
ok "P-823 (#3661 review M3): the after-read label cannot be put on: review: approved is not put on either, exit 2" "$([ $r = 2 ] && ! grep -q '^LABEL 9' <<< "$log" && grep -q 'is not put on either' <<< "$out" && echo 1)" "exit $r: $out / $log"
fp 9 "$S/api/src/billing/invoice.ts" modified $'@@ -1 +1,2 @@\n x\n+y'; run label 9
ok "P-823 (#3661 review M3): the after-read label goes on before review: approved" "$(grep -n -e 'LABELNAME 9 after-read: money' -e '^LABEL 9$' <<< "$log" | head -1 | grep -q 'after-read: money' && echo 1)" "$log"
fp 9 "$S/api/src/form.ts" modified $'@@ -1 +1,2 @@\n x\n+y'; run label 9
ok "P-823: no read-after path: labelled with no after-read line" "$(grep -qx 'LABEL 9' <<< "$log" && ! grep -q 'after-read' <<< "$log" && echo 1)" "$out / $log"
fp 9 "$MG" added "$ADD"; LEAD_READ_PATHS=/nonexistent; export LEAD_READ_PATHS; run label 9; unset LEAD_READ_PATHS
ok "P-823: lead-read-paths.txt unreadable: refused (fails closed)" "$(! grep -q '^LABEL' <<< "$log" && grep -q 'unreadable' <<< "$out" && echo 1)" "$out / $log"
fp 9 "$S/prisma.config.ts" modified $'@@ -1 +1 @@\n-  migrations: { path: "prisma/migrations" },\n+  migrations: { path: "prisma/m2" },'; run label 9
ok "P-823 (#3661 review M5): prisma.config.ts (it names the migrations path): read first" "$(! grep -q '^LABEL' <<< "$log" && grep -q 'read first' <<< "$out" && echo 1)" "$out / $log"
sed 's/^# --- read-after migration/# --- read-after migratoin/' "$TOOLS/lead-read-paths.txt" > "$T/lrp-typo.txt"
fp 9 "$MG" added $'@@ -0,0 +1 @@\n+DROP TABLE "case";'; LEAD_READ_PATHS="$T/lrp-typo.txt"; export LEAD_READ_PATHS; run label 9; unset LEAD_READ_PATHS
ok "P-823 (#3661 review m6): a typo in a read-after marker fails closed (never a DROP read as money)" "$(! grep -q '^LABEL' <<< "$log" && grep -q 'without its marker' <<< "$out" && echo 1)" "$out / $log"
fp 9 "$MG" added "$ADD"; run eligible 9
ok "P-823: eligible for an additive migration (the sweep keeps the gate's label)" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
files 7 "$S/api/src/form.ts"; files 9 "$S/api/src/form.ts"

# --- the wiring
R=$(git -C "$TOOLS" rev-parse --show-toplevel); M="$R/.mergify.yml"; W="$R/.github/workflows/queue-gate.yml"
ok ".mergify.yml: the product queue needs queue-fresh for a PR touching prototype/" "$(awk '/- name: product/,/- name: records/' "$M" | grep -q 'check-success = queue-fresh' && awk '/- name: product/,/- name: records/' "$M" | grep -qF -- '-files ~= /prototype/' && echo 1)" "no queue-fresh condition in the product queue"
ok "queue-gate.yml runs main's copy of queue-gate.sh on comments, ci runs, labels and pushes to main" "$([ -f "$W" ] && grep -q 'ref: main' "$W" && grep -q 'queue-gate.sh event' "$W" && grep -q 'issue_comment' "$W" && grep -q 'workflow_run' "$W" && ! grep -qE 'refs/pull|head\.sha' "$W" && grep -q '"OWNER","MEMBER","COLLABORATOR"' "$W" && grep -q 'types: \[labeled, unlabeled\]' "$W" && echo 1)" "$W (an outsider's comment must start no write-token run, review m2)"
wd=$(python3 -I -c 'import sys,yaml; d=yaml.safe_load(open(sys.argv[1])); on=d[True]; print("ok" if "workflow_dispatch" in on and "github.event_name == '"'"'workflow_dispatch'"'"'" in d["jobs"]["gate"]["if"] else "no")' "$W" 2>&1)
fw=$(python3 -I -c 'import sys,yaml; q=yaml.safe_load(open(sys.argv[1])); g=yaml.safe_load(open(sys.argv[2])); c=yaml.safe_load(open(sys.argv[3])); bad=[]
i=" ".join(q["jobs"]["gate"]["if"].split())
if "github.event.workflow_run.event == '"'"'workflow_dispatch'"'"' && github.event.workflow_run.head_branch == '"'"'main'"'"' && startsWith(github.event.workflow_run.display_title, '"'"'full-run PR #'"'"')" not in i: bad.append("queue-gate.yml does not wake when a full run ends")
env=lambda j, n: [s for s in j["steps"] if n in str(s.get("run", ""))][0].get("env", {})
if "FULL_RUN_FROM" in open(sys.argv[1]).read().replace("No FULL_RUN_FROM any more", "") or "FULL_RUN_FROM" in open(sys.argv[2]).read(): bad.append("FULL_RUN_FROM is still read (B206 part 2 removed it)")
if "github.event.action == '"'"'labeled'"'"' && github.event.label.name == '"'"'dequeued'"'"'" not in i: bad.append("queue-gate.yml does not wake when Mergify puts dequeued on a PR (B206 part 2)")
if "contains(github.event.comment.body, '"'"'Batch failures covered:'"'"')" not in i: bad.append("queue-gate.yml does not wake on a Batch failures covered comment")
if g["jobs"]["sweep"]["steps"][0].get("with", {}).get("fetch-depth") != 0: bad.append("the sweep checkout lacks main history (fetch-depth: 0): no full run would count")
if q["jobs"]["gate"]["steps"][0].get("with", {}).get("fetch-depth") != 0: bad.append("the gate checkout lacks main history")
on=c[True]; ins=(on.get("workflow_dispatch") or {}).get("inputs") or {}
import re
txt=open(sys.argv[3]).read()
if len(re.findall(r"GATE_B_NOT_TESTED: \"\$\{\{ github.event_name == .workflow_dispatch. && .warn. \|\| .. \}\}\"", txt)) != 3: bad.append("ci.yml: gate B must warn, not fail, on NOT TESTED in a full run (kind, fast, packs), as in a batch")
if re.search(r"^ *cache: npm *$", txt, re.M): bad.append("ci.yml: a full run (a run of main) must not save to the cache of main")
kb=[s for s in c["jobs"]["kind"]["steps"] if s.get("id") == "b"][0]
if "vars.REVIEWERS" not in str(kb["env"].get("REVIEWERS")) or "reviewer:" not in kb["run"] or kb["run"].find("reviewer:") > kb["run"].find("pr-base.sh") or not re.search(r"grep -qx .\[1-9\]\[0-9\]\*. <<< \"\$ok\" \|\|( [^\n]*/claude-approve\.sh\" check \\\n\s*\|\|)? \{[^}]*exit 1; \}", kb["run"]): bad.append("ci.yml: a full run must check for a reviewed head before the PR code is merged in")
if set(ins) != {"pr", "head"}: bad.append("ci.yml workflow_dispatch inputs are not pr and head: %s" % list(ins))
if "format('"'"'full-run PR #{0} {1}'"'"', inputs.pr, inputs.head)" not in str(c.get("run-name")): bad.append("ci.yml does not name a full run by its inputs")
print("; ".join(bad) or "ok")' "$W" "${W%/*}/label-guard.yml" "${W%/*}/ci.yml" 2>&1)
ok "CI-PRE wiring: queue-gate.yml wakes when a full run ends; and on dequeued and covered lines; gate and sweep hold main's history; no FULL_RUN_FROM; ci.yml names a full run by its inputs pr and head" "$([ "$fw" = ok ] && echo 1)" "$fw"
ok "queue-gate.yml can be run by hand (workflow_dispatch) and its gate job runs then (Lead 84, 19 Nov: schedules can be dropped)" "$([ "$wd" = ok ] && echo 1)" "$wd"
# --- LR-169 (founder A455, #4019): marked ready 06:11:44Z after a draft push; labelled 06:12:23Z; the head's only "pr-suites"
# check run was the draft's skipped one while the ready-for-review run (started 06:11:46Z) had not made its job yet.
lr169() {  # lr169 <run status> [run conclusion] → the draft's skipped check run (run 88) and the ready run 99 of PR 7 on HEAD1
  suites $HEAD1 completed skipped
  jq -n --arg st "$1" --arg co "${2:-}" --arg h "${SR_HEAD:-$HEAD1}" --argjson n "${SR_PRS:-[7]}" --arg b "${SR_BASE:-main}" --arg p "${SR_PATH:-.github/workflows/pr-suites.yml}" '{workflow_runs: [{id: 99, path: $p,
    event: "pull_request", head_sha: $h, status: $st, conclusion: (if $co == "" then null else $co end), created_at: "2026-11-28T06:11:46Z",
    pull_requests: ($n | map({number: ., base: {ref: $b}}))}]}' > "$T/fx/suiteruns.json"
  }
export QG_NOW=1795846363   # the label guard's run on #4019; the ready run started 06:11:46Z
prj 7 $HEAD1 false "review: approved"; cirun $HEAD1 completed success 2026-11-28T06:11:46Z; lr169 in_progress
SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
ok "LR-169 (#4019): a label put on while the ready run is going: pending, exit 3 (kept), not skipped" "$([ $r = 3 ] && grep -q 'run 99 on 111111111 (the PR marked ready after a draft push) has not ended' <<< "$out" && echo 1)" "exit $r: $out"
lr169 queued; SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
ok "LR-169: ... a queued ready run counts as on its way too" "$([ $r = 3 ] && echo 1)" "exit $r: $out"
lr169 completed skipped; SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
ok "LR-169: with no run on its way, the draft's skipped run still refuses (exit 1)" "$([ $r = 1 ] && grep -q 'pr-suites is not green' <<< "$out" && echo 1)" "exit $r: $out"
for c in "SR_HEAD=$OLD:a run on another head" "SR_PRS=[8]:a run of another PR" "SR_BASE=side:a run into a side branch" "SR_PATH=.github/workflows/other.yml:another workflow's run"; do
  eval "export ${c%%:*}"; lr169 in_progress; unset SR_HEAD SR_PRS SR_BASE SR_PATH
  SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
  ok "LR-169: ${c#*:} in progress does not count: refused (exit 1)" "$([ $r = 1 ] && echo 1)" "exit $r: $out"; done
# breaker of LR-169 (D): a run that never ended, started over 2 h ago, holds no label
lr169 in_progress; QG_NOW=1795853520 SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
ok "LR-169 (breaker D): a ready run still \"in progress\" 2 h after it started counts for nothing: refused, exit 1" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
# breaker of LR-169 (C): while the run is on its way the failed-batch rule is still asked before keeping the label
lr169 in_progress; held 7; rm -f "$T/fx/comments-extra-7.json"; nofull; full 50 7 $HEAD1 completed success; jobs 50 "fast:success"
SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
ok "LR-169 (breaker C): a failed batch held it and no line covers it: refused, exit 1, even with the ready run on its way" "$([ $r = 1 ] && grep -q 'Batch failures covered' <<< "$out" && echo 1)" "exit $r: $out"
unheld; nofull; rm -f "$T/fx/jobs-50.json"
# review r1 of LR-169: only the PR's own pull_request run on its way keeps the label; other pendings still refuse (exit 1)
lr169 completed skipped
jq -n --arg t "pr-suites PR #7 $HEAD1" '{workflow_runs: [{id: 61, display_title: $t, path: ".github/workflows/pr-suites.yml", event: "workflow_dispatch", head_branch: "main", status: "in_progress", conclusion: null, created_at: "2026-11-28T06:13:00Z"}]}' > "$T/fx/sdisp.json"
SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
ok "LR-169 r1 (a): the queue gate's own dispatched run in progress: pending but refused, exit 1 (its end is not judged by suitesend)" "$([ $r = 1 ] && grep -q 'started by the queue gate) has not ended' <<< "$out" && echo 1)" "exit $r: $out"
rm -f "$T/fx/sdisp.json"
suites $HEAD1 completed success; SR_STATUS=in_progress suites $HEAD1 completed success
jq '.status = "completed" | .conclusion = "failure"' "$T/fx/run-88.json" > "$T/fx/r.json" && mv "$T/fx/r.json" "$T/fx/run-88.json"
SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
ok "LR-169 r1 (b): job pr-suites green but its run not ended green: pending but refused, exit 1" "$([ $r = 1 ] && grep -q 'has not ended green' <<< "$out" && echo 1)" "exit $r: $out"
suites $HEAD1 completed success; SG=block HEADS=" $HEAD1" RELABEL=1 run proof 7
ok "LR-169: once the ready run's job pr-suites is green on the head: exit 0" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
# the run's end: a kept label comes off when pr-suites ended red on the PR's head; stays when green
prj 7 $HEAD1 false "review: approved"; files 7 "$S/src/a.ts"; suites $HEAD1 completed failure
printf '{"workflow_run": {"path": ".github/workflows/pr-suites.yml", "event": "pull_request", "head_sha": "%s", "conclusion": "failure", "pull_requests": [{"number": 7}]}}' $HEAD1 > "$T/fx/ev.json"; ev workflow_run
ok "LR-169: the PR's pr-suites run ends red on its head: the kept label comes off, with the P-822 comment" "$(grep -qx 'UNLABEL 7' <<< "$log" && grep -q '^COMMENT 7 \*\*Queue gate (P-822, LR-169):\*\* .review: approved. removed' <<< "$log" && echo 1)" "exit $r: $out / $log"
suites $HEAD1 completed success; ev workflow_run
ok "LR-169: ... ended green: the label stays" "$(! grep -q '^UNLABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
suites $HEAD1 completed failure; printf '{"workflow_run": {"path": ".github/workflows/pr-suites.yml", "event": "pull_request", "head_sha": "%s", "conclusion": "failure", "pull_requests": [{"number": 7}]}}' $OLD > "$T/fx/ev.json"; ev workflow_run
ok "LR-169: ... a run of an older head never takes the label off the new head" "$(! grep -q '^UNLABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
printf '{"workflow_run": {"path": ".github/workflows/ci.yml", "event": "pull_request", "head_sha": "%s", "conclusion": "failure", "pull_requests": [{"number": 7}]}}' $HEAD1 > "$T/fx/ev.json"; ev workflow_run
ok "LR-169: ... another workflow's end takes nothing off here" "$(! grep -q '^UNLABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
prj 7 $HEAD1; printf '{"workflow_run": {"path": ".github/workflows/pr-suites.yml", "event": "pull_request", "head_sha": "%s", "conclusion": "failure", "pull_requests": [{"number": 7}]}}' $HEAD1 > "$T/fx/ev.json"; ev workflow_run
ok "LR-169: ... an unlabelled PR: nothing to take off" "$(! grep -q '^UNLABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
# breaker r2 of LR-169: a run that ended red with its job pr-suites green; queue-fresh waits while the ready run is on its way
prj 7 $HEAD1 false "review: approved"; files 7 "$S/src/a.ts"; suites $HEAD1 completed success
jq '.status = "completed" | .conclusion = "failure"' "$T/fx/run-88.json" > "$T/fx/r.json" && mv "$T/fx/r.json" "$T/fx/run-88.json"
printf '{"workflow_run": {"path": ".github/workflows/pr-suites.yml", "event": "pull_request", "head_sha": "%s", "conclusion": "failure", "pull_requests": [{"number": 7}]}}' $HEAD1 > "$T/fx/ev.json"; ev workflow_run
ok "LR-169 (breaker r2): the run ends red while its job pr-suites is green: the kept label comes off" "$(grep -qx 'UNLABEL 7' <<< "$log" && echo 1)" "exit $r: $out / $log"
prj 7 $HEAD1 false "review: approved"; files 7 "$S/api/src/form.ts"; lr169 in_progress; run fresh 7
ok "LR-169 (breaker r2): app code with the label kept while its ready run is on its way: queue-fresh pending (the product queue waits)" "$(grep -q "^STATUS $HEAD1 queue-fresh pending" <<< "$log" && echo 1)" "exit $r: $out / $log"
suites $HEAD1 completed success; rm -f "$T/fx/suiteruns.json"; run fresh 7
ok "LR-169 (breaker r2): ... once pr-suites is green, queue-fresh is decided as before (not held)" "$(! grep -q 'has not ended (LR-169)' <<< "$out$log" && echo 1)" "exit $r: $out / $log"
rm -f "$T/fx/suiteruns.json"; unset QG_NOW
# --- A567 / A552 (Lead 19, 2 Dec): a draft with the Approve on its head is marked ready; an Approve committed on review/<PR> counts
unset QG_NOW; rm -f "$T/fx/suiteruns.json" "$T/fx/sdisp.json" "$T/fx/issues.json"; nofull; full 41 7 $HEAD1 completed success
rlist() { RL="$T/fx/ready"; : > "$RL"; }
rb() {  # rb <n> <tip> <pusher> <push time> <patch> → review/<n> at <tip>, its commit's patch, the push that put it there
  jq -n --arg t "$2" '{object: {type: "commit", sha: $t}}' > "$T/fx/rref-$1.json"
  jq -n --arg p "$5" --argjson np "${RB_PARENTS:-1}" '{parents: [range($np) | {sha: "4444444444444444444444444444444444444444"}], files: [{filename: "ai-workers/x/product/screens/X/review.md", patch: $p}]}' > "$T/fx/commit-$2.json"
  jq -n '{parents: [{sha: "5555555555555555555555555555555555555555"}, {sha: "6666666666666666666666666666666666666666"}], files: []}' > "$T/fx/commit-4444444444444444444444444444444444444444.json"   # main's merge commit: the walk stops
  echo '{"status": "ahead"}' > "$T/fx/compare-4444444444444444444444444444444444444444.json"
  jq -n --arg t "$2" --arg l "$3" --arg w "$4" '[{after: $t, actor: {login: $l}, timestamp: $w, activity_type: "push"}]' > "$T/fx/activity-$1.json"; }
rbon() {  # rbon <n> <new tip> <pusher> <push time> <patch> → one more commit on review/<n>, on top of its tip
  local old; old=$(jq -r .object.sha "$T/fx/rref-$1.json")
  jq -n --arg t "$2" '{object: {type: "commit", sha: $t}}' > "$T/fx/rref-$1.json"
  jq -n --arg p "$5" --arg o "$old" '{parents: [{sha: $o}], files: [{filename: "ai-workers/x/product/screens/X/break.md", patch: $p}]}' > "$T/fx/commit-$2.json"
  jq --arg t "$2" --arg l "$3" --arg w "$4" '[{after: $t, actor: {login: $l}, timestamp: $w, activity_type: "push"}] + .' "$T/fx/activity-$1.json" > "$T/fx/a.json" && mv "$T/fx/a.json" "$T/fx/activity-$1.json"; }
norb() { rm -f "$T/fx/rref-$1.json" "$T/fx/activity-$1.json"; }
TIP=3333333333333333333333333333333333333333
prj 7 $HEAD1 true; jq '.node_id = "PR_n7"' "$T/fx/pr-7.json" > "$T/fx/p.json" && mv "$T/fx/p.json" "$T/fx/pr-7.json"
files 7 "$S/api/src/form.ts"; cirun $HEAD1 completed skipped 2026-11-15T13:00:00Z; norb 7
cmt 7 o OWNER "Reviewer: Approve $HEAD1"; rlist; READY_LIST=$RL TRIG=approve run label 7
ok "A567: a draft whose head has the owner's \"Reviewer: Approve <head>\" is handed to the job ready (no label, no refusal comment)" "$([ $r = 0 ] && grep -qx 7 "$RL" && ! grep -q '^LABEL\|^COMMENT' <<< "$log" && echo 1)" "exit $r: $out / $log / $(cat "$RL")"
READY_TOKEN=app run ready 7
ok "A567: ready marks it ready through GraphQL (its node id) and says so on the PR (the head did not move: no warning)" "$(! grep -q 'head moved' <<< "$out" && echo 1)" "$out"
cp "$T/fx/pr-7.json" "$T/fx/pr7.keep"; jq --arg h $OLD '.head.sha = $h' "$T/fx/pr-7.json" > "$T/fx/pr-7.after.json"; READY_TOKEN=app run ready 7; mv "$T/fx/pr7.keep" "$T/fx/pr-7.json"; rm -f "$T/fx/pr-7.after.json"
ok "A567: a push between the check and the mark is said in the log and the comment (the new head has no Approve)" "$([ $r = 0 ] && grep -q 'head moved' <<< "$out" && grep -q '^COMMENT 7 .*marked ready' <<< "$log" && echo 1)" "exit $r: $out / $log"
READY_TOKEN=app run ready 7
ok "A567: ready marks it ready through GraphQL (its node id) and says so on the PR" "$([ $r = 0 ] && grep -qx 'READY PR_n7' <<< "$log" && grep -q '^COMMENT 7 \*\*Queue gate (A567):\*\* marked ready' <<< "$log" && echo 1)" "exit $r: $out / $log"
cmt 7 o OWNER "Reviewer: Approve $OLD"; rlist; READY_LIST=$RL TRIG=approve run label 7
ok "A567 refused: an Approve on an older head leaves the draft a draft (the old draft refusal, nothing handed over)" "$([ ! -s "$RL" ] && ! grep -q '^READY\|^LABEL' <<< "$log" && grep -q 'the PR is a draft' <<< "$out" && echo 1)" "exit $r: $out / $log"
READY_TOKEN=app run ready 7
ok "A567 refused: ready itself reads the head again and refuses an Approve on an older head (exit 1, no GraphQL)" "$([ $r = 1 ] && ! grep -q '^READY' <<< "$log" && echo 1)" "exit $r: $out / $log"
cmt 7 someone NONE "Reviewer: Approve $HEAD1"; READY_TOKEN=app run ready 7
ok "A567 refused: an Approve from an account that is not the owner's nor a known reviewer marks nothing ready" "$([ $r = 1 ] && ! grep -q '^READY' <<< "$log" && echo 1)" "exit $r: $out / $log"
cmt 7 o OWNER "Reviewer: Approve $HEAD1"; run ready 7
ok "A567: ready without the App token (READY_TOKEN) is an error, never a GITHUB_TOKEN ready (it would start no ci)" "$([ $r = 2 ] && ! grep -q '^READY' <<< "$log" && echo 1)" "exit $r: $out / $log"
FAIL_READY=1 READY_TOKEN=app run ready 7
ok "A567: GitHub answering the GraphQL call with errors is an error (exit 2), not a silent pass" "$([ $r = 2 ] && ! grep -q '^COMMENT' <<< "$log" && echo 1)" "exit $r: $out / $log"
prj 7 $HEAD1; READY_TOKEN=app run ready 7
ok "A567: a PR that is not a draft is not marked again" "$([ $r = 1 ] && ! grep -q '^READY' <<< "$log" && echo 1)" "exit $r: $out / $log"
# A552: review/<PR>
prj 7 $HEAD1; files 7 "$S/api/src/form.ts"; cirun $HEAD1 completed success 2026-11-15T13:00:00Z; echo '[]' > "$T/fx/comments-7.json"
rb 7 $TIP helper 2026-11-15T14:00:00Z "@@ -0,0 +2 @@
+# PR 7 verdict
+**Reviewer: Approve** $HEAD1"
REV=helper run label 7
ok "A552: an Approve on the head committed on review/<PR> by a known reviewer counts as a comment: labelled" "$([ $r = 0 ] && grep -qx 'LABEL 7' <<< "$log" && echo 1)" "exit $r: $out / $log"
rb 7 $TIP helper 2026-11-15T14:00:00Z "@@ -0,0 +1 @@
+Reviewer: Approve $OLD"; REV=helper run label 7
ok "A552 refused: review/<PR>'s Approve names an older head" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
rb 7 $TIP stranger 2026-11-15T14:00:00Z "@@ -0,0 +1 @@
+Reviewer: Approve $HEAD1"; REV=helper run label 7
ok "A552 refused: review/<PR> pushed by an account that is not the owner's nor a known reviewer" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
rb 7 $TIP helper 2026-11-15T14:00:00Z "@@ -1,2 +1,2 @@
 Reviewer: Approve $HEAD1
-old
+new"; REV=helper run label 7
ok "A552 refused: the Approve line is only context in the tip commit, not a line it adds" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
rb 7 $TIP helper 2026-11-15T14:00:00Z "@@ -0,0 +1 @@
+Reviewer: Approve $HEAD1"; rm -f "$T/fx/activity-7.json"; REV=helper run label 7
ok "A552 refused: who pushed the tip cannot be read (fails closed)" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
rb 7 $TIP helper 2026-11-15T14:00:00Z "@@ -0,0 +1 @@
+Reviewer: Approve $HEAD1"
jq -n --arg h $HEAD1 '[{user: {login: "o"}, author_association: "OWNER", created_at: "2026-11-15T15:00:00Z", body: ("Reviewer: Changes requested " + $h)}]' > "$T/fx/comments-7.json"; REV=helper run label 7
ok "A552 refused: a later comment \"Changes requested\" on the head wins over the branch's earlier Approve (time order)" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
rb 7 $TIP helper 2026-11-15T16:00:00Z "@@ -0,0 +1 @@
+Reviewer: Approve $HEAD1"; REV=helper run label 7
ok "A552: ... and the branch's Approve pushed after that comment wins" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "exit $r: $out / $log"
RB_PARENTS=2 rb 7 $TIP helper 2026-11-15T16:00:00Z "@@ -0,0 +1 @@
+Reviewer: Approve $HEAD1"; echo '[]' > "$T/fx/comments-7.json"; REV=helper run label 7
ok "A552 refused: a merge commit at review/<PR>'s tip (main's records quoting an Approve) does not count" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
rb 7 $TIP helper 2026-11-15T16:00:00Z "@@ -0,0 +1 @@
+Reviewer: Approve $HEAD1"
echo '[]' > "$T/fx/comments-7.json"; files 7 "$S/api/src/form.ts" "$S/prisma/schema/cases.prisma"; REV=helper run label 7
ok "A552: a review/<PR> Approve keeps every other rule: a schema change still waits for the Lead's read" "$(! grep -q '^LABEL' <<< "$log" && grep -q "Lead's read" <<< "$out" && echo 1)" "exit $r: $out / $log"
files 7 "$S/api/src/form.ts"; cirun $HEAD1 completed failure 2026-11-15T13:00:00Z; REV=helper run label 7
ok "A552: ... and a red ci on the head" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
cirun $HEAD1 completed success 2026-11-15T13:00:00Z; REV=helper REVIEW_BRANCH=/nonexistent run label 7
ok "A552: review-branch.sh failing counts no branch Approve (and refuses: fresh review I1)" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
# breaker of A567: I1 (a later commit on review/<PR> must not hide an earlier verdict on it), M1 (one stream disagreeing
# with itself, or a patch GitHub does not give, fails closed), M2 (the tip's oldest push is its time)
TIP2=7777777777777777777777777777777777777777
jq -n --arg h $HEAD1 '[{user: {login: "o"}, author_association: "OWNER", created_at: "2026-11-15T12:00:00Z", body: ("Reviewer: Approve " + $h)}]' > "$T/fx/comments-7.json"
rb 7 $TIP helper 2026-11-15T14:00:00Z "@@ -0,0 +1 @@
+Reviewer: Changes requested $HEAD1"; REV=helper run label 7
ok "breaker I1: review/<PR>'s \"Changes requested\" on the head after the comment's Approve refuses the label" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
rbon 7 $TIP2 helper 2026-11-15T15:00:00Z "@@ -0,0 +1 @@
+Breaker: Approve $HEAD1"; REV=helper run label 7
ok "breaker I1: ... and a later breaker record on top of it does not hide it (the branch's own commits are read)" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
rbon 7 3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a3a helper 2026-11-15T16:00:00Z "@@ -0,0 +1 @@
+Reviewer: Approve $HEAD1"; REV=helper run label 7
ok "breaker I1: ... and an Approve of the same head committed after it on the branch still counts no Approve (the branch refused that head: fails closed; a new push and review clear it)" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
echo '[]' > "$T/fx/comments-7.json"
rb 7 $TIP helper 2026-11-15T14:00:00Z "@@ -0,0 +1 @@
+Reviewer: Changes requested $OLD"; rbon 7 $TIP2 helper 2026-11-15T15:00:00Z "@@ -0,0 +1 @@
+Reviewer: Approve $HEAD1"; REV=helper run label 7
ok "breaker I1: round 1 Changes requested on an older head, round 2 Approve on the head, two commits: labelled" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "exit $r: $out / $log"
rb 7 $TIP helper 2026-11-15T14:00:00Z "@@ -0,0 +2 @@
+Reviewer: Changes requested $HEAD1
+Reviewer: Approve $HEAD1 (round 1, quoted)"; REV=helper run label 7
ok "breaker M1: the branch both refuses and approves the head: no Approve counted" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
rb 7 $TIP helper 2026-11-15T14:00:00Z "@@ -0,0 +1 @@
+Reviewer: Approve $HEAD1"; jq '.files += [{filename: "big.md"}]' "$T/fx/commit-$TIP.json" > "$T/fx/c.json" && mv "$T/fx/c.json" "$T/fx/commit-$TIP.json"; REV=helper run label 7
ok "breaker M1: a file on the branch whose patch GitHub does not give: no Approve counted" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
jq -n --arg h $HEAD1 '[{user: {login: "o"}, author_association: "OWNER", created_at: "2026-11-15T15:00:00Z", body: ("Reviewer: Changes requested " + $h)}]' > "$T/fx/comments-7.json"
rb 7 $TIP helper 2026-11-15T14:00:00Z "@@ -0,0 +1 @@
+Reviewer: Approve $HEAD1"
jq --arg t $TIP '[{after: $t, actor: {login: "helper"}, timestamp: "2026-11-15T16:00:00Z", activity_type: "branch_creation"}] + .' "$T/fx/activity-7.json" > "$T/fx/a.json" && mv "$T/fx/a.json" "$T/fx/activity-7.json"; REV=helper run label 7
ok "breaker M2: review/<PR> deleted and pushed again on its old Approve after a Changes requested comment: the oldest push counts, no label" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
# breaker R1 (round 2): an Approve committed at 12:00, a Changes requested comment at 14:00, a record pushed on top at 15:00
rb 7 $TIP helper 2026-11-15T12:00:00Z "@@ -0,0 +1 @@
+Reviewer: Approve $HEAD1"
jq -n --arg h $HEAD1 '[{user: {login: "o"}, author_association: "OWNER", created_at: "2026-11-15T14:00:00Z", body: ("Reviewer: Changes requested " + $h)}]' > "$T/fx/comments-7.json"
rbon 7 $TIP2 helper 2026-11-15T15:00:00Z "@@ -0,0 +1 @@
+Breaker: notes"; REV=helper run label 7
ok "breaker R1: a record pushed on top later never makes the branch's older Approve newer than a later Changes requested comment" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
jq -n --arg h $HEAD1 '[{user: {login: "o"}, author_association: "OWNER", created_at: "2026-11-15T11:00:00Z", body: ("Reviewer: Changes requested " + $h)}]' > "$T/fx/comments-7.json"; REV=helper run label 7
ok "breaker R1: ... while an Approve committed after the comment still counts with the record on top: labelled" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "exit $r: $out / $log"
echo '[]' > "$T/fx/comments-7.json"; RB_MAX_COMMITS=1 REV=helper run label 7
ok "breaker R2: a walk stopped by the commit cap (not by a merge commit or the head) blocks" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
jq --arg t $TIP '[.[] | select(.after != $t)]' "$T/fx/activity-7.json" > "$T/fx/a.json" && mv "$T/fx/a.json" "$T/fx/activity-7.json"
jq --arg t $TIP2 '[.[] | select(.after != $t)]' "$T/fx/activity-7.json" > "$T/fx/a.json" && cp "$T/fx/activity-7.json" "$T/fx/a.keep"; REV=helper run label 7
ok "breaker R1: ... dated by the push that brought it in (pushed together with the record on top): labelled" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "exit $r: $out / $log"
# A568 fix round (breaker R4/R5, R7, 300 files; reviewer r3 nits 1-2)
MRG=9999999999999999999999999999999999999999
jq -n --arg h $HEAD1 '[{user: {login: "o"}, author_association: "OWNER", created_at: "2026-11-15T12:00:00Z", body: ("Reviewer: Approve " + $h)}]' > "$T/fx/comments-7.json"
rb 7 $TIP helper 2026-11-15T14:00:00Z "@@ -0,0 +1 @@
+Reviewer: Changes requested $HEAD1"
jq -n --arg t $TIP '{parents: [{sha: $t}, {sha: "6666666666666666666666666666666666666666"}], files: []}' > "$T/fx/commit-$MRG.json"; echo '{"status": "diverged"}' > "$T/fx/compare-$MRG.json"
jq -n --arg m $MRG '{object: {type: "commit", sha: $m}}' > "$T/fx/rref-7.json"
jq --arg m $MRG '[{after: $m, actor: {login: "helper"}, timestamp: "2026-11-15T15:00:00Z", activity_type: "push"}] + .' "$T/fx/activity-7.json" > "$T/fx/a.json" && mv "$T/fx/a.json" "$T/fx/activity-7.json"; REV=helper run label 7
ok "breaker R4: main merged into review/<PR> (its tip a merge that is not main's) blocks; the earlier Approve comment does not label" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
rbon 7 $TIP2 helper 2026-11-15T16:00:00Z "@@ -0,0 +1 @@
+Breaker: notes"; REV=helper run label 7
ok "breaker R5: ... and a record pushed on top of that merge does not hide the Changes requested behind it" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
echo '{"status": "ahead"}' > "$T/fx/compare-$MRG.json"; echo '[]' > "$T/fx/comments-7.json"
rb 7 $TIP helper 2026-11-15T14:00:00Z "@@ -0,0 +1 @@
+Reviewer: Approve $HEAD1"; jq --arg m $MRG '.parents = [{sha: $m}]' "$T/fx/commit-$TIP.json" > "$T/fx/c.json" && mv "$T/fx/c.json" "$T/fx/commit-$TIP.json"
jq -n '{parents: [{sha: "5555555555555555555555555555555555555555"}, {sha: "6666666666666666666666666666666666666666"}], files: []}' > "$T/fx/commit-$MRG.json"; REV=helper run label 7
ok "A568: a branch cut from main (its base a merge that is main's own) still counts its Approve: labelled" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "exit $r: $out / $log"
rb 7 $TIP stranger 2026-11-15T14:00:00Z "@@ -0,0 +1 @@
+Reviewer: Changes requested $HEAD1"; jq -n --arg h $HEAD1 '[{user: {login: "o"}, author_association: "OWNER", created_at: "2026-11-15T12:00:00Z", body: ("Reviewer: Approve " + $h)}]' > "$T/fx/comments-7.json"
jq -n --arg t $TIP '{parents: [{sha: $t}, {sha: "6666666666666666666666666666666666666666"}], files: []}' > "$T/fx/commit-$MRG.json"; echo '{"status": "diverged"}' > "$T/fx/compare-$MRG.json"
jq -n --arg m $MRG '{object: {type: "commit", sha: $m}}' > "$T/fx/rref-7.json"
jq --arg m $MRG '[{after: $m, actor: {login: "stranger"}, timestamp: "2026-11-15T15:00:00Z", activity_type: "push"}] + .' "$T/fx/activity-7.json" > "$T/fx/a.json" && mv "$T/fx/a.json" "$T/fx/activity-7.json"; REV=helper run label 7
ok "review r3 nit 1: a blocking line counts whoever pushed the tip (credited to the owner's account)" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
echo '[]' > "$T/fx/comments-7.json"
rb 7 $TIP helper 2026-11-15T14:00:00Z "@@ -0,0 +1 @@
+Reviewer: Approve $HEAD1"; jq '.files += [{filename: "x/verdict.pdf", changes: 40}]' "$T/fx/commit-$TIP.json" > "$T/fx/c.json" && mv "$T/fx/c.json" "$T/fx/commit-$TIP.json"; REV=helper run label 7
ok "breaker R7: a file with changes and no patch blocks whatever its name (.pdf)" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
rb 7 $TIP helper 2026-11-15T14:00:00Z "@@ -0,0 +1 @@
+Reviewer: Approve $HEAD1"; jq '.files += [range(299) | {filename: ("x/f" + tostring + ".txt"), changes: 0}]' "$T/fx/commit-$TIP.json" > "$T/fx/c.json" && mv "$T/fx/c.json" "$T/fx/commit-$TIP.json"; REV=helper run label 7
ok "breaker r3: a commit listing 300 files (GitHub's most) blocks" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
rb 7 $TIP helper 2026-11-15T14:00:00Z "@@ -0,0 +1 @@
+Reviewer: Approve $HEAD1"; jq '. + [range(99) | {after: "0000000000000000000000000000000000000000", actor: {login: "helper"}, timestamp: "2026-11-15T13:00:00Z"}]' "$T/fx/activity-7.json" > "$T/fx/a.json" && mv "$T/fx/a.json" "$T/fx/activity-7.json"; REV=helper run label 7
ok "review r3 nit 2: a full page of 100 pushes blocks (a commit's first push may be off it)" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
rb 7 $TIP helper 2026-11-15T14:00:00Z "@@ -0,0 +1 @@
+Reviewer: Approve $HEAD1"; REV=helper run label 7
ok "A568: ... and the same branch with a short push list labels (the cases above are refused for their reason)" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "exit $r: $out / $log"
# fresh review of A568: I1 (an error reading review/<PR> never hides its verdict) and I2 (bash 3.2's empty array)
norb 7; jq -n --arg h $HEAD1 '[{user: {login: "o"}, author_association: "OWNER", created_at: "2026-11-15T12:00:00Z", body: ("Reviewer: Approve " + $h)}]' > "$T/fx/comments-7.json"; prj 7 $HEAD1; files 7 "$S/api/src/form.ts"; cirun $HEAD1 completed success 2026-11-15T13:00:00Z
run label 7
ok "fresh I1: no review/<PR> branch (GitHub's 404): the comment's Approve labels as before" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "exit $r: $out / $log"
FAIL_RREF=1 run label 7
ok "fresh I1: review/<PR> unreadable (a 5xx, the rate limit): refused, \"cannot be read\", even with the comment's Approve" "$(! grep -q '^LABEL' <<< "$log" && grep -q 'review/7 cannot be read' <<< "$out" && echo 1)" "exit $r: $out / $log"
FAIL_RREF=1 run eligible 7
ok "fresh I1: ... and eligible exits 3, so label-sweep keeps a label and tries again (an error never empties the queue)" "$([ $r = 3 ] && echo 1)" "exit $r: $out"
ok "fresh I2: review-branch.sh never expands a possibly empty array bare under set -u (bash 3.2 on the Mac runner)" "$(! grep -nE '"\$\{[a-z_]+\[@\]\}"' "$TOOLS/review-branch.sh" | grep -v '\[@\]+' | grep -q . && echo 1)" "$(grep -nE '\[@\]' "$TOOLS/review-branch.sh")"
# fresh review 2 of A568, I1: start/suitesstart dispatch only on a comment Approve (the dispatched workflows read comments only)
rm -f "$T/fx/sdisp.json" "$T/fx/suiteruns.json"; prj 7 $HEAD1; files 7 "$S/api/src/form.ts"; NOSUITES=1 cirun $HEAD1 completed success 2026-11-15T13:00:00Z
echo '{"check_runs": []}' > "$T/fx/suites-$HEAD1.json"; echo '[]' > "$T/fx/comments-7.json"
rb 7 $TIP helper 2026-11-15T14:00:00Z "@@ -0,0 +1 @@
+Reviewer: Approve $HEAD1"; TRIG=approve REV=helper run label 7
ok "fresh 2 I1: a head approved only on review/<PR> starts no pr-suites run (pr-suites.yml would refuse it at once), and says why" "$(! grep -q '^SDISPATCH' <<< "$log" && grep -q 'reads PR comments only' <<< "$out" && echo 1)" "exit $r: $out / $log"
cmt 7 o OWNER "Reviewer: Approve $HEAD1"; TRIG=approve REV=helper run label 7
ok "fresh 2 I1: ... with the Approve as a comment, the pr-suites run starts as before (OS-87)" "$(grep -q "^SDISPATCH main 7 $HEAD1" <<< "$log" && echo 1)" "exit $r: $out / $log"
norb 7; cirun $HEAD1 completed success 2026-11-15T13:00:00Z
# review r2 (Important): a branch cut from an older PR head stops at the PR's commits: their binary files and lines never count
OLDH=8888888888888888888888888888888888888888; echo '[]' > "$T/fx/comments-7.json"
rb 7 $TIP helper 2026-11-15T14:00:00Z "@@ -0,0 +1 @@
+Reviewer: Approve $HEAD1"
jq --arg o $OLDH '.parents = [{sha: $o}]' "$T/fx/commit-$TIP.json" > "$T/fx/c.json" && mv "$T/fx/c.json" "$T/fx/commit-$TIP.json"
jq -n --arg h $HEAD1 '{parents: [{sha: "4444444444444444444444444444444444444444"}], files: [{filename: "x/screens/shot.png", changes: 0}, {filename: "x/big.sql", changes: 900}, {filename: "x/r.md", patch: ("@@ -0,0 +1 @@\n+Reviewer: Changes requested " + $h)}]}' > "$T/fx/commit-$OLDH.json"
jq -n --arg o $OLDH --arg h $HEAD1 '[{sha: $o}, {sha: $h}]' > "$T/fx/prcommits-7.json"; REV=helper run label 7
ok "review r2: review/<PR> cut from an older PR head: the walk stops at the PR's commits (their files and lines never count): labelled" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "exit $r: $out / $log"
rm -f "$T/fx/prcommits-7.json"; REV=helper run label 7
ok "review r2: ... (the same branch without the PR's commit list would walk into them and block)" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
rb 7 $TIP helper 2026-11-15T14:00:00Z "@@ -0,0 +1 @@
+Reviewer: Approve $HEAD1"; jq '.files += [{filename: "x/screens/shot.png", changes: 0}, {filename: "x/empty.txt", changes: 0}]' "$T/fx/commit-$TIP.json" > "$T/fx/c.json" && mv "$T/fx/c.json" "$T/fx/commit-$TIP.json"; REV=helper run label 7
ok "review r2: a screenshot or an empty file on the branch does not block its Approve" "$(grep -qx 'LABEL 7' <<< "$log" && echo 1)" "exit $r: $out / $log"
rb 7 $HEAD1 helper 2026-11-15T14:00:00Z "@@ -0,0 +1 @@
+Reviewer: Approve $HEAD1"; echo '[]' > "$T/fx/comments-7.json"; REV=helper run label 7
ok "A552 refused: review/<PR> cut from the head with no commit of its own (its tip is the head) counts nothing" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
norb 7
# the sweep (schedule): open unlabelled drafts and PRs with a review/<PR> branch
rb 7 $TIP helper 2026-11-15T14:00:00Z "@@ -0,0 +1 @@
+Reviewer: Approve $HEAD1"
prj 9 $HEAD1 true; jq '.node_id = "PR_n9"' "$T/fx/pr-9.json" > "$T/fx/p.json" && mv "$T/fx/p.json" "$T/fx/pr-9.json"; files 9 "$S/api/src/form.ts"; cmt 9 o OWNER "Reviewer: Approve $HEAD1"
jq -n '[{number: 7, draft: false, head: {ref: "claude/x"}, labels: []}, {number: 9, draft: true, head: {ref: "claude/y"}, labels: []},
  {number: 11, draft: false, head: {ref: "claude/z"}, labels: [{name: "review: approved"}]}, {number: 12, draft: false, head: {ref: "claude/q"}, labels: []}]' > "$T/fx/pulls.json"
jq -n '[{ref: "refs/heads/review/7"}, {ref: "refs/heads/review/11"}, {ref: "refs/heads/reviewers"}]' > "$T/fx/reviewrefs.json"
echo "[]" > "$T/fx/issues.json"; rlist; : > "$T/fx/log"; out=$(cd "$T/git" && PATH="$T/bin:$PATH" FX="$T/fx" QG_POLL=0 GH_TOKEN=x REPO=o/r API=https://api.test MAIN_REF=main REVIEWERS=helper READY_LIST=$RL GITHUB_EVENT_NAME=schedule GITHUB_EVENT_PATH=/dev/null bash "$G" event 2>&1); r=$?; log=$(cat "$T/fx/log")
ok "A567/A552 sweep: the draft with the Approve on its head is handed to ready, and the PR whose review/<PR> Approves its head is labelled" "$(grep -qx 9 "$RL" && grep -qx 'LABEL 7' <<< "$log" && echo 1)" "exit $r: $out / $log"
ok "A567/A552 sweep: a labelled PR, and an unlabelled ready PR with no review/<PR> branch, are not judged by it" "$(! grep -q '#11: \|#12: ' <<< "$out" && echo 1)" "exit $r: $out / $log"
cmt 9 o OWNER "Reviewer: Approve $OLD"; rlist; : > "$T/fx/log"; out=$(cd "$T/git" && PATH="$T/bin:$PATH" FX="$T/fx" QG_POLL=0 GH_TOKEN=x REPO=o/r API=https://api.test MAIN_REF=main REVIEWERS=helper READY_LIST=$RL GITHUB_EVENT_NAME=schedule GITHUB_EVENT_PATH=/dev/null bash "$G" event 2>&1); r=$?; log=$(cat "$T/fx/log")
ok "A567 sweep refused: a draft whose Approve names an older head is not handed over, and the sweep comments nothing on it" "$(! grep -qx 9 "$RL" && ! grep -q '^COMMENT 9' <<< "$log" && grep -q '#9: draft, not marked ready' <<< "$out" && echo 1)" "exit $r: $out / $log"
out=$(cd "$T/git" && PATH="$T/bin:$PATH" FX="$T/fx" QG_SWEEP_MAX=1 QG_POLL=0 GH_TOKEN=x REPO=o/r API=https://api.test MAIN_REF=main REVIEWERS=helper GITHUB_EVENT_NAME=schedule GITHUB_EVENT_PATH=/dev/null bash "$G" event 2>&1)
ok "A567 sweep: QG_SWEEP_MAX caps the PRs one sweep judges" "$(! grep -q '#9: ' <<< "$out" && echo 1)" "$out"
ok "A567 sweep (review, Important 1): each PR is judged in a subshell, so no state (auto_line, full_rid, held_*) carries to the next" "$(grep -q '( PR=$n; TRIGGER=sweep label ) || rc=$?' "$G" && echo 1)" "no subshell in sweep()"
W="$TOOLS/../../../../.github/workflows/queue-gate.yml"
ok "A567 wiring: the job ready needs gate, runs only on its list, in environment qa-pr-opener, on main's tools, with the App token" "$(python3 - "$W" <<'PY' && echo 1
import sys, yaml
w = yaml.safe_load(open(sys.argv[1])); g = w["jobs"]["gate"]; j = w["jobs"]["ready"]
steps = j["steps"]; co = steps[0]["with"]; app = steps[1]
assert g["outputs"]["ready"] == "${{ steps.list.outputs.prs }}" and any(s.get("id") == "list" for s in g["steps"])
assert j["needs"] == "gate" and "needs.gate.outputs.ready != ''" in j["if"] and j["environment"] == "qa-pr-opener"
assert co["ref"] == "main" and co["persist-credentials"] is False and steps[0]["uses"].startswith("actions/checkout@")
assert app["uses"].startswith("actions/create-github-app-token@") and app["with"]["permission-pull-requests"] == "write" and len([k for k in app["with"] if k.startswith("permission-")]) == 1
assert "queue-gate.sh ready" in steps[2]["run"] and steps[2]["env"]["READY_TOKEN"] == "${{ steps.app.outputs.token }}"
assert j["permissions"] == {"contents": "read", "issues": "write", "pull-requests": "read"}
PY
)" "queue-gate.yml's ready job is not wired as A567 says"
rm -f "$T/fx/pulls.json" "$T/fx/reviewrefs.json" "$T/fx/issues.json"; norb 7
# review-branch.sh on its own (label-guard.sh trusts its author_association, so it is proved here directly)
rbs() { (cd "$T/git" && PATH="$T/bin:$PATH" FX="$T/fx" GH_TOKEN=x REPO=o/r API=https://api.test PR=7 REVIEWERS="${REV:-}" bash "$TOOLS/review-branch.sh" 2>&1); }
rb 7 $TIP helper 2026-11-15T14:00:00Z "@@ -0,0 +1 @@
+Reviewer: Approve $HEAD1"
ok "review-branch.sh: a known reviewer's push is COLLABORATOR, at the push's time" "$(REV=helper rbs | jq -e --arg h $HEAD1 '.[0].author_association == "COLLABORATOR" and .[0].created_at == "2026-11-15T14:00:00Z" and .[0].body == ("Reviewer: Approve " + $h)' >/dev/null && echo 1)" "$(REV=helper rbs)"
ok "review-branch.sh: a push by any other account is NONE (neither script counts it)" "$(REV=other rbs | jq -e '.[0].author_association == "NONE"' >/dev/null && echo 1)" "$(REV=other rbs)"
rb 7 $TIP o 2026-11-15T14:00:00Z "@@ -0,0 +1 @@
+Reviewer: Approve $HEAD1"
ok "review-branch.sh: the owner's account counts without REVIEWERS" "$(rbs | jq -e '.[0].author_association == "COLLABORATOR"' >/dev/null && echo 1)" "$(rbs)"
norb 7; ok "review-branch.sh: no review/<PR> branch → []" "$([ "$(rbs)" = '[]' ] && echo 1)" "$(rbs)"
# --- P-893 (founder A578, 2 Dec): claude[bot]'s GitHub review APPROVED on the exact head counts as the Approve line on a
# records-only or tooling PR (claude-approve.sh), and gives the status claude-approve that .mergify.yml's records and pipeline
# queues read in place of the label; never for app code, never for an older head.
H5=5555555555555555555555555555555555555555
cla() { jq -n --arg h "$2" --arg s "${3:-APPROVED}" '[{user: {login: "claude[bot]"}, state: $s, commit_id: $h, author_association: "NONE"}]' > "$T/fx/reviews-$1.json"; }
nofull; norb 20; norb 21; echo '[]' > "$T/fx/comments-20.json"; SR_PRS="[20,21]" cirun $H5 completed success 2026-11-15T13:00:00Z
prj 20 $H5 false records; files 20 "$PR3/STATE.md" "$PR3/qa/BUGS.md"; cla 20 $H5; run label 20
ok "P-893 label: a records-only PR with claude[bot]'s APPROVED review of the head and no Approve line is labelled, the comment says why" "$([ $r = 0 ] && grep -qx 'LABEL 20' <<< "$log" && grep -q "^COMMENT 20 .*claude\[bot\]'s GitHub review APPROVED the head" <<< "$log" && echo 1)" "exit $r: $out / $log"
ok "P-893 status: ... and the status claude-approve success on that head" "$(grep -qx "STATUS $H5 claude-approve success" <<< "$log" && echo 1)" "$log"
echo '{"statuses":[{"context":"claude-approve","state":"success"}]}' > "$T/fx/cstatus-$H5.json"; run label 20
ok "P-893 status: posted once (already success on the head: no second POST)" "$(! grep -q "STATUS $H5 claude-approve" <<< "$log" && echo 1)" "$log"; rm -f "$T/fx/cstatus-$H5.json"
cla 20 $OLD; run label 20
ok "P-893 label refused: claude[bot] approved an older commit only (a new push voids it): no label, no status" "$(! grep -q '^LABEL' <<< "$log" && ! grep -q 'claude-approve' <<< "$log" && echo 1)" "exit $r: $out / $log"
cla 20 $H5 CHANGES_REQUESTED; run label 20
ok "P-893 label refused: claude[bot]'s last verdict on the head is CHANGES_REQUESTED" "$(! grep -q '^LABEL' <<< "$log" && ! grep -q 'claude-approve' <<< "$log" && echo 1)" "$out / $log"
cla 20 $H5; cmt 20 o OWNER "Reviewer: Changes requested on $H5: fix the table"; run label 20
ok "P-893 label refused: the owner's \"Changes requested\" about the head wins over claude[bot]'s approval" "$(! grep -q '^LABEL' <<< "$log" && echo 1)" "$out / $log"
echo '[]' > "$T/fx/comments-20.json"
prj 20 $H5; files 20 "$S/api/src/other.ts"; cla 20 $H5; run label 20
ok "P-893 label refused: an app-code PR with only claude[bot]'s approval of the head: no label, no status (P-893 (2))" "$(! grep -q '^LABEL' <<< "$log" && ! grep -q 'claude-approve' <<< "$log" && grep -q 'app code' <<< "$out" && echo 1)" "$out / $log"
files 20 "$PR3/tools/x.sh" "$S/api/src/other.ts"; run label 20
ok "P-893 label refused: a tool plus one app file is app code" "$(! grep -q '^LABEL' <<< "$log" && ! grep -q 'claude-approve' <<< "$log" && echo 1)" "$out / $log"
files 20 ".github/workflows/x.yml" "$PR3/tools/x.sh"; run label 20
ok "P-893 tooling: claude[bot]'s approval of the head gives claude-approve (the pipeline queue's route); the Lead-read paths still keep the label off" "$(grep -qx "STATUS $H5 claude-approve success" <<< "$log" && ! grep -q '^LABEL' <<< "$log" && echo 1)" "$out / $log"
prj 21 $H5 true; jq '.node_id = "PR_n21"' "$T/fx/pr-21.json" > "$T/fx/p.json" && mv "$T/fx/p.json" "$T/fx/pr-21.json"
files 21 "$PR3/tools/x.sh"; echo '[]' > "$T/fx/comments-21.json"; cla 21 $H5; rlist; READY_LIST=$RL run label 21
ok "P-893 ready: a tooling draft with claude[bot]'s approval of the head is handed to the job ready" "$([ $r = 0 ] && grep -qx 21 "$RL" && echo 1)" "exit $r: $out / $log"
READY_TOKEN=app run ready 21
ok "P-893 ready: ready marks it, saying claude[bot]'s review approved the head" "$([ $r = 0 ] && grep -qx 'READY PR_n21' <<< "$log" && grep -q "^COMMENT 21 .*claude\[bot\]'s GitHub review APPROVED the head" <<< "$log" && echo 1)" "exit $r: $out / $log"
cla 21 $OLD; READY_TOKEN=app run ready 21
ok "P-893 ready refused: claude[bot]'s approval of an older commit" "$([ $r = 1 ] && ! grep -q '^READY' <<< "$log" && echo 1)" "exit $r: $out / $log"
files 21 "$S/api/src/other.ts"; cla 21 $H5; READY_TOKEN=app run ready 21
ok "P-893 ready refused: an app-code draft with only claude[bot]'s approval" "$([ $r = 1 ] && ! grep -q '^READY' <<< "$log" && echo 1)" "exit $r: $out / $log"
# The sweep gives claude-approve to an open unlabelled PR that is not a draft (an approval starts no run of the gate).
prj 20 $H5; files 20 "$PR3/tools/x.sh"; cla 20 $H5
jq -n --arg h $H5 '[{number: 20, draft: false, labels: [], head: {sha: $h, ref: "claude/x"}}]' > "$T/fx/pulls.json"; echo '[]' > "$T/fx/issues.json"
: > "$T/fx/log"; out=$(cd "$T/git" && PATH="$T/bin:$PATH" FX="$T/fx" QG_POLL=0 GH_TOKEN=x REPO=o/r API=https://api.test MAIN_REF=main GITHUB_EVENT_NAME=schedule GITHUB_EVENT_PATH=/dev/null bash "$G" event 2>&1); r=$?; log=$(cat "$T/fx/log")
ok "P-893 sweep: an open unlabelled tooling PR claude[bot] approved on the head gets claude-approve" "$(grep -qx "STATUS $H5 claude-approve success" <<< "$log" && ! grep -q '^LABEL' <<< "$log" && echo 1)" "exit $r: $out / $log"
files 20 "$S/api/src/other.ts"; : > "$T/fx/log"; out=$(cd "$T/git" && PATH="$T/bin:$PATH" FX="$T/fx" QG_POLL=0 GH_TOKEN=x REPO=o/r API=https://api.test MAIN_REF=main GITHUB_EVENT_NAME=schedule GITHUB_EVENT_PATH=/dev/null bash "$G" event 2>&1); r=$?; log=$(cat "$T/fx/log")
ok "P-893 sweep: ... never for an app-code PR" "$(! grep -q 'claude-approve' <<< "$log" && echo 1)" "exit $r: $out / $log"
rm -f "$T/fx/pulls.json" "$T/fx/issues.json" "$T/fx/reviews-20.json" "$T/fx/reviews-21.json"
finish
