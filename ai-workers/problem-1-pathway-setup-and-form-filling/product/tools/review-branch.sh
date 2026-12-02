#!/usr/bin/env bash
# A552 (founder, 1 Dec): a reviewer whose PR comments are refused commits its verdict on the branch review/<PR> instead.
# B194 extended (Lead 19, 2 Dec, founder A567 "labels never wait on a session"): queue-gate.sh and label-guard.sh read
# that branch as more PR comments. This prints a JSON array of comment-shaped objects (the shape both scripts read from
# the comments API): one per commit of the branch's own that ADDS "Reviewer:" lines (its patch's "+" lines; context and
# removed lines never count), body those lines, created_at when that commit first reached the branch (the oldest push,
# in GitHub's activity list, whose "after" is it or a newer commit of the branch: a re-push of an old tip, or a later
# record pushed on top, never makes a verdict newer; breaker M2 and R1 of A567), user.login that push's account, and
# author_association "COLLABORATOR" (a push needs write access) only when that account is the repository owner's or a
# login in REVIEWERS; any other pusher's object carries "NONE", so neither script counts it.
# The branch's own commits: walking back from the tip along single-parent commits, up to 10, stopping at a merge commit
# (main's "Merge pull request": the branch was cut from main), at HEAD_SHA or any commit of the PR (cut from it); a walk the
# cap stops blocks (breaker R2). So a later
# record on the branch (a breaker's) never hides an earlier "Changes requested" on it (breaker I1 of A567). A commit of
# the PR's own history that is walked can never name the PR's current head (a commit cannot name a descendant).
# Fails closed: when a walked text file with changes has no patch (GitHub omits large diffs; binary images and empty files have none and do not block), or with HEAD_SHA a line names the head (7+ hex)
# without being "Reviewer: Approve <the full head>", or a commit with lines has no push to date it, the answer is ONE line "Reviewer: no Approve from review/<PR> (...)": no
# SHA, so queue-gate.sh reads it as a verdict about the head that is not an Approve, and label-guard.sh finds no Approve
# (breaker M1; the line holds no SHA, or queue-gate.sh would read it as about another commit). No branch, a tip that is a merge commit or the head, no "Reviewer:" line, or the push not found → [].
# Env: GH_TOKEN, REPO (owner/name), PR; HEAD_SHA (the PR's current head); REVIEWERS (space-separated); API.
# Exit 0 with the array; 1 when GitHub could not be read (the callers then count no branch Approve). Test: check-queue-gate.sh.
set -uo pipefail
API="${API:-https://api.github.com}"; MAXC="${RB_MAX_COMMITS:-10}"
for v in GH_TOKEN REPO PR; do [ -n "${!v:-}" ] || { echo "review-branch: $v is not set" >&2; exit 1; }; done
[[ "$PR" =~ ^[1-9][0-9]{0,6}$ ]] || { echo "review-branch: PR is not a number" >&2; exit 1; }
HEAD_SHA=$(tr A-F a-f <<< "${HEAD_SHA:-}")
H=$(mktemp); trap 'rm -f "$H" "$H".*' EXIT; chmod 600 "$H"   # the token in a file, not on curl's command line (seen by ps)
printf 'Authorization: Bearer %s\nAccept: application/vnd.github+json\n' "$GH_TOKEN" > "$H"
api() { curl -sS --fail-with-body -H @"$H" "$@"; }
ref=$(api "$API/repos/$REPO/git/ref/heads/review/$PR" 2>/dev/null) || { echo '[]'; exit 0; }   # 404: no such branch
tip=$(jq -r 'if type == "object" and .object.type == "commit" then .object.sha else empty end' <<< "$ref" 2>/dev/null)
[[ "$tip" =~ ^[0-9a-f]{40}$ ]] || { echo '[]'; exit 0; }
# Review r2 of A567 (Important): the walk stops at any commit of the PR (its commit list, at most 250), not only at its
# head, so a branch cut from an older head never walks the builder's commits (their lines, their binary files).
prc=""; for pg in 1 2 3; do one=$(api "$API/repos/$REPO/pulls/$PR/commits?per_page=100&page=$pg") || { echo "review-branch: cannot read #$PR's commits" >&2; exit 1; }
  prc="$prc$(jq -r '.[]? | .sha // empty' <<< "$one")"$'\n'; [ "$(jq 'length' <<< "$one" 2>/dev/null)" = 100 ] || break; done
sha=$tip; n=0; block=""; chain=()   # chain: the branch's own commits, newest first; their lines in $H.<i>
while :; do
  [ "$sha" = "$HEAD_SHA" ] && break; grep -qxF "$sha" <<< "$prc" && break
  # breaker R2 of A567: a walk stopped by the cap, not by a merge commit or the head, may have missed a verdict: blocks
  [ "$n" -lt "$MAXC" ] || { block="its commits go back further than $MAXC"; break; }
  c=$(api "$API/repos/$REPO/commits/$sha") || { echo "review-branch: cannot read review/$PR's commit ${sha:0:9}" >&2; exit 1; }
  [ "$(jq '.parents | length' <<< "$c" 2>/dev/null)" = 1 ] || break   # a merge commit: main's history begins
  jq -e '[.files[]? | select(.patch == null and ((.changes // 1) > 0) and ((.filename // "") | test("\\.(png|jpe?g|gif|webp|pdf|zip)$"; "i") | not))] | length == 0' <<< "$c" >/dev/null 2>&1 || block="a commit on it has a file whose patch GitHub does not give"
  jq -r '.files[]? | .patch // empty' <<< "$c" | grep '^+' | grep -v '^+++' | cut -c2- | tr -d '*_`' | grep -iE '^[[:space:]]*reviewer:' > "$H.$n"
  chain+=("$sha")
  sha=$(jq -r '.parents[0].sha // empty' <<< "$c"); [[ "$sha" =~ ^[0-9a-f]{40}$ ]] || break; n=$((n + 1))
done
[ "${#chain[@]}" -gt 0 ] || { echo '[]'; exit 0; }
all=$(cat "$H".[0-9]* 2>/dev/null)
if [ -n "$HEAD_SHA" ] && [ -n "$all" ] && [ -z "$block" ]; then   # a line naming the head that is not its full Approve
  while IFS= read -r l; do
    for x in $(grep -oiE '\b[0-9a-f]{7,40}\b' <<< "$l" | tr A-F a-f; true); do case "$HEAD_SHA" in "$x"*)
      grep -qiE "^[[:space:]]*reviewer:[[:space:]]*approve[sd]?[[:space:]]+$HEAD_SHA\b" <<< "$l" || block="a line names the head without approving it";; esac; done
  done <<< "$all"
fi
[ -n "$all" ] || [ -n "$block" ] || { echo '[]'; exit 0; }
act=$(api "$API/repos/$REPO/activity?ref=refs/heads/review/$PR&per_page=100") || { echo "review-branch: cannot read who pushed review/$PR" >&2; exit 1; }
who=$(printf '%s\n' "${REPO%%/*}" ${REVIEWERS:-} | jq -Rn '[inputs | select(length > 0)]')
# breaker R1 of A567: each commit's lines are one comment, dated when that commit first reached the branch: the oldest push
# whose "after" is it or a newer commit of the chain (walked newest first, so a running minimum), by that push's account.
# A later record pushed on top never makes an older verdict newer. A commit with lines and no such push: blocks.
out='[]'; best=""; i=0
for c in "${chain[@]}"; do
  p=$(jq -c --arg t "$c" '[.[]? | select(.after == $t)] | sort_by(.timestamp // "") | first // empty' <<< "$act" 2>/dev/null)
  if [ -n "$p" ] && { [ -z "$best" ] || [[ "$(jq -r '.timestamp // ""' <<< "$p")" < "$(jq -r '.timestamp // ""' <<< "$best")" ]]; }; then best=$p; fi
  if [ -s "$H.$i" ] && [ -z "$block" ]; then
    [ -n "$best" ] || { block="who pushed one of its commits cannot be read"; break; }
    out=$(jq -c --argjson p "$best" --argjson who "$who" --rawfile b "$H.$i" --arg t "$c" --arg pr "$PR" \
      '[{user: {login: ($p.actor.login // "")}, created_at: ($p.timestamp // ""), body: ($b | rtrimstr("\n")), source: ("review/" + $pr + " at " + $t),
         author_association: (if (($p.actor.login // "") as $l | $who | index($l)) then "COLLABORATOR" else "NONE" end)}] + .' <<< "$out")
  fi; i=$((i + 1))
done
if [ -n "$block" ]; then   # one blocking line, by the tip's pusher, at the tip's oldest push (no SHA in it: see above)
  p=$(jq -c --arg t "$tip" '[.[]? | select(.after == $t)] | sort_by(.timestamp // "") | first // empty' <<< "$act" 2>/dev/null)
  [ -n "$p" ] || p='{}'
  out=$(jq -cn --argjson p "$p" --arg b "Reviewer: no Approve from review/$PR ($block)" --arg t "$tip" --arg pr "$PR" \
    '[{user: {login: ($p.actor.login // "")}, created_at: ($p.timestamp // "9999"), body: $b, source: ("review/" + $pr + " at " + $t), author_association: "COLLABORATOR"}]')
fi
echo "$out"
