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
# Fails closed: when a walked file with changes has no patch (GitHub omits large diffs; binary and empty files show 0 changes and do not block),
# a merge on the branch that is not main's, a commit listing 300 files, a full page of 100 pushes, or with HEAD_SHA a line names the head (7+ hex)
# without being "Reviewer: Approve <the full head>", or a commit with lines has no push to date it, the answer is ONE line "Reviewer: no Approve from review/<PR> (...)": no
# SHA, so queue-gate.sh reads it as a verdict about the head that is not an Approve, and label-guard.sh finds no Approve
# (breaker M1; the line holds no SHA, or queue-gate.sh would read it as about another commit). No branch, a tip that is a merge commit or the head, no "Reviewer:" line, or the push not found → [].
# A block stays while its cause is on the branch (more than 10 commits, 100 pushes, a merge that is not main's): the way
# out is to delete review/<PR> and cut it again from the PR's head or main with the verdict (a new branch, not a force-push).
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
# Only GitHub's 404 means "no such branch" ([]); any other failed read (rate limit, 5xx, network) exits 1, so a branch's
# "Changes requested" is never hidden by an error (fresh review of A568, I1): queue-gate.sh then refuses and retries.
if ! ref=$(api "$API/repos/$REPO/git/ref/heads/review/$PR" 2>/dev/null); then
  [ "$(jq -r '.message? // empty' <<< "$ref" 2>/dev/null)" = "Not Found" ] && { echo '[]'; exit 0; }
  echo "review-branch: cannot read review/$PR" >&2; exit 1; fi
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
  if [ "$(jq '.parents | length' <<< "$c" 2>/dev/null)" != 1 ]; then
    # A merge commit stops the walk only when it is main's own (main's history begins). A merge made on the branch
    # (git merge origin/main on review/<PR>) would hide the verdicts behind it: it blocks (breaker R4/R5 of A567).
    cmp=$(api "$API/repos/$REPO/compare/$sha...main?per_page=1") || { echo "review-branch: cannot compare ${sha:0:9} with main" >&2; exit 1; }
    case "$(jq -r '.status // ""' <<< "$cmp")" in identical|ahead) ;; *) block="a merge on it is not main's";; esac
    break
  fi
  # GitHub lists at most 300 files of a commit: one with 300 may hide more (breaker of A567, round 3)
  [ "$(jq '.files | length' <<< "$c" 2>/dev/null)" -lt 300 ] 2>/dev/null || block="a commit on it lists 300 files or more"
  jq -e '[.files[]? | select(.patch == null and ((.changes // 1) > 0))] | length == 0' <<< "$c" >/dev/null 2>&1 || block="a commit on it has a file whose patch GitHub does not give"
  jq -r '.files[]? | .patch // empty' <<< "$c" | grep '^+' | grep -v '^+++' | cut -c2- | tr -d '*_`' | grep -iE '^[[:space:]]*reviewer:' > "$H.$n"
  chain+=("$sha")
  sha=$(jq -r '.parents[0].sha // empty' <<< "$c"); [[ "$sha" =~ ^[0-9a-f]{40}$ ]] || break; n=$((n + 1))
done
[ "${#chain[@]}" -gt 0 ] || [ -n "$block" ] || { echo '[]'; exit 0; }   # a merge tip not main's still blocks (R4)
all=$(cat "$H".[0-9]* 2>/dev/null)
if [ -n "$HEAD_SHA" ] && [ -n "$all" ] && [ -z "$block" ]; then   # a line naming the head that is not its full Approve
  while IFS= read -r l; do
    for x in $(grep -oiE '\b[0-9a-f]{7,40}\b' <<< "$l" | tr A-F a-f; true); do case "$HEAD_SHA" in "$x"*)
      grep -qiE "^[[:space:]]*reviewer:[[:space:]]*approve[sd]?[[:space:]]+$HEAD_SHA\b" <<< "$l" || block="a line names the head without approving it";; esac; done
  done <<< "$all"
fi
[ -n "$all" ] || [ -n "$block" ] || { echo '[]'; exit 0; }
act=$(api "$API/repos/$REPO/activity?ref=refs/heads/review/$PR&per_page=100") || { echo "review-branch: cannot read who pushed review/$PR" >&2; exit 1; }
# A full page (100 pushes) may have left a commit's first push off it, dating it later than it is: blocks (review r3 nit 2)
[ "$(jq 'length' <<< "$act" 2>/dev/null)" -lt 100 ] 2>/dev/null || block="${block:-its pushes fill a page of 100}"
who=$(printf '%s\n' "${REPO%%/*}" ${REVIEWERS:-} | jq -Rn '[inputs | select(length > 0)]')
# breaker R1 of A567: each commit's lines are one comment, dated when that commit first reached the branch: the oldest push
# whose "after" is it or a newer commit of the chain (walked newest first, so a running minimum), by that push's account.
# A later record pushed on top never makes an older verdict newer. A commit with lines and no such push: blocks.
out='[]'; best=""; i=0
for c in ${chain[@]+"${chain[@]}"}; do   # bash 3.2 (the gate's Mac runner) aborts on an empty "${chain[@]}" under set -u (fresh review I2)
  p=$(jq -c --arg t "$c" '[.[]? | select(.after == $t)] | sort_by(.timestamp // "") | first // empty' <<< "$act" 2>/dev/null)
  if [ -n "$p" ] && { [ -z "$best" ] || [[ "$(jq -r '.timestamp // ""' <<< "$p")" < "$(jq -r '.timestamp // ""' <<< "$best")" ]]; }; then best=$p; fi
  if [ -s "$H.$i" ] && [ -z "$block" ]; then
    [ -n "$best" ] || { block="who pushed one of its commits cannot be read"; break; }
    out=$(jq -c --argjson p "$best" --argjson who "$who" --arg b "$(cat "$H.$i")" --arg t "$c" --arg pr "$PR" \
      '[{user: {login: ($p.actor.login // "")}, created_at: ($p.timestamp // ""), body: $b, source: ("review/" + $pr + " at " + $t),
         author_association: (if (($p.actor.login // "") as $l | $who | index($l)) then "COLLABORATOR" else "NONE" end)}] + .' <<< "$out")
  fi; i=$((i + 1))
done
if [ -n "$block" ]; then   # one blocking line, at the tip's oldest push (no SHA in it: see above), credited to the
  # repository owner's account so queue-gate.sh always counts it, whoever pushed the tip (review r3 nit 1): a block never
  # disappears because an account outside REVIEWERS pushed. It holds no Approve, so it can only ever refuse.
  p=$(jq -c --arg t "$tip" '[.[]? | select(.after == $t)] | sort_by(.timestamp // "") | first // empty' <<< "$act" 2>/dev/null)
  [ -n "$p" ] || p='{}'
  out=$(jq -cn --argjson p "$p" --arg o "${REPO%%/*}" --arg b "Reviewer: no Approve from review/$PR ($block)" --arg t "$tip" --arg pr "$PR" \
    '[{user: {login: $o}, created_at: ($p.timestamp // "9999"), body: $b, source: ("review/" + $pr + " at " + $t), author_association: "COLLABORATOR"}]')
fi
echo "$out"
