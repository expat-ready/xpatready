#!/usr/bin/env bash
# enforcer.sh — founder A529 / P-881 (1 Dec 2026): at most 15 read-only checks taken from STATE "Start here" (the A520
# manual sweep) and plan-24h-2026-12-01-lead9.md §8. Each check prints exactly one line:
#   PASS Enn name: what was seen
#   FAIL Enn name: what is wrong                (the Lead acts)
#   FAIL Enn red name: what is wrong            (also one push notification to the founder)
# A check that cannot read its facts FAILs ("unreadable"), never a silent PASS. Exit = number of FAIL lines.
# It changes nothing: GitHub GET calls only (sle-watch.py, queue-blocked.py, queue-red.py, qa-due.sh, after-read-owed.sh
# and curl), and git in its own scratch clone. The main copy is only read (its .git size and lead-age.sh line).
# Reused, not rewritten (A529 freeze): every GitHub judgement comes from an existing product/tools script on origin/main.
#   bash enforcer.sh [--weekly PCT] [--clone DIR] [--main-copy DIR]
#     --weekly     the "Weekly · all models" percent the skill read with get_usage (E15 FAILs when it is not given)
#     --clone      scratch clone of origin/main the tools run from (default $TMPDIR/enforcer-run; made on first run)
#     --main-copy  the Lead's main copy (default ~/Desktop/Xpatready)
# A check is removed when GitHub or a hook enforces it (A529). Not here for that reason: the Lead's check stamp
# (.github/workflows/lead-gap.yml judges it every 10 min on GitHub).
set -u
WEEKLY=""; CLONE="${TMPDIR:-/tmp}/enforcer-run"; MAIN="$HOME/Desktop/Xpatready"; REPO=expat-ready/xpatready
while [ $# -gt 0 ]; do case "$1" in
  --weekly) WEEKLY=$2; shift 2;; --clone) CLONE=$2; shift 2;; --main-copy) MAIN=$2; shift 2;;
  *) echo "usage: enforcer.sh [--weekly PCT] [--clone DIR] [--main-copy DIR]" >&2; exit 2;; esac; done
P=ai-workers/problem-1-pathway-setup-and-form-filling/product
fails=0
pass() { echo "PASS $1 $2: $3"; }
fail() { echo "FAIL $1 $2: $3"; fails=$((fails + 1)); }
TOKEN=$(gh auth token 2>/dev/null) || TOKEN=""
[ -n "$TOKEN" ] || { echo "FAIL E00 red setup: no GitHub token (gh auth token); no check could run"; exit 1; }
export GH_TOKEN="$TOKEN"

# Scratch clone at origin/main (never `timeout` around a fetch: a killed fetch leaves GBs of tmp_pack garbage).
AUTH="http.extraheader=Authorization: basic $(printf 'x-access-token:%s' "$TOKEN" | base64 | tr -d '\n')"
if [ ! -d "$CLONE/.git" ]; then
  git -c "$AUTH" clone -q --depth 500 --single-branch -b main "https://github.com/$REPO.git" "$CLONE" 2>&1 | tail -2
else
  git -C "$CLONE" -c "$AUTH" fetch -q --depth 500 origin main 2>&1 | tail -2
  git -C "$CLONE" checkout -q -f --detach FETCH_HEAD
fi
T="$CLONE/$P/tools"; [ -f "$T/sle-watch.py" ] || { echo "FAIL E00 red setup: scratch clone $CLONE has no tools; no check could run"; exit 1; }
cd "$CLONE" || exit 1
W=$(mktemp -d "${TMPDIR:-/tmp}/enforcer.XXXXXX"); trap 'rm -rf "$W"' EXIT
gh() { bash "$T/gh.sh" "$@"; }   # gh with the TLS fallback (P-363), as the tools use it
NOW=$(/bin/date -u +%s)

# E01 Release 1 Works vs the founder's targets (A500/P-874: 78 by 1 Dec 20:00 IST, 93 by 3 Dec 20:00 IST; start 67 on
# 30 Nov 08:00 IST). Behind the straight line to the next target = FAIL; a target time passed below its number = red.
caps=$(git show "HEAD:$P/qa/CAPABILITIES.md" 2>/dev/null)
works=$(grep -E '^\| *R1\.[0-9]+ ' <<<"$caps" | grep -c '| Works |'); total=$(grep -cE '^\| *R1\.[0-9]+ ' <<<"$caps")
if [ "$total" -eq 0 ]; then fail E01 works-pace "unreadable: no R1 rows in qa/CAPABILITIES.md on main"
else
  t0=$(/bin/date -j -f '%Y-%m-%d %H:%M %z' '2026-11-30 08:00 +0530' +%s); t1=$(/bin/date -j -f '%Y-%m-%d %H:%M %z' '2026-12-01 20:00 +0530' +%s)
  t2=$(/bin/date -j -f '%Y-%m-%d %H:%M %z' '2026-12-03 20:00 +0530' +%s)
  if [ "$NOW" -ge "$t2" ] && [ "$works" -lt 93 ]; then fail E01 "red works-pace" "Release 1 Works $works/$total, target 93 by 3 Dec 20:00 IST missed by $((93 - works))"
  elif [ "$NOW" -ge "$t1" ] && [ "$works" -lt 78 ]; then fail E01 "red works-pace" "Release 1 Works $works/$total, target 78 by 1 Dec 20:00 IST missed by $((78 - works))"
  else
    if [ "$NOW" -lt "$t1" ]; then a=$t0; b=$t1; wa=67; wb=78; tgt="78 by 1 Dec 20:00 IST"; else a=$t1; b=$t2; wa=78; wb=93; tgt="93 by 3 Dec 20:00 IST"; fi
    need=$(( wa + ( (wb - wa) * (NOW - a) ) / (b - a) ))
    if [ "$works" -lt "$need" ]; then fail E01 works-pace "Release 1 Works $works/$total, straight line to $tgt needs $need now: slipped $((need - works))"
    else pass E01 works-pace "Release 1 Works $works/$total, on the line to $tgt (need $need now)"; fi
  fi
fi

# E02 Queue held by checks or red main (queue-blocked.py: main's guards, failed merge batches, dequeues in 2 h).
qb=$(python3 -I "$T/queue-blocked.py" 2>&1); rc=$?
if grep -q '^ACT' <<<"$qb"; then fail E02 "red queue-held" "$(grep '^ACT' <<<"$qb" | head -3 | sed 's/^ACT *//' | tr '\n' ' ')"
elif grep -q '^checks .*not held' <<<"$qb"; then pass E02 queue-held "main's guards green, no failed batch or dequeue in 2 h"
else fail E02 queue-held "unreadable (queue-blocked.py exit $rc): $(tail -1 <<<"$qb" | cut -c1-160)"; fi

# sle-watch.py once for E03-E06 and E11 (one GraphQL read of the open PRs' comments and labels).
sle=$(python3 -I "$T/sle-watch.py" --grouped --dump "$W/sle.json" 2>&1)
if [ ! -s "$W/sle.json" ]; then for e in "E03 approved-not-queued" "E04 approved-unlabelled" "E05 question-20" "E06 lane-silent-90" "E11 draft-approved"; do
    fail ${e% *} ${e#* } "unreadable: sle-watch.py gave no dump ($(tail -1 <<<"$sle" | cut -c1-120))"; done
else
  # E03 labelled `review: approved`, not queued over 20 min (SLE A).
  a=$(grep -E '^sle +miss A #' <<<"$sle" | grep -oE '#[0-9]+: approved [0-9]+ min' | sed 's/: approved / /; s/ min/m/' | tr '\n' ' ')
  [ -n "$a" ] && fail E03 approved-not-queued "over 20 min: $a" || pass E03 approved-not-queued "none over 20 min"
  # E04 Approve on head + green ci, no label over 30 min (SLE R).
  r=$(grep -E '^sle +miss R #' <<<"$sle" | grep -oE '^sle +miss R #[0-9]+' | grep -oE '#[0-9]+' | tr '\n' ' ')
  [ -n "$r" ] && fail E04 approved-unlabelled "Approve on head and ci green, unlabelled over 30 min: $r" || pass E04 approved-unlabelled "none over 30 min"
  # E05 "Question for the tech lead" unanswered over 20 min (SLE Q lines, the age they print).
  q=$(grep -E '^sle +(miss|due) Q #' <<<"$sle" | sed -nE 's/^sle +(miss|due) Q (#[0-9]+): .*unanswered ([0-9]+) min.*/\2 \3/p' | awk '$2 > 20 {printf "%s %sm ", $1, $2}')
  [ -n "$q" ] && fail E05 question-20 "unanswered over 20 min: $q" || pass E05 question-20 "no question over 20 min"
  # E06 a lane PR with work left and no activity for 90 min to 3 days (older ones are SLE's stale list, not a live lane).
  l=$(sed -nE 's/^sle +miss L (#[0-9]+): quiet ([0-9]+) min with work left.*/\1 \2/p' <<<"$sle" | awk '$2 > 90 && $2 <= 4320 {printf "%s %dh ", $1, $2/60}')
  [ -n "$l" ] && fail E06 lane-silent-90 "quiet over 90 min with work left: $l" || pass E06 lane-silent-90 "no lane PR quiet 90 min-3 days"
  # E11 (A526) a draft with `Reviewer: Approve` on its head: Ready for review, Lead read, label.
  d=$(python3 -I -c 'import json,sys
p=json.load(open(sys.argv[1]))["prs"]
print(" ".join("#%d" % x["number"] for x in p if x.get("draft") and any(a.get("sha") == x.get("head") for a in x.get("approves", []))))' "$W/sle.json" 2>&1)
  [ -n "$d" ] && fail E11 draft-approved "draft with Approve on its head (Ready for review, then Lead read + label): $d" || pass E11 draft-approved "no draft carries an Approve on its head"
fi

# E07 labelled PR whose head fails a required or Mergify queue check (queue-red.py; re-run the part when it is a known
# main fault, plan §8 step 7).
# Only labelled PRs carry the check rollup (100 PRs with it time out on GitHub, 504); one retry.
lab=""; for i in 1 2; do lab=$(gh pr list --repo "$REPO" --state open --search 'label:"review: approved"' --limit 60 --json number,title,labels,isDraft,headRefName,statusCheckRollup 2>/dev/null) && jq -e 'type == "array"' >/dev/null 2>&1 <<<"$lab" && break; lab=""; done
prs=$(gh pr list --repo "$REPO" --state open --limit 100 --json number,isDraft,headRefName 2>/dev/null); jq -e 'type == "array"' >/dev/null 2>&1 <<<"$prs" || prs=""
if [ -z "$lab" ]; then fail E07 red-after-approval "unreadable: labelled PRs could not be listed"
else
  req=$(gh api "repos/$REPO/rules/branches/main" --jq '[.[] | select(.type == "required_status_checks") | .parameters.required_status_checks[].context] | join(",")' 2>/dev/null)
  qr=$(python3 -I "$T/queue-red.py" --required "${req:-ci}" <<<"$lab" 2>&1)
  x=$(grep -E '^ACT' <<<"$qr" | grep -oE '#[0-9]+[^:]*' | cut -c1-60 | head -8 | tr '\n' ';')
  [ -n "$x" ] && fail E07 red-after-approval "labelled, red on a required check: $x" || pass E07 red-after-approval "no labelled PR red on a required check"
fi

# E08 (plan §8 step 8) an open PR adding a migration dated older than main's newest: it needs a re-date message.
mig="ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/prisma/migrations"
newest=$(git ls-tree --name-only "HEAD:$mig" 2>/dev/null | grep -E '^[0-9]{14}_' | sort | tail -1 | cut -c1-14)
if [ -z "$newest" ] || [ -z "$prs" ]; then fail E08 migration-older "unreadable: main's migrations or the open PRs"
else
  old=""; bad=0
  for n in $(jq -r '.[] | select(.isDraft | not) | select(.headRefName | startswith("mergify/") | not) | .number' <<<"$prs"); do
    f=$(curl -sS -H "Authorization: Bearer $TOKEN" "https://api.github.com/repos/$REPO/pulls/$n/files?per_page=100" 2>/dev/null) || { bad=1; continue; }
    jq -e 'type == "array"' >/dev/null 2>&1 <<<"$f" || { bad=1; continue; }
    for ts in $(jq -r --arg m "$mig/" '.[] | select(.status == "added") | .filename | select(startswith($m)) | ltrimstr($m) | split("/")[0]' <<<"$f" | grep -E '^[0-9]{14}_' | cut -c1-14 | sort -u); do
      [ "$ts" \< "$newest" ] && old="$old #$n ($ts)"; done
  done
  if [ -n "$old" ]; then fail E08 migration-older "migration older than main's newest $newest:$old"
  elif [ "$bad" -eq 1 ]; then fail E08 migration-older "unreadable: a PR's files could not be read"
  else pass E08 migration-older "no open PR adds a migration older than main's newest $newest"; fi
fi

# E09 (sweep step 2, plan §8 step 10) an app-code merge with no after-merge qa round over 30 min after it (qa-due.sh).
qd=$(bash "$T/qa-due.sh" --ref HEAD --no-open-check 2>&1); rc=$?
# qa-due.sh's own open-round search goes through gh-fallback, which cannot send a query with spaces: asked here by curl.
busy=$(curl -sS -G -H "Authorization: Bearer $TOKEN" "https://api.github.com/search/issues" --data-urlencode "q=repo:$REPO is:pr is:open in:title after-merge" 2>/dev/null | jq -r '[.items[]? | select(.title | test("^(qa:|records: qa).*after-merge"; "i")) | "#\(.number)"] | join(" ")' 2>/dev/null) || busy="?"
[ -n "$busy" ] && [ "$busy" != "?" ] && [ "${qd#DUE}" != "$qd" ] && qd="BUSY an after-merge qa round is open: $busy"
case "$qd" in
  DUE*) sha=$(awk '{print $2}' <<<"$qd"); ct=$(git log -1 --format=%ct "$sha" 2>/dev/null || echo "$NOW"); age=$(( (NOW - ct) / 60 ))
        if [ "$age" -gt 30 ]; then fail E09 qa-after-merge "${qd:0:120} — merged $age min ago, no qa round"; else pass E09 qa-after-merge "qa round due, merge only $age min old"; fi;;
  BUSY*failed*) fail E09 qa-after-merge "unreadable: ${qd:0:120}";;
  NONE*|BUSY*) pass E09 qa-after-merge "${qd:0:120}";;
  *) fail E09 qa-after-merge "unreadable (qa-due.sh exit $rc): ${qd:0:120}";;
esac

# E10 (P-823) a money after-read overdue (merge + 60 min, no "Lead read the diff: <head>").
ao=$(PATH="/opt/homebrew/opt/coreutils/libexec/gnubin:$PATH" REPO=$REPO bash "$T/after-read-owed.sh" 2>&1); rc=$?   # GNU date -d and mktemp in $TMPDIR
case $rc in
  0) pass E10 reads-owed "no money after-read overdue ($(grep -c '^OWED' <<<"$ao") owed in all)";;
  1) fail E10 reads-owed "money after-read overdue (no Lead read of the head): $(sed -nE 's/^OWED money (#[0-9]+) merged .*, ([0-9]+) min overdue.*/\1 \2m/p' <<<"$ao" | head -10 | tr '\n' ' ')";;
  *) fail E10 reads-owed "unreadable (after-read-owed.sh exit $rc): $(tail -1 <<<"$ao" | cut -c1-120)";;
esac

# E12 free disk under 10 GB (the Lead frees space below 10; lanes pause test runs below 3).
free=$(df -g "$MAIN" 2>/dev/null | awk 'NR==2 {print $4}')
if [ -z "$free" ]; then fail E12 disk "unreadable: df $MAIN"
elif [ "$free" -lt 10 ]; then fail E12 "red disk" "${free} GB free (under 10)"
else pass E12 disk "${free} GB free"; fi

# E13 (plan §8 step 9) tmp_pack garbage over 1 GiB in the main copy's .git (killed fetches).
kb=$(find "$MAIN/.git/objects/pack" "$MAIN/.git/worktrees" -name 'tmp_pack_*' -type f -exec du -k {} + 2>/dev/null | awk '{s += $1} END {print s + 0}')
[ "$kb" -gt 1048576 ] && fail E13 tmp-pack "$((kb / 1024)) MiB of tmp_pack_* in $MAIN/.git (prune files older than 5 min)" || pass E13 tmp-pack "$((kb / 1024)) MiB of tmp_pack_*"

# E14 (sweep step 6) the Lead's copy synced: lead-age.sh line (stale = base over 24 h or 200 behind origin/main).
la=$(cd "$MAIN" && bash "$T/lead-age.sh" line 2>&1); rc=$?
case $rc in 0) pass E14 lead-copy "$la";; 1) fail E14 lead-copy "stale: $la";; *) fail E14 lead-copy "unreadable (exit $rc): ${la:0:120}";; esac

# E15 weekly plan over 90% (the skill reads get_usage and passes --weekly).
if ! [[ "$WEEKLY" =~ ^[0-9]{1,3}$ ]]; then fail E15 weekly-plan "unreadable: --weekly not given (read get_usage)"
elif [ "$WEEKLY" -gt 90 ]; then fail E15 "red weekly-plan" "weekly plan ${WEEKLY}% used (over 90): plan the account switch"
else pass E15 weekly-plan "weekly plan ${WEEKLY}% used"; fi

exit "$fails"
