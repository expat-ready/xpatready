#!/usr/bin/env bash
# pr-gate.sh — the Lead's five fixed PR steps on expat-ready/xpatready (founder A561, 2 Dec 2026, P-387).
# The founder allows ONLY this script in .claude/settings.local.json:
#   "Bash(bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/pr-gate.sh:*)"
# so the Lead session can do exactly these steps and nothing else:
#   ready   <PR>          mark a draft PR ready for review  (only with a reviewer Approve on its current head)
#   label   <PR>          add `review: approved`            (only with a reviewer Approve on its current head)
#   unlabel <PR>          remove `review: approved`
#   title   <PR> <text>   set the PR title
#   body    <PR> <file>   set the PR body from a file in this repository
# No merge, no other label, no other repository, no force. The Approve test: a PR comment line that is exactly
# "Reviewer: Approve <full 40-hex head sha>" at the start of a line, for the PR's CURRENT head (A552 citations count:
# the Lead posts that line when citing review/<PR>; with one GitHub login the script cannot tell a reviewer's line from
# the Lead's citation, so the safeguard is process: the Lead cites only from a review/<PR> commit). All comment pages
# are read; label-guard strips the label if the head moves after it is added. Exit 0 done; 2 bad usage; 3 refused (no Approve on head); 4 GitHub error.
# Self-test without network: PR_GATE_SELFTEST=1 bash pr-gate.sh  (checks the Approve matcher only).
set -euo pipefail
REPO="expat-ready/xpatready"
API="https://api.github.com/repos/$REPO"
LABEL="review: approved"

approve_on_head() {   # stdin: comment bodies (JSON array); $1: head sha. Prints 1 when an exact line exists.
  jq -r --arg h "$1" '[.[] | (.body // "") | split("\n")[] | select(test("^Reviewer: Approve " + $h + "\\s*$"))] | length > 0 | if . then 1 else 0 end'
}

if [ "${PR_GATE_SELFTEST:-}" = 1 ]; then
  H=0123456789abcdef0123456789abcdef01234567
  ok() { [ "$(printf '%s' "$1" | approve_on_head "$H")" = "$2" ] && echo "PASS  $3" || { echo "FAIL  $3"; exit 1; }; }
  ok "[{\"body\":\"Reviewer: Approve $H\"}]" 1 "exact line on head"
  ok "[{\"body\":\"x\\nReviewer: Approve $H\\n\"}]" 1 "line inside a longer comment"
  ok "[{\"body\":\"Reviewer: Approve ${H:0:9}\"}]" 0 "short sha refused"
  ok "[{\"body\":\"Reviewer: Approve fedcba9876543210fedcba9876543210fedcba98\"}]" 0 "other head refused"
  ok "[{\"body\":\"Lead: Reviewer: Approve $H\"}]" 0 "not at line start refused"
  ok "[{\"body\":\"Reviewer: Changes $H\"}]" 0 "Changes refused"
  ok "[]" 0 "no comments refused"
  ok "[{\"body\":\"Reviewer: Approve ${H}0\"}]" 0 "41-char sha refused"
  ok "[{\"body\":\"Reviewer: Approve $H ok\"}]" 0 "trailing text refused"
  ok "[{\"body\":\"Reviewer: Approve $(tr a-f A-F <<<"$H")\"}]" 0 "uppercase sha refused"
  ok "[{\"body\":\"Reviewer: Approve $H\\r\"}]" 1 "CRLF line accepted"
  ok "[{\"body\":null},{\"body\":\"Reviewer: Approve $H\"}]" 1 "null body skipped"
  echo "PASS  pr-gate self-test: 12 cases"; exit 0
fi

usage() { echo "usage: pr-gate.sh ready|label|unlabel <PR> | title <PR> <text> | body <PR> <file>" >&2; exit 2; }
[ $# -ge 2 ] || usage
CMD=$1; PR=$2
[[ "$PR" =~ ^[0-9]+$ ]] || usage
TOKEN=$(gh auth token 2>/dev/null) || { echo "pr-gate: no gh token" >&2; exit 4; }
call() { curl -q -sS --fail-with-body -H @<(printf 'Authorization: Bearer %s\n' "$TOKEN") -H "Accept: application/vnd.github+json" "$@"; }

pr_json=$(call "$API/pulls/$PR") || { echo "pr-gate: cannot read PR $PR" >&2; exit 4; }
HEAD=$(jq -r .head.sha <<<"$pr_json")
[[ "$HEAD" =~ ^[0-9a-f]{40}$ ]] || { echo "pr-gate: PR $PR has no readable head sha" >&2; exit 4; }
all_comments() {   # every comment, all pages (100 a page), as one JSON array
  local page=1 out='[]' chunk
  while :; do
    chunk=$(call "$API/issues/$PR/comments?per_page=100&page=$page") || return 1
    out=$(jq -s '.[0] + .[1]' <(printf '%s' "$out") <(printf '%s' "$chunk"))
    [ "$(jq length <<<"$chunk")" -lt 100 ] && break
    page=$((page + 1))
  done
  printf '%s' "$out"
}
need_approve() {
  local found
  found=$(all_comments | approve_on_head "$HEAD") || exit 4
  [ "$found" = 1 ] || { echo "pr-gate: refused, no 'Reviewer: Approve $HEAD' line on PR $PR's head" >&2; exit 3; }
}

case "$CMD" in
  ready)
    [ $# -eq 2 ] || usage; need_approve
    NODE=$(jq -r .node_id <<<"$pr_json")
    call -X POST https://api.github.com/graphql \
      -d "$(jq -n --arg id "$NODE" '{query:"mutation($id:ID!){markPullRequestReadyForReview(input:{pullRequestId:$id}){pullRequest{isDraft}}}",variables:{id:$id}}')" \
      | jq -e '.errors == null and .data.markPullRequestReadyForReview.pullRequest.isDraft == false' >/dev/null || { echo "pr-gate: ready failed on PR $PR" >&2; exit 4; }
    echo "pr-gate: PR $PR ready for review (head $HEAD)";;
  label)
    [ $# -eq 2 ] || usage; need_approve
    call -X POST "$API/issues/$PR/labels" -d "$(jq -n --arg l "$LABEL" '{labels:[$l]}')" >/dev/null || exit 4
    echo "pr-gate: PR $PR labelled '$LABEL' (head $HEAD)";;
  unlabel)
    [ $# -eq 2 ] || usage
    code=$(curl -q -sS -o /dev/null -w '%{http_code}' -X DELETE -H @<(printf 'Authorization: Bearer %s\n' "$TOKEN") "$API/issues/$PR/labels/review:%20approved")
    case "$code" in 200|404) ;; *) echo "pr-gate: unlabel failed (HTTP $code)" >&2; exit 4;; esac
    echo "pr-gate: PR $PR '$LABEL' removed";;
  title)
    [ $# -eq 3 ] || usage
    call -X PATCH "$API/pulls/$PR" -d "$(jq -n --arg t "$3" '{title:$t}')" >/dev/null || exit 4
    echo "pr-gate: PR $PR title set";;
  body)
    [ $# -eq 3 ] && [ -f "$3" ] || usage
    top=$(git rev-parse --show-toplevel); real=$(realpath "$3")
    case "$real" in "$top/"*) ;; *) echo "pr-gate: body file must be inside this repository" >&2; exit 2;; esac
    git -C "$top" ls-files --error-unmatch -- "${real#"$top/"}" >/dev/null 2>&1 || { echo "pr-gate: body file must be tracked by git" >&2; exit 2; }
    call -X PATCH "$API/pulls/$PR" -d "$(jq -Rs '{body:.}' "$3")" >/dev/null || exit 4
    echo "pr-gate: PR $PR body set from $3";;
  *) usage;;
esac
