#!/usr/bin/env bash
# The Lead's after-reads owed (P-823, founder 25 Nov ~08:1x IST: "the Lead reads afterwards: every money PR within the
# hour, others 1 in 3"). queue-gate.sh labels a read-after PR (money, an additive migration, a public route) by itself and
# puts "after-read: money" or, when drawn (its number mod 3 is 0), "after-read: other" on it with the line
# "Lead after-read owed: <kinds> #<n> <head>". This lists those PRs that have no "Lead read the diff: <their head>" line
# from someone with write access (OWNER, MEMBER, COLLABORATOR): when LEAD_LOGINS names logins, only from those logins,
# the PR's author included when listed (ENF-C13-AUTHOR, 12 Dec: every PR and every Lead read come from one account, so
# excluding the author meant C13 never cleared); when LEAD_LOGINS is empty, from any writer but never the PR's author
# (review of #3661, Major 4: a builder with write access must not clear its own money read):
#   OWED money #<n> merged <time>: due <merge + 60 min>, <m> min overdue | <m> min left
#   OWED other #<n> merged <time>
#   WAIT <kind> #<n>: labelled, not merged yet (the after-read starts at the merge)
# Read-only (GET only), US$0, no model call. For the Lead's 30-minute check (lead-watch.sh calls it once #3506 lands;
# until then the Lead runs it). The Lead takes the label off after the read, or leaves it: the read line alone clears it.
# Env: GH_TOKEN, REPO (owner/name); LEAD_LOGINS (logins, spaces or commas; unset: read from GitHub, the repository
# variable, else the organization variable this repository sees, as queue-blocked.py's lead_logins(); absent: empty); API (default https://api.github.com); NOW (ISO time, the test's clock).
# Exit 0; 1 when a money after-read is overdue; 2 when GitHub cannot be read. Test: check-after-read-owed.sh.
set -uo pipefail
API="${API:-https://api.github.com}"
for v in GH_TOKEN REPO; do [ -n "${!v:-}" ] || { echo "after-read-owed: $v is not set"; exit 2; }; done
H=$(mktemp); trap 'rm -f "$H"' EXIT; chmod 600 "$H"   # the token in a file, not on curl's command line (seen by ps)
printf 'Authorization: Bearer %s\nAccept: application/vnd.github+json\n' "$GH_TOKEN" > "$H"
api() { curl -sS --fail-with-body -H @"$H" "$@"; }
pages() { local p=1 all='[]' one; while [ "$p" -le 30 ]; do one=$(api "$API/$1&per_page=100&page=$p") || return 1
    all=$(jq -s '.[0] + .[1]' <(echo "$all") <(echo "$one")) || return 1; [ "$(jq length <<< "$one")" -lt 100 ] && break; p=$((p + 1)); done; echo "$all"; }
if [ -z "${LEAD_LOGINS+x}" ]; then   # unset (not empty): the variable GitHub holds
  V=$(mktemp); trap 'rm -f "$H" "$V"' EXIT
  code=$(curl -sS -o "$V" -w '%{http_code}' -H @"$H" "$API/repos/$REPO/actions/variables/LEAD_LOGINS") || code=000
  if [ "$code" = 200 ]; then LEAD_LOGINS=$(jq -r '.value // ""' "$V") || { echo "after-read-owed: LEAD_LOGINS unreadable"; exit 2; }
  elif [ "$code" = 404 ]; then
    LEAD_LOGINS=""; p=1   # per_page at most 30 (GitHub's REST description, read 12 Dec): page until a short page
    while :; do
      [ "$p" -le 10 ] || { echo "after-read-owed: LEAD_LOGINS unreadable (over 300 organization variables)"; exit 2; }
      code=$(curl -sS -o "$V" -w '%{http_code}' -H @"$H" "$API/repos/$REPO/actions/organization-variables?per_page=30&page=$p") || code=000
      [ "$code" = 404 ] && break
      [ "$code" = 200 ] || { echo "after-read-owed: LEAD_LOGINS unreadable (organization variables: HTTP $code)"; exit 2; }
      LEAD_LOGINS=$(jq -r '[.variables[]? | select(.name == "LEAD_LOGINS") | .value][0] // ""' "$V") && n=$(jq '.variables | length' "$V") \
        || { echo "after-read-owed: LEAD_LOGINS unreadable"; exit 2; }
      { [ -n "$LEAD_LOGINS" ] || [ "$n" -lt 30 ]; } && break; p=$((p + 1))
    done
  else echo "after-read-owed: LEAD_LOGINS unreadable (HTTP $code)"; exit 2; fi
fi
now=$(date -u -d "${NOW:-now}" +%s 2>/dev/null) || { echo "after-read-owed: NOW is not a time"; exit 2; }
rc=0
for kind in money other; do
  list=$(pages "repos/$REPO/issues?state=all&labels=after-read%3A%20$kind") || { echo "after-read-owed: the after-read: $kind PRs cannot be read"; exit 2; }
  for n in $(jq -r '.[] | select(.pull_request) | .number' <<< "$list"); do
    pr=$(api "$API/repos/$REPO/pulls/$n") || { echo "after-read-owed: #$n cannot be read"; exit 2; }
    head=$(jq -r '.head.sha // ""' <<< "$pr"); merged=$(jq -r '.merged_at // ""' <<< "$pr"); author=$(jq -r '.user.login // ""' <<< "$pr")
    [[ "$head" =~ ^[0-9a-f]{40}$ ]] || { echo "after-read-owed: #$n has no head"; exit 2; }
    cs=$(pages "repos/$REPO/issues/$n/comments?x=1") || { echo "after-read-owed: #$n's comments cannot be read"; exit 2; }
    # The read line, alone on its line, by a writer, in an unedited comment (lead-read-gate.sh's rule, simplified: no fences)
    if jq -r --arg who "${LEAD_LOGINS:-}" --arg author "$author" '($who | ascii_downcase | [splits("[\\s,]+")] | map(select(length > 0))) as $leads | .[]
        | select(.author_association == "OWNER" or .author_association == "MEMBER" or .author_association == "COLLABORATOR")
        | select(((.user.login // "") | ascii_downcase) as $l | if ($leads | length) == 0 then $l != ($author | ascii_downcase) else ($leads | index($l)) != null end)
        | select((.updated_at // .created_at) == .created_at) | (.body // "")' <<< "$cs" | tr -d '*_`\r' \
        | grep -iE '^[[:space:]]*Lead read(: *OK| the diff:?)[[:space:]]+[0-9a-f]{40}[[:space:]]*\.?[[:space:]]*$' | grep -oiE '[0-9a-f]{40}' | tr 'A-F' 'a-f' | grep -qx "$head"; then
      continue; fi
    if [ -z "$merged" ]; then [ "$(jq -r .state <<< "$pr")" = open ] && echo "WAIT $kind #$n: labelled, not merged yet (the after-read starts at the merge)"; continue; fi
    m=$(date -u -d "$merged" +%s) || { echo "after-read-owed: #$n's merge time cannot be read"; exit 2; }
    if [ "$kind" = money ]; then due=$((m + 3600)); left=$(( (due - now) / 60 ))
      if [ "$left" -lt 0 ]; then echo "OWED money #$n merged $merged: due $(date -u -d "@$due" +%FT%TZ), $(( -left )) min overdue"; rc=1
      else echo "OWED money #$n merged $merged: due $(date -u -d "@$due" +%FT%TZ), $left min left"; fi
    else echo "OWED other #$n merged $merged"; fi
  done
done
exit $rc
