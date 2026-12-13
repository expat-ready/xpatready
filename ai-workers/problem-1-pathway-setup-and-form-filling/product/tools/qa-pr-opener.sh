#!/usr/bin/env bash
# qa PR opener (lab rows QA-PR / LAB-QAPR-2; founder A512, A536 / P-888, A541: lanes open their own PRs). A cloud qa
# lane's gh writes are refused, so its proof sat on a branch until the Lead opened the PR by hand (R1.55, #4423).
# Run by .github/workflows/qa-pr-opener.yml (workflow_run, so MAIN's copy of that file and of this script) after
# qa-pr-trigger.yml ran for a push to claude/**; the pushed branch is read only through git at $SHA. Opens the PR with
# the qa PR opener App's token when ALL hold, else says why not and exits 0:
#   1. the newest commit's subject starts with "qa:" and has words after it;
#   2. every file the branch changes against origin/main (three-dot, renames split into delete + add) is a regular
#      file under product/qa/, product/state/ or prototype/studio/tests/ (journeys, checks): no app code, no tools,
#      no workflows, no symlinks or submodules;
#   3. the branch has no open PR, no PR someone closed without merging (their call stands), and no merged PR of this
#      very commit (a squash merge, then a re-run);
#   4. the branch still points at that commit when the PR is opened (else its current head is judged instead, OPENER-MOVED-ON; without this, a
#      push of app code with another subject before this run would ride into the PR).
# Title = that subject (cut to 256 characters). Body = product/qa/pr-body/<branch-slug>.md at the commit (slug: branch
# minus "claude/", "/" -> "-") if present, text and under 60 KB; else the branch's commit messages (in a text block) plus
# the "Done when:" and "Duplicate check:" lines of their bodies (their text in inline code), so no @-mention notifies
# anyone and no "closes #n" closes anything. The body file is the lane's own words, used as written.
# Builder lanes (3 Dec 2026: a cloud builder's PR call is refused too; a desk opened ten by hand). When rule 1 or 2
# does not hold (any other subject, app code, tools), the same run opens a DRAFT PR, when and only when the commit holds
# the branch's own body file, product/qa/reviews/<branch, "/" -> "-">.pr-body.md (claude/runtime-x ->
# claude-runtime-x.pr-body.md): a regular text file, not empty, under 60 KB. No such file: no PR, said why (nothing is
# built from commit messages here; one at the repo-root qa/reviews/ instead is named in the skip line, never used). Rules 3 and 4 hold as for qa. Title = the first "Title: <words>" line of the
# file's header, where the header is blank lines, one-line HTML comments (<!-- ... --> on one line) and at most one
# "# " heading; the search stops at the first other line (a comment left open on its line is such a line). Found: the
# body is everything after the Title line, less one blank line; the header lines above it are dropped. Not found:
# title = the newest commit's subject, body = the whole file. Title cut to 256 characters.
# Body = the lane's own words, as written. A draft: no full check and no paid review starts until
# someone marks it ready. P-915 (founder, 5 Dec): when every file of such a branch is a record (under product/, never
# product/tools/, a .md, image, .txt or .html) or a qa path of rule 2, the PR opens ready instead of as a draft. Nothing of the branch is run: its file is read as data, through git at $SHA.
# After the PR is opened (qa or draft) the tip is read once more: a push that landed between rule 4's read and the
# create call would ride in unjudged, so the PR just opened is closed, with a marker line in its body; rule 3 does not
# count a PR carrying that marker as "someone closed it", so the later push's run can open its own.
# It never labels and never approves (P-277: reviewer line, then label). An App token's PR starts the PR's checks.
# P-917 (founder, 5 Dec): a builder DRAFT opened here is marked ready by ready-opener.sh (ready-opener.yml) once the
# reviewer's Approve names its exact head, no file is a gate file, and a Lead-read path has the Lead's read on that head.
#   REPO=owner/name BRANCH=claude/x SHA=<sha> [BASE=main] GH_TOKEN=<token> bash product/tools/qa-pr-opener.sh
# Needs git (a checkout with origin/<BASE> and $SHA fetched), gh, jq. It never prints the token. Tested by
# check-qa-pr-opener.sh. US$0.
set -u
: "${REPO:?REPO}" "${BRANCH:?BRANCH}" "${SHA:?SHA}"
BASE="${BASE:-main}"
P="ai-workers/problem-1-pathway-setup-and-form-filling"
TMP="${RUNNER_TEMP:-${TMPDIR:-/tmp}}"
skip() { echo "qa-pr-opener: no PR — $*"; exit 0; }
# OPENER-MOVED-ON (13 Dec): when the branch moved on from $SHA, judge its current head here, never trust "the newer push
# has its own run": qa-pr-trigger.yml's push paths filter compares a push with the one before, so a later push that
# touches no qa path (a tools or app-code commit after the body file) starts no run, and the branch never got a PR
# (claude/mergify-bug-priority, run 49134822247). Main's copy of this script ($0) runs again on the tip with every rule;
# the tip is fetched as data if this run's checkout predates it (the repository is public: no credentials). At most 3.
rejudge() {
  local n=${OPENER_REJUDGE:-0}
  [ "$n" -lt 3 ] || skip "$1; the branch moved on 3 times during this run, so the newest push's run, or the Lead, opens it"
  echo "qa-pr-opener: $1; judging the branch's current head $tip (OPENER-MOVED-ON)"
  git cat-file -e "$tip^{commit}" 2>/dev/null || git fetch -q --no-tags --filter=blob:none origin "$tip" 2>/dev/null \
    || { echo "qa-pr-opener: could not fetch the branch's current head $tip"; exit 1; }   # red, never a silent skip
  exec env OPENER_REJUDGE=$((n + 1)) SHA="$tip" bash "$0"
}

case "$BRANCH" in claude/*) ;; *) skip "branch $BRANCH is not claude/**";; esac
[[ "$SHA" =~ ^[0-9a-f]{40}$ ]] || { echo "qa-pr-opener: SHA is not a full commit id"; exit 1; }
# force-pushed or deleted before this run fetched: the newer push has its own run, and a deleted branch needs no PR
git cat-file -e "$SHA^{commit}" 2>/dev/null || skip "commit $SHA is no longer on the branch (force-pushed or deleted)"
subject=$(git log -1 --format=%s "$SHA") || { echo "qa-pr-opener: commit $SHA not readable"; exit 1; }
notqa=""   # why this is not a qa PR; then only the builder rule (a draft from the branch's body file) can open one
notrec="" # why the branch is not records or qa only (P-915: such a builder branch opens ready, not as a draft)
case "$subject" in qa:*[![:space:]]*) ;; *) notqa="newest commit subject does not start with 'qa:' and a summary ($subject)";; esac

git rev-parse -q --verify "origin/$BASE^{commit}" >/dev/null || { echo "qa-pr-opener: origin/$BASE not fetched"; exit 1; }
git diff --raw --no-renames -z "origin/$BASE...$SHA" > "$TMP/qa-pr-diff" || { echo "qa-pr-opener: diff against origin/$BASE failed"; exit 1; }
[ -s "$TMP/qa-pr-diff" ] || skip "the branch changes nothing against $BASE"
# --raw -z: ":<old mode> <new mode> <old sha> <new sha> <status>" NUL "<path>" NUL, per file
while IFS= read -r -d '' meta && IFS= read -r -d '' f; do
  read -r om nm _ <<< "${meta#:}"
  [ -z "$notqa" ] || [ -z "$notrec" ] || break
  case "$om $nm" in *120000*|*160000*) [ -n "$notqa" ] || notqa="a symlink or submodule: $f"; [ -n "$notrec" ] || notrec="a symlink or submodule: $f";; esac
  case "$f" in
    "$P/product/qa/"*|"$P/product/state/"*|"$P/prototype/studio/tests/"*) ;;
    *) [ -n "$notqa" ] || notqa="touches a path outside qa records and tests: $f";;
  esac
  # P-915: records (records-only.sh's definition: under product/, never product/tools/, a .md, image, .txt or .html)
  # or the qa paths above. Anything else (app code, tools, workflows, settings) keeps the builder PR a draft.
  case "$f" in
    "$P/product/qa/"*|"$P/product/state/"*|"$P/prototype/studio/tests/"*) ;;
    "$P/product/tools/"*) [ -n "$notrec" ] || notrec="a tools file: $f";;
    "$P/product/"*.md|"$P/product/"*.png|"$P/product/"*.jpg|"$P/product/"*.jpeg|"$P/product/"*.gif|"$P/product/"*.webp|"$P/product/"*.svg|"$P/product/"*.txt|"$P/product/"*.html) ;;
    *) [ -n "$notrec" ] || notrec="app code or a pipeline file: $f";;
  esac
done < "$TMP/qa-pr-diff"

draft=false; title=$subject
if [ -n "$notqa" ]; then   # the builder rule
  bfile="$P/product/qa/reviews/${BRANCH//\//-}.pr-body.md"
  case "$(git ls-tree "$SHA" -- "$bfile" 2>/dev/null)" in
    "100644 blob "*|"100755 blob "*) ;;
    *) # OPENER-ROOT-BODY (8 Dec): three lanes wrote it at the repo-root qa/reviews/; say where it belongs, open nothing
       rfile="qa/reviews/${BRANCH//\//-}.pr-body.md"
       git cat-file -e "$SHA:$rfile" 2>/dev/null && skip "body file is at $rfile; move it to $bfile"
       skip "$notqa; and not a builder draft: no body file $bfile at the commit";;
  esac
  git show "$SHA:$bfile" > "$TMP/qa-pr-bfile" || { echo "qa-pr-opener: $bfile could not be read (blob fetch)"; exit 1; }
  tr -d '\000' < "$TMP/qa-pr-bfile" | cmp -s - "$TMP/qa-pr-bfile" || skip "$notqa; and not a builder draft: $bfile is not text"
  [ "$(wc -c < "$TMP/qa-pr-bfile")" -le 60000 ] || skip "$notqa; and not a builder draft: $bfile is over 60 KB"
  # the Title line's number, or nothing: only blank lines, one-line HTML comments and one "# " heading may precede it
  tl=$(awk '{ sub(/\r$/, "") }
    /^[[:space:]]*$/ { next }
    /^<!--.*-->[[:space:]]*$/ { next }
    !h && /^# / { h = 1; next }
    /^Title:[[:space:]]*[^[:space:]]/ { print NR }
    { exit }' "$TMP/qa-pr-bfile")
  if [ -n "$tl" ]; then
    title=$(awk -v n="$tl" 'NR == n { sub(/\r$/, ""); sub(/^Title:[[:space:]]*/, ""); sub(/[[:space:]]+$/, ""); print; exit }' "$TMP/qa-pr-bfile")
    awk -v n="$tl" 'NR <= n {next} NR == n + 1 && $0 ~ /^[[:space:]]*$/ {next} {print}' "$TMP/qa-pr-bfile" > "$TMP/qa-pr-bfile.rest" && mv "$TMP/qa-pr-bfile.rest" "$TMP/qa-pr-bfile"
  fi
  grep -q '[^[:space:]]' "$TMP/qa-pr-bfile" || skip "$notqa; and not a builder draft: $bfile is empty"
  [ -n "$title" ] || skip "not a builder draft: no title (no 'Title:' line in $bfile and an empty commit subject)"
  draft=true
  # P-915 (founder, 5 Dec, "Yes, records and qa only"): a branch of records and qa paths only opens ready, so its checks
  # run and, green with Claude Approvals, it joins the records or verdicts queue by itself; app code stays a draft.
  [ -n "$notrec" ] || draft=false
fi

owner=${REPO%%/*}
MOVED='qa-pr-opener: closed by the opener, the branch moved on'   # in the body of a PR this script closed itself
prs=$(gh api -X GET "repos/$REPO/pulls" -f state=all -f head="$owner:$BRANCH" -f per_page=100 \
  --jq '[.[] | select(.state == "open" or (.merged_at == null and ((.body // "") | contains("'"$MOVED"'") | not)) or .head.sha == "'"$SHA"'") | "#\(.number) \(.state)"] | join(", ")') \
  || { echo "qa-pr-opener: could not list PRs for $BRANCH"; exit 1; }
[ -z "$prs" ] || skip "the branch already has a PR ($prs)"

slug=${BRANCH#claude/}; slug=${slug//\//-}
bodyfile="$P/product/qa/pr-body/$slug.md"
: > "$TMP/qa-pr-body"
if [ "$draft" = true ]; then bodyfile=$bfile; cp "$TMP/qa-pr-bfile" "$TMP/qa-pr-body" || { echo "qa-pr-opener: could not copy the body"; exit 1; }
elif git cat-file -e "$SHA:$bodyfile" 2>/dev/null; then
  git show "$SHA:$bodyfile" > "$TMP/qa-pr-body" || { echo "qa-pr-opener: $bodyfile could not be read (blob fetch); using the commit messages"; : > "$TMP/qa-pr-body"; }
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
note=""; [ "$draft" = true ] && note=" A draft, for a builder lane's branch."
[ "$draft" = false ] && [ -n "$notqa" ] && note=" Opened ready: records and qa paths only (P-915)."
printf '\n<!-- Opened by qa-pr-opener.yml from %s (body: %s). No label, no approval (P-277).%s -->\n' "$SHA" "$src" "$note" >> "$TMP/qa-pr-body"

ref=$(jq -rn --arg b "$BRANCH" '$b | split("/") | map(@uri) | join("/")')
if ! tip=$(gh api "repos/$REPO/git/ref/heads/$ref" --jq .object.sha 2>"$TMP/qa-pr-tip.err"); then
  grep -q 'HTTP 404' "$TMP/qa-pr-tip.err" && skip "the branch is gone; nothing to open"
  echo "qa-pr-opener: could not read the branch's tip: $(head -c 300 "$TMP/qa-pr-tip.err")"; exit 1   # red, never a silent skip
fi
[ "$tip" = "$SHA" ] || rejudge "the branch has moved on from $SHA (now $tip)"

jq -n --arg t "${title:0:256}" --arg h "$BRANCH" --arg b "$BASE" --rawfile body "$TMP/qa-pr-body" --argjson draft "$draft" \
  '{title: $t, head: $h, base: $b, body: $body} + (if $draft then {draft: true} else {} end)' > "$TMP/qa-pr.json" || { echo "qa-pr-opener: could not build the request"; exit 1; }
if out=$(gh api -X POST "repos/$REPO/pulls" --input "$TMP/qa-pr.json" --jq '"#\(.number) \(.html_url)"' 2>&1); then
  echo "qa-pr-opener: opened $out"
  # a push between the tip read above and the create call: the PR now shows commits this run never judged
  num=${out%% *}; num=${num#\#}
  [[ "$num" =~ ^[0-9]+$ ]] || { echo "qa-pr-opener: opened, but the answer names no PR number ($out); the tip was not re-checked"; exit 1; }
  if ! tip=$(gh api "repos/$REPO/git/ref/heads/$ref" --jq .object.sha 2>"$TMP/qa-pr-tip.err"); then
    grep -q 'HTTP 404' "$TMP/qa-pr-tip.err" && { echo "qa-pr-opener: the branch was deleted after #$num was opened; GitHub closes it"; exit 0; }
    echo "qa-pr-opener: #$num is open, but the branch's tip could not be re-read: $(head -c 300 "$TMP/qa-pr-tip.err")"; exit 1
  fi
  if [ "$tip" != "$SHA" ]; then
    printf '\n<!-- %s (from %s to %s). -->\n' "$MOVED" "$SHA" "$tip" >> "$TMP/qa-pr-body"
    jq -n --rawfile body "$TMP/qa-pr-body" '{state: "closed", body: $body}' > "$TMP/qa-pr-close.json"
    if err=$(gh api -X PATCH "repos/$REPO/pulls/$num" --input "$TMP/qa-pr-close.json" --jq .state 2>&1); then
      echo "qa-pr-opener: closed #$num again — the branch moved on from $SHA (now $tip) while it was being opened"
      rejudge "the branch moved on while #$num was being opened"
    fi
    echo "::error title=qa-pr-opener::#$num was opened at $SHA but the branch moved on to $tip, and closing it failed: close it by hand. ${err:0:300}"; exit 1
  fi
else
  case "$out" in
    *"already exists"*) skip "a PR was opened meanwhile";;
    *"Resource not accessible by integration"*|*"not permitted to create"*|*"HTTP 401"*|*"HTTP 403"*)
      echo "::error title=qa-pr-opener::GitHub refused the qa PR opener App (pull requests: write on this repository, its key in QA_PR_APP_PRIVATE_KEY, its id in QA_PR_APP_ID): the Lead opens this PR by hand until the App is fixed."
      exit 1;;
  esac
  echo "qa-pr-opener: open failed: $out"; exit 1
fi
