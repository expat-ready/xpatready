#!/usr/bin/env bash
# A552 (founder, 1 Dec): a reviewer whose PR comments are refused commits its verdict on the branch review/<PR> instead.
# B194 extended (Lead 19, 2 Dec, founder A567 "labels never wait on a session"): queue-gate.sh and label-guard.sh read
# that branch as one more PR comment. This prints a JSON array of comment-shaped objects (the shape both scripts read
# from the comments API): at most one, for the newest commit (the tip) of review/<PR>, whose body is the "Reviewer:" lines
# that commit ADDS (its patch's "+" lines; context and removed lines never count), user.login the account that pushed
# that tip (GitHub's activity list: the push whose "after" is the tip), created_at that push's time, and
# author_association "COLLABORATOR" (a push needs write access) only when that account is the repository owner's or a
# login in REVIEWERS; any other pusher's object carries "NONE", so neither script counts it. No branch, a tip with no
# "Reviewer:" line, a patch GitHub does not give (a large file), or a push not found → [] (fails closed: no Approve).
# Only the tip commit counts: a review/<PR> branch is cut from the PR's head or from main, so older commits on it are the
# PR's or main's own and could hold any text. Same trust as a comment: the account must be one whose comments would count.
# Env: GH_TOKEN, REPO (owner/name), PR; REVIEWERS (space-separated); API (default https://api.github.com).
# Exit 0 with the array; 1 when GitHub could not be read (the callers then count no branch Approve). Test: check-queue-gate.sh.
set -uo pipefail
API="${API:-https://api.github.com}"
for v in GH_TOKEN REPO PR; do [ -n "${!v:-}" ] || { echo "review-branch: $v is not set" >&2; exit 1; }; done
[[ "$PR" =~ ^[1-9][0-9]{0,6}$ ]] || { echo "review-branch: PR is not a number" >&2; exit 1; }
H=$(mktemp); trap 'rm -f "$H"' EXIT; chmod 600 "$H"   # the token in a file, not on curl's command line (seen by ps)
printf 'Authorization: Bearer %s\nAccept: application/vnd.github+json\n' "$GH_TOKEN" > "$H"
api() { curl -sS --fail-with-body -H @"$H" "$@"; }
ref=$(api "$API/repos/$REPO/git/ref/heads/review/$PR" 2>/dev/null) || { echo '[]'; exit 0; }   # 404: no such branch
tip=$(jq -r 'if type == "object" and .object.type == "commit" then .object.sha else empty end' <<< "$ref" 2>/dev/null)
[[ "$tip" =~ ^[0-9a-f]{40}$ ]] || { echo '[]'; exit 0; }
c=$(api "$API/repos/$REPO/commits/$tip") || { echo "review-branch: cannot read review/$PR's tip ${tip:0:9}" >&2; exit 1; }
# A merge commit at the tip (main's "Merge pull request", when review/<PR> was cut from main and pushed before the verdict)
# adds other PRs' records, which can quote "Reviewer: Approve <sha>": only a tip with one parent counts (review of A567, nit 2).
[ "$(jq '.parents | length' <<< "$c" 2>/dev/null)" = 1 ] || { echo '[]'; exit 0; }
body=$(jq -r '.files[]? | .patch // empty' <<< "$c" | grep '^+' | grep -v '^+++' | cut -c2- | tr -d '*_`' | grep -iE '^[[:space:]]*reviewer:'; true)
[ -n "$body" ] || { echo '[]'; exit 0; }
act=$(api "$API/repos/$REPO/activity?ref=refs/heads/review/$PR&per_page=100") || { echo "review-branch: cannot read who pushed review/$PR" >&2; exit 1; }
push=$(jq -c --arg t "$tip" '[.[]? | select(.after == $t)] | first // empty' <<< "$act" 2>/dev/null)
[ -n "$push" ] || { echo '[]'; exit 0; }
who=$(printf '%s\n' "${REPO%%/*}" ${REVIEWERS:-} | jq -Rn '[inputs | select(length > 0)]')
jq -n --argjson p "$push" --argjson who "$who" --arg b "$body" --arg t "$tip" --arg pr "$PR" \
  '[{user: {login: ($p.actor.login // "")}, created_at: ($p.timestamp // ""), body: $b, source: ("review/" + $pr + " at " + $t),
     author_association: (if (($p.actor.login // "") as $l | $who | index($l)) then "COLLABORATOR" else "NONE" end)}]'
