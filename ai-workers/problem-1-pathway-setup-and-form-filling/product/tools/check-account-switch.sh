#!/usr/bin/env bash
# Account switch proof (RESUME-ON-NEW-ACCOUNT.md §3, T+10; account-switch lane, 11 Dec 2026). Read-only: it changes nothing.
#   check-account-switch.sh hash                      print this Mac's Claude account hash (T-2h: put it in the hand-over note)
#   check-account-switch.sh [--old <hash>] [--since <ISO time>]
#                                                     one line per item, PASS or FAIL (with the fix); exit 1 on any FAIL
# Items: signed in; a different account from --old; GitHub reachable and a dry-run push allowed from this Mac; this
# page and STATE.md updated on origin/main in the last 24 h; the switch baseline recorded (switch.sh); the Enforcer task
# file present; the project skills present; a canary branch claude/canary-* pushed after --since (cloud lanes can push).
# CANARY_REF (tests) overrides the canary ref pattern. The Enforcer running and the new Lead's crons are read with list_scheduled_tasks / CronList, not here.
set -u
REPO=expat-ready/xpatready
P=ai-workers/problem-1-pathway-setup-and-form-filling/product
ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
SW="${SWITCH_DIR:-$HOME/.claude/xr-switch}"
gh() { bash "$ROOT/$P/tools/gh.sh" "$@"; }   # gh with the Mac TLS fallback (P-363)
acct_hash() { claude auth status --json 2>/dev/null | jq -r 'select(.loggedIn==true) | (.orgId // "") + ":" + (.email // "")' \
  | { shasum -a 256 2>/dev/null || sha256sum; } | cut -c1-16; }
if [ "${1:-}" = hash ]; then acct_hash; exit 0; fi
OLD=""; SINCE=""
while [ $# -gt 0 ]; do case "$1" in --old) OLD="${2:-}"; shift 2;; --since) SINCE="${2:-}"; shift 2;; *) echo "unknown: $1"; exit 2;; esac; done
fails=0
ok()  { echo "PASS  $1"; }
bad() { echo "FAIL  $1 -> $2"; fails=$((fails+1)); }

if claude auth status --json 2>/dev/null | jq -e '.loggedIn==true' >/dev/null; then ok "Claude Code signed in"
else bad "Claude Code signed in" "founder: claude /login (F1)"; fi

h=$(acct_hash)
if [ -z "$OLD" ]; then echo "SKIP  new account (no --old given)"
elif [ "$h" != "$OLD" ]; then ok "new account ($h, was $OLD)"
else bad "new account" "still the old account: founder F1"; fi

if git -C "$ROOT" ls-remote --exit-code origin refs/heads/main >/dev/null 2>&1; then ok "GitHub reachable (origin main)"
else bad "GitHub reachable" "network or git credentials on this Mac"; fi

# push rights of this Mac's git credential, proven without writing: a dry-run push (gh's App token reads say push:false)
if git -C "$ROOT" push --dry-run -q origin "origin/main:refs/heads/claude/canary-dry-run" >/dev/null 2>&1; then ok "git on this Mac can push to $REPO"
else bad "git push rights" "gh auth login on this Mac (founder: sign-in), then again"; fi

git -C "$ROOT" fetch -q origin main 2>/dev/null
now=$(date +%s)
for f in RESUME-ON-NEW-ACCOUNT.md STATE.md; do
  t=$(git -C "$ROOT" log -1 --format=%ct origin/main -- "$P/$f" 2>/dev/null)
  if [ -n "$t" ] && [ $((now - t)) -le 86400 ]; then ok "$f updated on main within 24 h"
  else bad "$f fresh on main" "old Lead: T-2h steps 1-2 (switch.sh close-prep, fill §6)"; fi
done

if [ -s "$SW/open" ] && [ -s "$SW/baseline" ]; then
  o=$(sed -n 's/^opened=//p' "$SW/open"); b=$(cut -d' ' -f2 "$SW/baseline")
  if [ -n "$o" ] && [ $((now - o)) -gt 172800 ]; then bad "switch state" "a switch open since $(date -r "$o" '+%d %b'): switch.sh close <pct> (AS-11)"
  else ok "switch baseline recorded ($(cut -d' ' -f1 "$SW/baseline")% )"; fi
elif [ -s "$SW/open" ]; then bad "switch baseline" "get_usage, then switch.sh baseline <pct> (AS-4)"
else echo "SKIP  switch state (no switch open on this Mac)"; fi

if [ -s "$HOME/.claude/scheduled-tasks/enforcer-15min-2/SKILL.md" ]; then ok "Enforcer task file present (enable + Run now in the app)"
else bad "Enforcer task file" "desk: recreate enforcer-15min-2 from the enforcer skill"; fi

miss=""; for s in desk lead enforcer next qa; do [ -s "$ROOT/.claude/skills/$s/SKILL.md" ] || miss="$miss $s"; done
if [ -z "$miss" ]; then ok "project skills present"; else bad "project skills" "missing:$miss (git status in the main copy)"; fi

if [ -z "$SINCE" ]; then echo "SKIP  canary push (no --since given)"
else
  s_epoch=$(date -j -f '%Y-%m-%dT%H:%M' "${SINCE:0:16}" +%s 2>/dev/null || date -d "$SINCE" +%s 2>/dev/null)
  best=""
  while read -r sha ref; do
    [ -n "$sha" ] || continue
    ct=$(gh api "repos/$REPO/commits/$sha" --jq .commit.committer.date 2>/dev/null)
    ce=$(date -j -u -f '%Y-%m-%dT%H:%M:%SZ' "$ct" +%s 2>/dev/null || date -d "$ct" +%s 2>/dev/null)
    [ -n "$ce" ] && [ -n "$s_epoch" ] && [ "$ce" -ge "$s_epoch" ] && best="${ref#refs/heads/}"
  done < <(git -C "$ROOT" ls-remote origin "${CANARY_REF:-refs/heads/claude/canary-*}" 2>/dev/null)
  if [ -n "$best" ]; then ok "canary pushed after $SINCE ($best)"
  else bad "canary push" "cloud lanes cannot push yet: founder F3 (GitHub Disconnect → Add), then the canary again"; fi
fi

[ "$fails" -eq 0 ] && echo "ALL PASS" || echo "$fails FAIL"
[ "$fails" -eq 0 ]
