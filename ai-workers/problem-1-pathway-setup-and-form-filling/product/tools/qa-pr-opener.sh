#!/usr/bin/env bash
# qa PR opener (lab lane QA-PR, founder A512, 30 Nov): a cloud qa lane's gh writes are refused, so its proof sat on a
# branch until the Lead opened the PR by hand (R1.55, #4423). Run by .github/workflows/qa-pr-opener.yml on a push to
# claude/**; opens the PR with the workflow's GITHUB_TOKEN when ALL hold, else says why not and exits 0:
#   1. the newest commit's subject starts with "qa:";
#   2. every file the branch changes against origin/main (three-dot) is under product/qa/, product/state/ or
#      prototype/studio/tests/ (journeys, checks): no app code, no tools, no workflows;
#   3. the branch has no open PR, and no PR someone closed without merging (their call stands).
# Title = that subject. Body = product/qa/pr-body/<branch-slug>.md at the commit (slug: branch minus "claude/", "/" -> "-")
# if present, else the branch's commit messages plus the "Done when:" and "Duplicate check:" lines of their bodies.
# It never labels and never approves (P-277: reviewer line, then label).
# GITHUB_TOKEN starts no workflow run (GitHub's rule), so the new PR has no checks until the lane's next push from its
# own token: the qa skill's line says to push the PR number into the records (a real change, never an empty commit).
#   REPO=owner/name BRANCH=claude/x SHA=<sha> [BASE=main] bash product/tools/qa-pr-opener.sh
# Needs git (a checkout with origin/<BASE> fetched), gh (GH_TOKEN), jq. Tested by check-qa-pr-opener.sh. US$0.
set -u
: "${REPO:?REPO}" "${BRANCH:?BRANCH}" "${SHA:?SHA}"
BASE="${BASE:-main}"
P="ai-workers/problem-1-pathway-setup-and-form-filling"
skip() { echo "qa-pr-opener: no PR — $*"; exit 0; }

case "$BRANCH" in claude/*) ;; *) skip "branch $BRANCH is not claude/**";; esac
subject=$(git log -1 --format=%s "$SHA") || { echo "qa-pr-opener: commit $SHA not found"; exit 1; }
case "$subject" in qa:*) ;; *) skip "newest commit subject does not start with 'qa:' ($subject)";; esac

git rev-parse -q --verify "origin/$BASE^{commit}" >/dev/null || { echo "qa-pr-opener: origin/$BASE not fetched"; exit 1; }
files=$(git diff --name-only "origin/$BASE...$SHA") || { echo "qa-pr-opener: diff against origin/$BASE failed"; exit 1; }
[ -n "$files" ] || skip "the branch changes nothing against $BASE"
while IFS= read -r f; do
  case "$f" in
    "$P/product/qa/"*|"$P/product/state/"*|"$P/prototype/studio/tests/"*) ;;
    *) skip "touches a path outside qa records and tests: $f";;
  esac
done <<< "$files"

owner=${REPO%%/*}
prs=$(gh api -X GET "repos/$REPO/pulls" -f state=all -f head="$owner:$BRANCH" -f per_page=100 \
  --jq '[.[] | select(.state == "open" or .merged_at == null) | "#\(.number) \(.state)"] | join(", ")') \
  || { echo "qa-pr-opener: could not list PRs for $BRANCH"; exit 1; }
[ -z "$prs" ] || skip "the branch already has a PR ($prs)"

slug=${BRANCH#claude/}; slug=${slug//\//-}
bodyfile="$P/product/qa/pr-body/$slug.md"
if body=$(git show "$SHA:$bodyfile" 2>/dev/null) && [ -n "$body" ]; then
  src="$bodyfile"
else
  src="the commit messages"
  log=$(git log --reverse --format='%B%x1e' "origin/$BASE..$SHA")
  msgs=$(printf '%s' "$log" | awk 'BEGIN{RS="\x1e"} NF{sub(/^\n+/,""); n=split($0,l,"\n"); printf "* %s\n", l[1];
    for(i=2;i<=n;i++) if (l[i] != "" && l[i] !~ /^(Co-Authored-By|Claude-Session|Done when|Duplicate check):/) printf "  %s\n", l[i]}')
  done_line=$(printf '%s' "$log" | grep -m1 '^Done when:' || true)
  dup_line=$(printf '%s' "$log" | grep -m1 '^Duplicate check:' || true)
  body=$(printf '**What and why.**\n%s\n' "$msgs")
  [ -n "$done_line" ] && body=$(printf '%s\n\n%s' "$body" "$done_line")
  [ -n "$dup_line" ] && body=$(printf '%s\n\n%s' "$body" "$dup_line")
fi
body=$(printf '%s\n\n<!-- Opened by qa-pr-opener.yml from %s (body: %s). No label, no approval (P-277). Checks start on the lane'"'"'s next push. -->\n' "$body" "$SHA" "$src")

jq -n --arg t "$subject" --arg h "$BRANCH" --arg b "$BASE" --arg body "$body" \
  '{title: $t, head: $h, base: $b, body: $body, maintainer_can_modify: true}' > "${RUNNER_TEMP:-/tmp}/qa-pr.json"
if out=$(gh api -X POST "repos/$REPO/pulls" --input "${RUNNER_TEMP:-/tmp}/qa-pr.json" --jq '"#\(.number) \(.html_url)"' 2>&1); then
  echo "qa-pr-opener: opened $out"
else
  case "$out" in *"already exists"*) skip "a PR was opened meanwhile";; esac
  echo "qa-pr-opener: open failed: $out"; exit 1
fi
