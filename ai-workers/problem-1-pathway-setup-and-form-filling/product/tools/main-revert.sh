#!/usr/bin/env bash
# MAIN-GREEN-3 part 3, revert first (P-1099, P-214; PIPE-CLEAN-REVERT): when a push run of pr-suites on main finishes red,
# main-revert.yml runs this on MAIN's copy. It finds the suites that run made red (green, or never run, in main's push
# runs before it: main-green.py revert-plan), and the one merge in the run's range (main's last green push run's commit
# .. the red commit, first parent) whose own change picks one of them (run-suites.sh --changed <c>^1..<c> --modules
# --list). Exactly one: a plain `git revert` of it on branch claude/main-green-revert-<12 hex>, pushed with the job's
# GITHUB_TOKEN, and a PR titled "Revert ..." opened by the qa PR opener App, labelled "urgent" (the fast queue,
# .mergify.yml). It never merges anything: the urgent queue still waits for ci, pr-rules, pr-suites, gates and Claude
# Approvals (a reviewer's Approve on the head). None, or several merges: no PR; the summary says why and the Enforcer's
# C09 keeps asking the Lead. A branch or PR that already exists for that merge: nothing new (one revert PR per merge).
#   RED_RUN=<run id> RED_SHA=<40 hex> REPO=<owner/name> PUSH_TOKEN=<contents: write> GH_TOKEN=<App token> ACTIONS_TOKEN=<actions: read> \
#     bash product/tools/main-revert.sh
# Env (tests): MR_GH (default gh), MR_REMOTE (default origin), MR_PICK (default: run-suites.sh ... --list), MR_NO_PUSH_AUTH=1.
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
body=$(printf 'MAIN-GREEN-3 revert first (P-1099, P-214, PIPE-CLEAN-REVERT): pr-suites run %s on main %s turned red: %s.\n\nThis reverts commit %s.\n\nA plain `git revert`, opened by main-revert.yml and labelled `urgent` (the fast queue). It merges only when ci, pr-rules, pr-suites, gates and Claude Approvals are green: a reviewer still posts `Reviewer: Approve <head>`. Close it if a re-run shows the red was flaky.\n' "$RED_RUN" "${RED_SHA:0:12}" "$why" "$sha")
n=$($GH api "repos/$REPO/pulls" -f title="$title" -f head="$b" -f base=main -f body="$body" --jq .number) || die "the PR could not be opened (branch $b is pushed)"
$GH api "repos/$REPO/issues/$n/labels" -f 'labels[]=urgent' >/dev/null || say "main-revert: PR #$n opened, the urgent label refused"
say "main-revert: opened #$n ($b), labelled urgent: $title"
