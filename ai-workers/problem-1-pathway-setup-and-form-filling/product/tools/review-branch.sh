#!/usr/bin/env bash
# A552 (founder, 1 Dec): a reviewer whose PR comments are refused commits its verdict on the branch review/<PR> instead.
# B194 extended (Lead 19, 2 Dec, founder A567 "labels never wait on a session"): queue-gate.sh and label-guard.sh read
# that branch as one more PR comment. This prints a JSON array of comment-shaped objects (the shape both scripts read
# from the comments API): at most one, whose body is the "Reviewer:" lines the branch's own commits ADD (their patches'
# "+" lines; context and removed lines never count), oldest commit first, user.login the account that pushed the tip
# (GitHub's activity list), created_at the OLDEST push of that tip (a re-push of an old tip never makes its verdict newer:
# breaker M2 of A567), and author_association "COLLABORATOR" (a push needs write access) only when that account is the
# repository owner's or a login in REVIEWERS; any other pusher's object carries "NONE", so neither script counts it.
# The branch's own commits: walking back from the tip along single-parent commits, up to 10, stopping at a merge commit
# (main's "Merge pull request": the branch was cut from main) or at HEAD_SHA (the PR's head: cut from it). So a later
# record on the branch (a breaker's) never hides an earlier "Changes requested" on it (breaker I1 of A567). A commit of
# the PR's own history that is walked can never name the PR's current head (a commit cannot name a descendant).
# Fails closed: when a walked file has no patch (GitHub omits large ones), or with HEAD_SHA a line names the head (7+ hex)
# without being "Reviewer: Approve <the full head>", the body is ONE line "Reviewer: no Approve from review/<PR> (...)": no
# SHA, so queue-gate.sh reads it as a verdict about the head that is not an Approve, and label-guard.sh finds no Approve
# (breaker M1; the line holds no SHA, or queue-gate.sh would read it as about another commit). No branch, a tip that is a merge commit or the head, no "Reviewer:" line, or the push not found → [].
# Env: GH_TOKEN, REPO (owner/name), PR; HEAD_SHA (the PR's current head); REVIEWERS (space-separated); API.
# Exit 0 with the array; 1 when GitHub could not be read (the callers then count no branch Approve). Test: check-queue-gate.sh.
set -uo pipefail
API="${API:-https://api.github.com}"; MAXC="${RB_MAX_COMMITS:-10}"
for v in GH_TOKEN REPO PR; do [ -n "${!v:-}" ] || { echo "review-branch: $v is not set" >&2; exit 1; }; done
[[ "$PR" =~ ^[1-9][0-9]{0,6}$ ]] || { echo "review-branch: PR is not a number" >&2; exit 1; }
HEAD_SHA=$(tr A-F a-f <<< "${HEAD_SHA:-}")
H=$(mktemp); trap 'rm -f "$H"' EXIT; chmod 600 "$H"   # the token in a file, not on curl's command line (seen by ps)
printf 'Authorization: Bearer %s\nAccept: application/vnd.github+json\n' "$GH_TOKEN" > "$H"
api() { curl -sS --fail-with-body -H @"$H" "$@"; }
ref=$(api "$API/repos/$REPO/git/ref/heads/review/$PR" 2>/dev/null) || { echo '[]'; exit 0; }   # 404: no such branch
tip=$(jq -r 'if type == "object" and .object.type == "commit" then .object.sha else empty end' <<< "$ref" 2>/dev/null)
[[ "$tip" =~ ^[0-9a-f]{40}$ ]] || { echo '[]'; exit 0; }
sha=$tip; n=0; body=""; block=""
while [ "$n" -lt "$MAXC" ] && [ "$sha" != "$HEAD_SHA" ]; do
  c=$(api "$API/repos/$REPO/commits/$sha") || { echo "review-branch: cannot read review/$PR's commit ${sha:0:9}" >&2; exit 1; }
  [ "$(jq '.parents | length' <<< "$c" 2>/dev/null)" = 1 ] || break   # a merge commit: main's history begins
  jq -e '[.files[]? | select(.patch == null)] | length == 0' <<< "$c" >/dev/null 2>&1 || block="a commit on it has a file whose patch GitHub does not give"
  mine=$(jq -r '.files[]? | .patch // empty' <<< "$c" | grep '^+' | grep -v '^+++' | cut -c2- | tr -d '*_`' | grep -iE '^[[:space:]]*reviewer:'; true)
  [ -z "$mine" ] || body="$mine${body:+$'\n'}$body"   # walked newest first: older commits' lines go before
  sha=$(jq -r '.parents[0].sha // empty' <<< "$c"); [[ "$sha" =~ ^[0-9a-f]{40}$ ]] || break; n=$((n + 1))
done
if [ -n "$HEAD_SHA" ] && [ -n "$body" ] && [ -z "$block" ]; then   # a line naming the head that is not its full Approve
  while IFS= read -r l; do
    for x in $(grep -oiE '\b[0-9a-f]{7,40}\b' <<< "$l" | tr A-F a-f; true); do case "$HEAD_SHA" in "$x"*)
      grep -qiE "^[[:space:]]*reviewer:[[:space:]]*approve[sd]?[[:space:]]+$HEAD_SHA\b" <<< "$l" || block="a line names the head without approving it";; esac; done
  done <<< "$body"
fi
[ -z "$block" ] || body="Reviewer: no Approve from review/$PR ($block)"
[ -n "$body" ] || { echo '[]'; exit 0; }
act=$(api "$API/repos/$REPO/activity?ref=refs/heads/review/$PR&per_page=100") || { echo "review-branch: cannot read who pushed review/$PR" >&2; exit 1; }
push=$(jq -c --arg t "$tip" '[.[]? | select(.after == $t)] | sort_by(.timestamp // "") | first // empty' <<< "$act" 2>/dev/null)
[ -n "$push" ] || { echo '[]'; exit 0; }
who=$(printf '%s\n' "${REPO%%/*}" ${REVIEWERS:-} | jq -Rn '[inputs | select(length > 0)]')
jq -n --argjson p "$push" --argjson who "$who" --arg b "$body" --arg t "$tip" --arg pr "$PR" \
  '[{user: {login: ($p.actor.login // "")}, created_at: ($p.timestamp // ""), body: $b, source: ("review/" + $pr + " at " + $t),
     author_association: (if (($p.actor.login // "") as $l | $who | index($l)) then "COLLABORATOR" else "NONE" end)}]'
