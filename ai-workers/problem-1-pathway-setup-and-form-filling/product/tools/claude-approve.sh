#!/usr/bin/env bash
# P-893 (founder A578, 2 Dec 16:2x IST, "Yes, do both steps (Recommended)"): the PR gate accepts a GitHub review APPROVED
# by claude[bot] on the EXACT head commit, for records-only and tooling PRs only, so the gate steps (the Approve line,
# the label, ready) no longer need a founder click on this account. The one reader of that rule; every gate asks it:
# queue-gate.sh (label, ready, the runs it starts), label-guard.sh, ci.yml's full run and pr-suites.yml's dispatched run,
# pr-rules.yml's ready warning; comment-run.yml checks out nothing, so it carries the same rule inline (SCOPE_RE below,
# compared by --self-test), and .mergify.yml's records and pipeline queues read the status this script's caller posts.
#   (1) Scope: every changed path of the PR, both sides of a rename (GitHub's file list, never the PR's own code), is a
#       record or a pipeline/tooling path: SCOPE_RE, the same paths .mergify.yml's queue "pipeline" takes (records under
#       product/: .md, images, .txt, .html; .github/, .githooks/, .mergify.yml, .claude/, AGENTS.md, CLAUDE.md,
#       product/tools/). Anything else (app code, prototype/, packages/, a JSON or a script under screens/) is app code:
#       claude[bot]'s approval never counts there, and the reviewer agent's "Reviewer: Approve <head>" stays required.
#   (2) The review: the REST list of the PR's reviews; among claude[bot]'s reviews whose commit_id is the head (user.login
#       == "claude[bot]", commit_id == HEAD_SHA), the last that is a verdict (APPROVED, CHANGES_REQUESTED, DISMISSED; a
#       COMMENTED or PENDING one is no verdict) must be APPROVED. A review of any other commit never counts: a new push
#       voids it (exact head only, no walk back over merges of main).
# Fails closed: a list that cannot be read is "no" (exit 2), never a yes.
# Usage:
#   claude-approve.sh check        env GH_TOKEN, REPO, PR, HEAD_SHA [API]: exit 0 and one line when it counts; 1 and why
#                                  not; 2 when the reviews or files cannot be read
#   claude-approve.sh scope        paths on stdin → records | tooling | app
#   claude-approve.sh status-ctx   the commit status context .mergify.yml reads: claude-approve
#   claude-approve.sh --self-test  scope cases, and SCOPE_RE matches .mergify.yml and comment-run.yml
# Test: check-claude-approve.sh (check, with GitHub answered by a stand-in curl), and the gates' own tests.
set -uo pipefail
API="${API:-https://api.github.com}"
BOT="claude[bot]"; CTX="claude-approve"
P=ai-workers/problem-1-pathway-setup-and-form-filling
SCOPE_RE='^(\.github/|\.githooks/|\.mergify\.yml$|\.claude/|AGENTS\.md$|CLAUDE\.md$|ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/|ai-workers/problem-1-pathway-setup-and-form-filling/product/([^/]+/)*[^/]+\.(md|png|jpe?g|gif|webp|svg|txt|html)$)'
RECORD_RE="^$P/product/([^/]+/)*[^/]+\.(md|png|jpe?g|gif|webp|svg|txt|html)$"

scope() {   # stdin: changed paths → records | tooling | app (nothing listed: app, fails closed)
  local f; f=$(grep . || true)
  [ -n "$f" ] || { echo app; return; }
  # Counts, never grep -q in a pipe: under pipefail an early exit (SIGPIPE) would read as "nothing outside" (fail open).
  [ "$(grep -cvE "$SCOPE_RE" <<< "$f")" = 0 ] || { echo app; return; }
  if [ "$(grep -cvE "$RECORD_RE" <<< "$f")" = 0 ] && [ "$(grep -ciE "^$P/product/tools/" <<< "$f")" = 0 ]; then echo records
  else echo tooling; fi
}

check() {
  local v; for v in GH_TOKEN REPO PR HEAD_SHA; do [ -n "${!v:-}" ] || { echo "claude-approve: $v is not set"; return 2; }; done
  [[ "$HEAD_SHA" =~ ^[0-9a-f]{40}$ && "$PR" =~ ^[1-9][0-9]{0,6}$ ]] || { echo "claude-approve: PR and HEAD_SHA must be a number and a 40-hex commit id"; return 2; }
  local H; H=$(mktemp); chmod 600 "$H"   # the token in a file, not on curl's command line (seen by ps)
  printf 'Authorization: Bearer %s\nAccept: application/vnd.github+json\n' "$GH_TOKEN" > "$H"
  pages() { local p=1 all='[]' one; while [ "$p" -le 30 ]; do
      one=$(curl -sS --max-time 60 --fail-with-body -H @"$H" "$API/repos/$REPO/$1?per_page=100&page=$p") || return 1
      jq -e 'type == "array"' <<< "$one" >/dev/null 2>&1 || return 1
      all=$(jq -s '.[0] + .[1]' <(echo "$all") <(echo "$one")) || return 1
      [ "$(jq length <<< "$one")" -lt 100 ] && break; p=$((p + 1)); done; echo "$all"; }
  local rv st fl k
  rv=$(pages "pulls/$PR/reviews") || { rm -f "$H"; echo "#$PR: its reviews cannot be read: claude[bot]'s approval not counted"; return 2; }
  st=$(jq -r --arg b "$BOT" --arg h "$HEAD_SHA" '[.[] | select((.user.login // "") == $b and .commit_id == $h and (.state == "APPROVED" or .state == "CHANGES_REQUESTED" or .state == "DISMISSED"))] | last | .state // "none"' <<< "$rv") \
    || { rm -f "$H"; echo "#$PR: its reviews cannot be read"; return 2; }
  [ "$st" = APPROVED ] || { rm -f "$H"; echo "#$PR: claude[bot]'s last verdict on the head ${HEAD_SHA:0:9} is ${st/none/missing}, not APPROVED"; return 1; }
  fl=$(pages "pulls/$PR/files") || { rm -f "$H"; echo "#$PR: its files cannot be read: claude[bot]'s approval not counted"; return 2; }
  rm -f "$H"
  k=$(jq -r '.[] | .filename, (.previous_filename // empty)' <<< "$fl" | scope)
  case "$k" in
    records|tooling) echo "#$PR: claude[bot] APPROVED the head ${HEAD_SHA:0:9} of this $k PR (P-893)"; return 0;;
    *) echo "#$PR: claude[bot] APPROVED ${HEAD_SHA:0:9}, but the PR changes app code: the reviewer agent's \"Reviewer: Approve <head>\" is required (P-893 (2))"; return 1;;
  esac
}

self_test() {
  local bad=0 R="$P/product" S="$P/prototype/studio" ROOT
  t() { local want="$1" what="$2"; shift 2; local got; got=$(printf '%s\n' "$@" | scope)
    if [ "$got" = "$want" ]; then echo "PASS  $what → $want"; else echo "FAIL  $what (got $got, want $want)"; bad=1; fi; }
  t records "the Lead's records" "$R/STATE.md" "$R/DECISIONS.md" "$R/qa/walks/x/shot.png"
  t tooling "a tool and its test" "$R/tools/queue-gate.sh" "$R/tools/check-queue-gate.sh"
  t tooling "a workflow, the queue file, a skill" ".github/workflows/ci.yml" ".mergify.yml" ".claude/skills/next/SKILL.md"
  t tooling "a .md under product/tools/ (a tool, not a record)" "$R/tools/README.md"
  t tooling "a tool plus a record" "$R/tools/records-only.sh" "$R/STATE.md"
  t app "app code" "$S/api/src/core.ts"
  t app "a record plus app code" "$R/STATE.md" "$S/web/src/App.tsx"
  t app "a tool plus app code" "$R/tools/queue-gate.sh" "$S/api/src/core.ts"
  t app "a JSON under screens/ (not a record)" "$R/screens/12/fixture.json"
  t app "a checker under screens/" "$R/screens/B119/check-queue-rules.py"
  t app "the XFA engine" "packages/xfa-engine/src/index.ts"
  t app "a look-alike: STATE.md.bak" "$R/STATE.md.bak"
  t app "nothing listed (fails closed)" ""
  ROOT=$(git rev-parse --show-toplevel 2>/dev/null) || ROOT=.
  # One list, three readers: .mergify.yml's pipeline queue selects these paths; comment-run.yml carries them inline.
  if grep -qF -- "- -files ~= ^(?!${SCOPE_RE#^})" "$ROOT/.mergify.yml"; then echo "PASS  .mergify.yml's pipeline queue takes exactly SCOPE_RE's paths"
  else echo "FAIL  .mergify.yml's pipeline queue paths differ from SCOPE_RE"; bad=1; fi
  if grep -qF -- "SCOPE_RE='$SCOPE_RE'" "$ROOT/.github/workflows/comment-run.yml"; then echo "PASS  comment-run.yml's inline SCOPE_RE is this one"
  else echo "FAIL  comment-run.yml's inline SCOPE_RE differs (or is missing)"; bad=1; fi
  [ "$bad" = 0 ] && echo "all passed"; return $bad
}

case "${1:-}" in
  check) check; exit $?;;
  scope) scope;;
  status-ctx) echo "$CTX";;
  --self-test) self_test; exit $?;;
  *) echo "usage: claude-approve.sh check | scope | status-ctx | --self-test" >&2; exit 2;;
esac
