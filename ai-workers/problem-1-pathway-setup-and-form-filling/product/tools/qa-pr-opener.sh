#!/usr/bin/env bash
# qa PR opener (lab lane QA-PR, P-880; founder A512, A536 / P-888: lanes open their own PRs). A cloud qa lane's gh writes
# are refused, so its proof sat on a branch until the Lead opened the PR by hand (R1.55, #4423). Run by
# .github/workflows/qa-pr-opener.yml on a push to claude/**, FROM MAIN'S COPY (the workflow checks out the default branch;
# the pushed branch is read only through git at $SHA, so a branch cannot swap in its own script). Opens the PR with the
# workflow's GITHUB_TOKEN when ALL hold, else says why not and exits 0:
#   1. the newest commit's subject starts with "qa:" and has words after it;
#   2. every file the branch changes against origin/main (three-dot, renames split into delete + add) is a regular
#      file under product/qa/, product/state/ or prototype/studio/tests/ (journeys, checks): no app code, no tools,
#      no workflows, no symlinks or submodules;
#   3. the branch has no open PR, and no PR someone closed without merging (their call stands).
# Title = that subject (cut to 256 characters). Body = product/qa/pr-body/<branch-slug>.md at the commit (slug: branch
# minus "claude/", "/" -> "-") if present, text and under 60 KB; else the branch's commit messages (in a text block) plus
# the "Done when:" and "Duplicate check:" lines of their bodies (their text in inline code), so no @-mention notifies
# anyone and no "closes #n" closes anything.
# It never labels and never approves (P-277: reviewer line, then label).
# GitHub's limits: GITHUB_TOKEN starts no workflow run, so the new PR has no checks until the lane's next push from its
# own token; and POST /pulls needs the repository setting "Allow GitHub Actions to create and approve pull requests"
# (off under P3c): with it off this fails red with that reason.
#   REPO=owner/name BRANCH=claude/x SHA=<sha> [BASE=main] bash product/tools/qa-pr-opener.sh
# Needs git (a checkout with origin/<BASE> and $SHA fetched), gh (GH_TOKEN), jq. Tested by check-qa-pr-opener.sh. US$0.
set -u
: "${REPO:?REPO}" "${BRANCH:?BRANCH}" "${SHA:?SHA}"
BASE="${BASE:-main}"
P="ai-workers/problem-1-pathway-setup-and-form-filling"
TMP="${RUNNER_TEMP:-${TMPDIR:-/tmp}}"
skip() { echo "qa-pr-opener: no PR — $*"; exit 0; }

case "$BRANCH" in claude/*) ;; *) skip "branch $BRANCH is not claude/**";; esac
# force-pushed or deleted before this run fetched: the newer push has its own run, and a deleted branch needs no PR
git cat-file -e "$SHA^{commit}" 2>/dev/null || skip "commit $SHA is no longer on the branch (force-pushed or deleted)"
subject=$(git log -1 --format=%s "$SHA") || { echo "qa-pr-opener: commit $SHA not readable"; exit 1; }
case "$subject" in qa:*[![:space:]]*) ;; *) skip "newest commit subject does not start with 'qa:' and a summary ($subject)";; esac

git rev-parse -q --verify "origin/$BASE^{commit}" >/dev/null || { echo "qa-pr-opener: origin/$BASE not fetched"; exit 1; }
git diff --raw --no-renames -z "origin/$BASE...$SHA" > "$TMP/qa-pr-diff" || { echo "qa-pr-opener: diff against origin/$BASE failed"; exit 1; }
[ -s "$TMP/qa-pr-diff" ] || skip "the branch changes nothing against $BASE"
# --raw -z: ":<old mode> <new mode> <old sha> <new sha> <status>" NUL "<path>" NUL, per file
while IFS= read -r -d '' meta && IFS= read -r -d '' f; do
  read -r om nm _ <<< "${meta#:}"
  case "$om $nm" in *120000*|*160000*) skip "a symlink or submodule: $f";; esac
  case "$f" in
    "$P/product/qa/"*|"$P/product/state/"*|"$P/prototype/studio/tests/"*) ;;
    *) skip "touches a path outside qa records and tests: $f";;
  esac
done < "$TMP/qa-pr-diff"

owner=${REPO%%/*}
prs=$(gh api -X GET "repos/$REPO/pulls" -f state=all -f head="$owner:$BRANCH" -f per_page=100 \
  --jq '[.[] | select(.state == "open" or .merged_at == null) | "#\(.number) \(.state)"] | join(", ")') \
  || { echo "qa-pr-opener: could not list PRs for $BRANCH"; exit 1; }
[ -z "$prs" ] || skip "the branch already has a PR ($prs)"

slug=${BRANCH#claude/}; slug=${slug//\//-}
bodyfile="$P/product/qa/pr-body/$slug.md"
: > "$TMP/qa-pr-body"
if git cat-file -e "$SHA:$bodyfile" 2>/dev/null; then
  git show "$SHA:$bodyfile" > "$TMP/qa-pr-body"
  if ! tr -d '\000' < "$TMP/qa-pr-body" | cmp -s - "$TMP/qa-pr-body"; then echo "qa-pr-opener: $bodyfile is not text; using the commit messages"; : > "$TMP/qa-pr-body"
  elif [ "$(wc -c < "$TMP/qa-pr-body")" -gt 60000 ]; then echo "qa-pr-opener: $bodyfile is over 60 KB; using the commit messages"; : > "$TMP/qa-pr-body"
  fi
fi
if [ -s "$TMP/qa-pr-body" ]; then
  src="$bodyfile"
else
  src="the commit messages"
  git log --reverse --format='%B%x1e' "origin/$BASE..$SHA" > "$TMP/qa-pr-log"
  {
    echo '**What and why.** The branch'"'"'s commits:'; echo; echo '```text'
    awk 'BEGIN{RS="\x1e"} NF{sub(/^\n+/,""); n=split($0,l,"\n"); printf "* %s\n", l[1];
      for(i=2;i<=n;i++) if (l[i] != "" && l[i] !~ /^(Co-Authored-By|Claude-Session|Done when|Duplicate check):/) printf "  %s\n", l[i]}' "$TMP/qa-pr-log" \
      | sed 's/```/` ` `/g' | head -c 50000
    echo '```'
    for k in 'Done when:' 'Duplicate check:'; do
      line=$(grep -m1 "^$k" "$TMP/qa-pr-log" | head -c 4000 | tr -d '`' || true)
      [ -n "$line" ] && printf '\n%s `%s`\n' "$k" "$(sed "s/^$k[[:space:]]*//" <<< "$line")"
    done
  } > "$TMP/qa-pr-body"
fi
printf '\n<!-- Opened by qa-pr-opener.yml from %s (body: %s). No label, no approval (P-277). Checks start on the lane'"'"'s next push. -->\n' "$SHA" "$src" >> "$TMP/qa-pr-body"

jq -n --arg t "${subject:0:256}" --arg h "$BRANCH" --arg b "$BASE" --rawfile body "$TMP/qa-pr-body" \
  '{title: $t, head: $h, base: $b, body: $body}' > "$TMP/qa-pr.json" || { echo "qa-pr-opener: could not build the request"; exit 1; }
if out=$(gh api -X POST "repos/$REPO/pulls" --input "$TMP/qa-pr.json" --jq '"#\(.number) \(.html_url)"' 2>&1); then
  echo "qa-pr-opener: opened $out"
else
  case "$out" in
    *"already exists"*) skip "a PR was opened meanwhile";;
    *"not permitted to create or approve pull requests"*)
      echo "::error title=qa-pr-opener::GitHub Actions may not create PRs in this repository (setting \"Allow GitHub Actions to create and approve pull requests\" is off, P3c): the founder's decision, or an App token. The Lead opens this PR by hand meanwhile."
      exit 1;;
  esac
  echo "qa-pr-opener: open failed: $out"; exit 1
fi
