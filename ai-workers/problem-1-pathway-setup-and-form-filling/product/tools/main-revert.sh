#!/usr/bin/env bash
# MAIN-GREEN-3 part 3, revert first (P-1099, P-214; PIPE-CLEAN-REVERT): when a push run of pr-suites on main finishes red,
# main-revert.yml runs this on MAIN's copy. It finds the suites that run made red (green, or never run, in main's push
# runs before it: main-green.py revert-plan), and the one merge in the run's range (main's last green push run's commit
# .. the red commit, first parent) whose own change picks one of them (run-suites.sh --changed <c>^1..<c> --modules
# --list). Exactly one: a plain `git revert` of it on branch claude/main-green-revert-<12 hex>, pushed with the job's
# GITHUB_TOKEN, and a PR titled "Revert ..." opened by the qa PR opener App, labelled "urgent" (the fast queue,
# .mergify.yml). None, or several merges: no PR; the summary says why and the Enforcer's C09 keeps asking the Lead. A
# branch or PR that already exists for that merge: nothing new (one revert PR per merge).
# MAIN-REVERT-AUTO (P-1116, founder via Desk 6, 18 Dec 16:3x IST):
#   1. 30-min grace: with one merge to revert, it first waits until GRACE_MIN (30) after the red run finished, then reads
#      main's push runs of pr-suites again. A newer run that is green -> no PR (main is green again: a fix merged or the
#      red was flaky). A newer run still running -> it waits for it, at most EXTRA_MIN (30) more. A newer red run whose
#      rows still pick the same merge (revert-plan) -> main is still red on the same suite: the PR is opened now. A
#      newer red run that does not -> no PR here (that run's own main-revert run decides). No newer run -> the PR.
#   2. No reviewer line: the urgent queue merges it on ci, pr-rules, pr-suites, gates and Claude Approvals (which
#      passes with 0 humans on every non-gate path, .claude/approvals.yml); pr-rules' revert-clean.sh proves the diff is
#      exactly the inverse of the one merge, and on a claude/main-green-revert-* branch it holds whatever the title, so a
#      hand-edited revert fails pr-rules and never merges.
#   3. The reverted PR gets a comment: the red suites, the run id, the revert PR, and "re-open with the fix".
# Undo (P-1116): GRACE_MIN=0 and EXTRA_MIN=0 in main-revert.yml restore "at once"; drop the comment step below.
#   RED_RUN=<run id> RED_SHA=<40 hex> REPO=<owner/name> PUSH_TOKEN=<contents: write> GH_TOKEN=<App token> ACTIONS_TOKEN=<actions: read> \
#     bash product/tools/main-revert.sh
# Env (tests): MR_GH (default gh), MR_REMOTE (default origin), MR_PICK (default: run-suites.sh ... --list), MR_NO_PUSH_AUTH=1,
#   GRACE_MIN (30), EXTRA_MIN (30), MR_POLL (60 s between reads while waiting), MR_SLEEP (default sleep), MR_NOW (epoch s:
#   a fixed clock; with MR_SLEEP=true the wait is only logged).
# Exit 0 done (a PR, or a said reason for none) · 1 could not run. Test: check-main-green.sh. US$0.
set -uo pipefail
TOOLS="$(cd "$(dirname "$0")" && pwd)"
GH=${MR_GH:-gh}; REMOTE=${MR_REMOTE:-origin}
SUM=${GITHUB_STEP_SUMMARY:-/dev/stdout}
say() { echo "$1"; [ "$SUM" = /dev/stdout ] || echo "$1" >> "$SUM"; }
die() { say "main-revert: $1"; exit 1; }
rd() { GH_TOKEN="${ACTIONS_TOKEN:-${GH_TOKEN:-}}" $GH "$@"; }   # reads of runs and artifacts: the job token (actions: read)
[[ "${RED_SHA:-}" =~ ^[0-9a-f]{40}$ && "${RED_RUN:-}" =~ ^[0-9]+$ && "${REPO:-}" =~ ^[A-Za-z0-9._-]+/[A-Za-z0-9._-]+$ ]] || die "want RED_RUN, RED_SHA (40 hex) and REPO"
W=$(mktemp -d "${TMPDIR:-/tmp}/mr.XXXXXX") || die "no temp dir"
git cat-file -e "$RED_SHA^{commit}" 2>/dev/null || die "the red commit $RED_SHA is not in this checkout"
git merge-base --is-ancestor "$RED_SHA" "$REMOTE/main" 2>/dev/null || die "$RED_SHA is not on $REMOTE/main"

# The red run's rows, and main's finished push runs before it (the newest 10 with rows).
rd run download "$RED_RUN" -R "$REPO" -p 'pr-suites-rows-*' -D "$W/rows" >/dev/null 2>&1 || die "run $RED_RUN's rows could not be read (no pr-suites-rows-* artifact)"
runs=$(rd api "repos/$REPO/actions/workflows/pr-suites.yml/runs?event=push&branch=main&status=completed&per_page=30" \
  --jq "[.workflow_runs[] | select(.head_branch == \"main\" and .id != $RED_RUN and (.conclusion == \"success\" or .conclusion == \"failure\"))] | sort_by(.created_at)") || die "main's push runs unreadable"
red_at=$(rd api "repos/$REPO/actions/runs/$RED_RUN" --jq .created_at) || die "run $RED_RUN unreadable"
red_end=$(rd api "repos/$REPO/actions/runs/$RED_RUN" --jq '.updated_at // .created_at') || die "run $RED_RUN unreadable"
mkdir -p "$W/base"
while read -r r; do [[ "$r" =~ ^[0-9TZ:-]+_[0-9]+$ ]] || continue
  rd run download "${r#*_}" -R "$REPO" -p 'pr-suites-rows-*' -D "$W/base/$r" >/dev/null 2>&1 || rm -rf "${W:?}/base/$r"
done < <(jq -r --arg t "$red_at" '[.[] | select(.created_at < $t)] | .[-10:][] | "\(.created_at)_\(.id)"' <<<"$runs")
# The range: from the newest green push run's commit before it that is an ancestor, else the red commit's first parent.
from=""
for g in $(jq -r --arg t "$red_at" '[.[] | select(.created_at < $t and .conclusion == "success")] | reverse | .[].head_sha' <<<"$runs"); do
  [[ "$g" =~ ^[0-9a-f]{40}$ && "$g" != "$RED_SHA" ]] && git merge-base --is-ancestor "$g" "$RED_SHA" 2>/dev/null && { from=$g; break; }
done
[ -n "$from" ] || from=$(git rev-parse "$RED_SHA^1") || die "no first parent of $RED_SHA"
: > "$W/cands.tsv"
for c in $(git rev-list --first-parent "$from..$RED_SHA"); do
  if [ -n "${MR_PICK:-}" ]; then pick=$($MR_PICK "$c^1..$c")
  else pick=$(bash "$TOOLS/run-suites.sh" --changed "$c^1..$c" --modules --list 2>/dev/null); fi \
    || die "the pick of $c could not be read"
  printf '%s\t%s\n' "$c" "$(grep -E '^check_' <<<"$pick" | xargs)" >> "$W/cands.tsv"
done
plan=$(python3 -I "$TOOLS/main-green.py" revert-plan --rows "$W/rows" --baseline "$W/base" --candidates "$W/cands.tsv") || die "revert-plan failed"
sha=$(sed -n 's/^revert=//p' <<<"$plan"); why=$(sed -n 's/^why=//p' <<<"$plan")
say "**main-revert (MAIN-GREEN-3):** run $RED_RUN on ${RED_SHA:0:12}, range ${from:0:12}..${RED_SHA:0:12} ($(wc -l < "$W/cands.tsv") merges): $why"
[ -n "$sha" ] || { say "main-revert: no revert PR (the Enforcer's C09 asks the Lead)"; exit 0; }
reds=$(sed -n 's/^new reds \([^;]*\);.*/\1/p' <<<"$why")

# P-1116 (1): the 30-min grace, then main read again.
GRACE_MIN=${GRACE_MIN:-30}; EXTRA_MIN=${EXTRA_MIN:-30}; POLL=${MR_POLL:-60}; SLEEP=${MR_SLEEP:-sleep}
[[ "$GRACE_MIN" =~ ^[0-9]+$ && "$EXTRA_MIN" =~ ^[0-9]+$ && "$POLL" =~ ^[1-9][0-9]*$ ]] || die "GRACE_MIN, EXTRA_MIN and MR_POLL must be whole numbers"
now() { if [ -n "${MR_NOW:-}" ]; then echo "$MR_NOW"; else date -u +%s; fi; }
end_s=$(date -u -d "$red_end" +%s 2>/dev/null) || die "run $RED_RUN's end time '$red_end' unreadable"
t0=$(now)
wait_until() {   # $1 epoch: sleep in steps of POLL until then (with a fixed MR_NOW, only logged)
  local left=$(( $1 - $(now) ))
  [ "$left" -gt 0 ] || return 0
  say "main-revert: grace: waiting $(( (left + 59) / 60 )) min, to $(date -u -d "@$1" +%H:%M) UTC"
  if [ -n "${MR_NOW:-}" ]; then MR_NOW=$1; return 0; fi
  while [ "$(now)" -lt "$1" ]; do left=$(( $1 - $(now) )); $SLEEP $(( left < POLL ? left : POLL )); done
}
wait_until $(( end_s + GRACE_MIN * 60 ))
deadline=$(( $(now) + EXTRA_MIN * 60 ))
while :; do
  newer=$(rd api "repos/$REPO/actions/workflows/pr-suites.yml/runs?event=push&branch=main&per_page=30" \
    --jq "[.workflow_runs[] | select(.head_branch == \"main\" and .id != $RED_RUN and .created_at > \"$red_at\")] | sort_by(.created_at)") \
    || die "main's push runs unreadable after the grace"
  # review round 1, I1: a re-run of the red run keeps its id, so read the red run itself again too
  self=$(rd api "repos/$REPO/actions/runs/$RED_RUN" --jq '"\(.status) \(.conclusion) \(.run_attempt)"') || die "run $RED_RUN unreadable after the grace"
  if [ "$self" != "${self#completed success}" ]; then
    say "main-revert: no revert PR: red run $RED_RUN was re-run and passed (attempt ${self##* }): the red was flaky"; exit 0
  fi
  g=$(jq -r '[.[] | select(.status == "completed" and .conclusion == "success")] | last | select(. != null) | "\(.id) \(.head_sha[0:12])"' <<<"$newer")
  if [ -n "$g" ]; then
    say "main-revert: no revert PR: main went green again within the grace (pr-suites run ${g%% *} on ${g#* } passed after red run $RED_RUN; a fix merged or the red was flaky)"; exit 0
  fi
  busy=$(jq '[.[] | select(.status != "completed")] | length' <<<"$newer")
  [ "${self%% *}" = completed ] || busy=$((busy + 1))   # the red run is being re-run
  [ "$busy" -gt 0 ] && [ "$(now)" -lt "$deadline" ] || break
  say "main-revert: grace: $busy newer pr-suites run(s) on main still running; reading again in $POLL s (at most to $(date -u -d "@$deadline" +%H:%M) UTC)"
  if [ -n "${MR_NOW:-}" ]; then MR_NOW=$(( $(now) + POLL )); else $SLEEP "$POLL"; fi
done
nr=$(jq -r '[.[] | select(.status == "completed" and .conclusion == "failure")] | last | select(. != null) | .id' <<<"$newer")
if [ -n "$nr" ]; then   # review round 1, I2: only proof that OUR red suites are green now cancels the revert
  rm -rf "${W:?}/rows2"; mkdir -p "$W/rows2"
  if ! rd run download "$nr" -R "$REPO" -p 'pr-suites-rows-*' -D "$W/rows2" >/dev/null 2>&1; then
    say "main-revert: still red after the grace: newer red run $nr has no rows (set-up fault or lost runner), nothing new about ${reds:-the red suites}"
  else
    green=""; left=""
    for s in $reds; do   # a row "| <suite> | PASS |" (or "passed on retry") in any part of the newer run
      if cat "$W"/rows2/*/suites.md 2>/dev/null | grep -qE "^\| ${s//./\\.} \| (PASS|passed on retry) \|"; then green="$green $s"; else left="$left $s"; fi
    done
    if [ -n "$reds" ] && [ -z "$left" ]; then
      say "main-revert: no revert PR here: newer run $nr shows${green} green again; its own red is its own main-revert run's to decide"; exit 0
    fi
    say "main-revert: still red on the same suite after the grace: newer run $nr does not show${left:- the red suites} green"
  fi
elif [ "$(jq length <<<"$newer")" -gt 0 ]; then
  say "main-revert: still red after the grace: $(jq length <<<"$newer") newer run(s), none green (running past $EXTRA_MIN extra min, or not a success)"
else
  say "main-revert: still red after the grace: no newer pr-suites push run on main since $RED_RUN"
fi
say "main-revert: waited $(( ($(now) - t0 + 59) / 60 )) min in all; opening the revert PR"
git fetch -q "$REMOTE" main 2>/dev/null || die "could not fetch main after the grace"

b="claude/main-green-revert-${sha:0:12}"
if git ls-remote --exit-code --heads "$REMOTE" "$b" >/dev/null 2>&1; then say "main-revert: branch $b already exists: one revert PR per merge, nothing new"; exit 0; fi
open=$($GH api "repos/$REPO/pulls?state=open&head=${REPO%%/*}:$b" --jq length) || die "open PRs unreadable"
[ "$open" = 0 ] || { say "main-revert: a PR from $b is already open: nothing new"; exit 0; }
subj=$(git log -1 --format=%s "$sha")
git -c user.name="github-actions[bot]" -c user.email="41898282+github-actions[bot]@users.noreply.github.com" switch -q -c "$b" "$REMOTE/main" || die "cannot branch from $REMOTE/main"
m=(); [ "$(git rev-list --parents -n1 "$sha" | wc -w)" -gt 2 ] && m=(-m 1)
git -c user.name="github-actions[bot]" -c user.email="41898282+github-actions[bot]@users.noreply.github.com" -c commit.gpgsign=false \
  revert --no-edit "${m[@]}" "$sha" >/dev/null 2>&1 || { git revert --abort 2>/dev/null; say "main-revert: git revert of ${sha:0:12} does not apply cleanly on main: no PR, the Lead decides"; exit 0; }
if [ "${MR_NO_PUSH_AUTH:-0}" = 1 ]; then git push -q "$REMOTE" "$b" || die "push of $b refused"
else git -c http.extraheader="AUTHORIZATION: basic $(printf 'x-access-token:%s' "$PUSH_TOKEN" | base64 -w0)" push -q "$REMOTE" "$b" || die "push of $b refused"; fi
title="Revert \"${subj:0:200}\""
body=$(printf 'MAIN-GREEN-3 revert first (P-1099, P-214, PIPE-CLEAN-REVERT; MAIN-REVERT-AUTO, P-1116): pr-suites run %s on main %s turned red: %s. Still red %s min after that run (the grace).\n\nThis reverts commit %s.\n\nA plain `git revert`, opened by main-revert.yml and labelled `urgent` (the fast queue). It merges by itself when ci, pr-rules, pr-suites, gates and Claude Approvals are green; no reviewer line is needed (P-1116): pr-rules (revert-clean.sh) proves it is exactly the inverse of that one merge, and fails if this branch is edited by hand. The 30-min grace already let a re-run or a later green run on main stop it; if you know the red was flaky, close it before it merges.\n' "$RED_RUN" "${RED_SHA:0:12}" "$why" "$GRACE_MIN" "$sha")
n=$($GH api "repos/$REPO/pulls" -f title="$title" -f head="$b" -f base=main -f body="$body" --jq .number) || die "the PR could not be opened (branch $b is pushed)"
$GH api "repos/$REPO/issues/$n/labels" -f 'labels[]=urgent' >/dev/null || say "main-revert: PR #$n opened, the urgent label refused"
say "main-revert: opened #$n ($b), labelled urgent: $title"
# P-1116 (3): the reverted PR's lane hears it on its own PR.
src=$(sed -n 's/^Merge pull request #\([0-9][0-9]*\) from .*/\1/p' <<<"$subj")
if [ -n "$src" ]; then
  msg=$(printf '**main-revert (P-1116):** this PR'"'"'s merge (%s) turned main red: suite(s) %s, pr-suites run %s (https://github.com/%s/actions/runs/%s), still red after the %s-min grace. It is reverted in #%s, which merges by itself. Re-open with the fix: a new PR with this work plus the fix, its own test showing the suite green.\n' "${sha:0:12}" "${reds:-see the run}" "$RED_RUN" "$REPO" "$RED_RUN" "$GRACE_MIN" "$n")
  $GH api "repos/$REPO/issues/$src/comments" -f body="$msg" >/dev/null && say "main-revert: told #$src (re-open with the fix)" || say "main-revert: the comment on #$src was refused"
else
  say "main-revert: ${sha:0:12} is not a \"Merge pull request #N\" commit: no PR to tell"
fi
