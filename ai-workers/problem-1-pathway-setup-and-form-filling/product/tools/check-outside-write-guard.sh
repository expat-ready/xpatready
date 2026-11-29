#!/usr/bin/env bash
# LR-155 slice (audit 27 Nov row 8, AGENTS rule 1): outside-write-guard.py refuses GitHub writes outside our organisation
# and any mail sent, and lets reads, our own repositories and everything else through. Break-it cases run the guard
# both directly and through the commands .claude/settings.json runs for the tool (so unwiring it fails this test).
# US$0, no network (git remotes are local folders with a github.com URL set).
#   bash product/tools/check-outside-write-guard.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
command -v jq >/dev/null || { echo "jq is missing; nothing was checked"; exit 2; }
G="$TOOLS/outside-write-guard.py"; ROOT="$(cd "$TOOLS/../../../.." && pwd)"; SET="${HOOKS_SETTINGS:-$ROOT/.claude/settings.json}"
T=$(mktemp -d "${TMPDIR:-/tmp}/ow.XXXXXXXX"); trap 'rm -rf "${T:?}"' EXIT
git init -q "$T/ours" && git -C "$T/ours" remote add origin https://github.com/expat-ready/xpatready.git
git init -q "$T/team" && git -C "$T/team" remote add origin git@github.com:team-org/product.git
git -C "$T/ours" remote add team https://github.com/team-org/product.git
unset GH_REPO
bashin() { jq -n --arg c "$1" --arg d "${2:-$T/ours}" '{hook_event_name:"PreToolUse", tool_name:"Bash", tool_input:{command:$c}, cwd:$d}'; }
mcpin() { jq -n --arg t "$1" --argjson i "$2" --arg d "$T/ours" '{hook_event_name:"PreToolUse", tool_name:$t, tool_input:$i, cwd:$d}'; }
direct() { local o; o=$(printf '%s' "$1" | python3 -I "$G" --hook); jq -e '.hookSpecificOutput.permissionDecision == "deny"' <<<"$o" >/dev/null 2>&1 && echo deny || echo allow; }
wired() {  # $1 tool name, $2 hook input → deny when a command settings.json runs for that tool denies with Rule AGENTS-1
  local c o r=allow
  while IFS= read -r c; do [ -n "$c" ] || continue
    o=$(printf '%s' "$2" | CLAUDE_PROJECT_DIR="$ROOT" timeout 30 bash -c "$c" 2>/dev/null)
    jq -e '.hookSpecificOutput.permissionDecisionReason | startswith("Rule AGENTS-1:")' <<<"$o" >/dev/null 2>&1 && r=deny
  done <<< "$(python3 -I - "$SET" "$1" <<'P'
import json, re, sys
for m in json.load(open(sys.argv[1])).get("hooks", {}).get("PreToolUse", []):
    if m.get("matcher") and not re.search(m["matcher"], sys.argv[2]): continue
    for h in m.get("hooks", []):
        if h.get("type") == "command" and "if" not in h: print(h["command"])
P
)"; echo "$r"; }
both() {  # $1 expected, $2 label, $3 tool, $4 input
  local a b; a=$(direct "$4"); b=$(wired "$3" "$4")
  ok "$2" "$([ "$a" = "$1" ] && [ "$b" = "$1" ] && echo 1)" "direct $a, through settings.json $b"; }

# Refused: writes to the team's repositories.
for c in 'gh pr create -R team-org/product --title x --body y' 'gh pr comment 5 --repo team-org/product -b hi' \
         'gh issue create --repo=team-org/product -t x' 'gh pr comment https://github.com/team-org/product/pull/5 -b hi' \
         'gh api -X POST repos/team-org/product/issues/5/comments -f body=x' 'gh api repos/team-org/product/issues -f title=x' \
         'gh api --method PATCH /repos/team-org/product/pulls/5' 'gh api -XDELETE repos/team-org/product/git/refs/heads/x' \
         'GH_REPO=team-org/product gh pr create -t x -b y' 'export GH_REPO=team-org/product; gh issue comment 3 -b x' \
         'git push https://github.com/team-org/product.git HEAD:main' 'git push team HEAD' 'git status && git push team x'; do
  both deny "refused: $c" Bash "$(bashin "$c")"; done
for c in 'gh pr create -t x -b y' 'git push origin HEAD' 'git push'; do
  both deny "refused in a clone of the team's repository: $c" Bash "$(bashin "$c" "$T/team")"; done
both deny "refused: cd into the team's clone, then gh pr comment" Bash "$(bashin "cd $T/team && gh pr comment 1 -b x")"
both deny "refused: git -C the team's clone push" Bash "$(bashin "git -C $T/team push origin x")"
for t in mcp__github__create_pull_request mcp__github__add_issue_comment mcp__github__issue_write mcp__github__push_files \
         mcp__github__merge_pull_request mcp__github__fork_repository mcp__github__pull_request_review_write; do
  both deny "refused: $t to team-org/product" "$t" "$(mcpin "$t" '{"owner":"team-org","repo":"product","title":"x"}')"; done
# Refused: mail sent.
for t in mcp__Gmail__send_message mcp__gmail__send_email mcp__Gmail__reply_to_thread mcp__outlook__forward_message mcp__x__send_email; do
  both deny "refused: $t (no email is sent)" "$t" "$(mcpin "$t" '{"to":"a@b.c","body":"x"}')"; done

# Round 1 review of #4292: the target comes only from the command's own arguments, never from a flag's value (I1).
for c in 'gh repo delete team-org/product --yes' 'gh repo edit team-org/product --description x' 'gh repo archive https://github.com/team-org/product' \
         'gh pr create -Rteam-org/product -t x' 'git push -o ci.skip team HEAD' 'git push --repo=team HEAD' 'git push --push-option=x team HEAD' \
         'sudo git push team HEAD' 'env FOO=1 git push team HEAD' 'command gh pr comment 5 -R team-org/product -b x'; do
  both deny "refused: $c" Bash "$(bashin "$c")"; done
both deny "refused in the team's clone even when the body cites an expat-ready URL" Bash "$(bashin 'gh pr comment 5 -b "see https://github.com/expat-ready/xpatready/pull/1"' "$T/team")"
both deny "refused: mcp__github__create_repository in organization team-org" mcp__github__create_repository "$(mcpin mcp__github__create_repository '{"organization":"team-org","name":"x"}')"
for c in 'gh pr create -t "pipeline: x" -b "Per https://docs.github.com/en/rest/pulls the field is optional."' \
         'gh pr comment 4292 -b "Uses actions/checkout (https://github.com/actions/checkout) pinned."' \
         'gh pr create -t x -b "Pattern from github.com/alphagov/govuk-frontend"' \
         $'gh pr create -t x --body "$(cat <<\'X\'\nCompare https://github.com/team-org/product/pull/9\nX\n)"' \
         $'cat <<EOF2 > f.txt\ngh pr create -R team-org/product\nEOF2' $'git commit -F - <<EOF\nmsg\ngit push team HEAD\nEOF' \
         'gh repo fork team-org/product --clone=false' 'gh repo create expat-ready/new --private' 'gh repo create scratch --private'; do
  both allow "allowed: ${c//$'\n'/ ⏎ }" Bash "$(bashin "$c")"; done
both allow "allowed in the team's clone: gh repo edit of our repository by name" Bash "$(bashin 'gh repo edit expat-ready/xpatready --description x' "$T/team")"
for t in mcp__Gmail__create_reply_draft mcp__Gmail__draft_reply mcp__mailbox__forward_rules_list; do
  both allow "allowed: $t (a draft or a listing, not mail sent)" "$t" "$(mcpin "$t" '{"q":"x"}')"; done

# Round 2 review of #4292: sending a draft is mail sent (R2-1); a URL after a switch is the selector (R2-N1); a << inside
# quotes starts no heredoc (R2-N2).
for t in mcp__Gmail__send_draft mcp__claude_ai_Gmail__send_draft mcp__gmail__drafts_send mcp__mailchimp__send_campaign mcp__Outlook__reply_all_message; do
  both deny "refused: $t (sending a draft or a campaign is mail sent)" "$t" "$(mcpin "$t" '{"id":"x"}')"; done
for t in mcp__Gmail__list_sent_messages mcp__Gmail__get_message mcp__Gmail__update_draft_reply; do
  both allow "allowed: $t (a lookup or a draft)" "$t" "$(mcpin "$t" '{"q":"x"}')"; done
for c in 'gh pr close -d https://github.com/team-org/product/pull/5' 'gh pr comment -e https://github.com/team-org/product/pull/5' \
         'gh pr review -c https://github.com/team-org/product/pull/5 -b x' $'git commit -m "doc: cat <<EOF example"\ngit push team HEAD'; do
  both deny "refused: ${c//$'\n'/ ⏎ }" Bash "$(bashin "$c")"; done

# Allowed: reads anywhere, writes in our own repositories, other tools.
for c in 'gh pr create --title x --body y' 'gh pr create -R expat-ready/xpatready -t x' 'gh pr comment 5 -R expat-ready/private -b x' \
         'gh api -X POST repos/expat-ready/xpatready/issues/5/comments -f body=x' 'git push -u origin HEAD' 'git push' \
         'gh pr view 5 -R team-org/product' 'gh api repos/team-org/product/pulls' 'gh api -X GET search/code -f q=x' \
         'gh issue list --repo team-org/product' 'git fetch team' 'git clone https://github.com/team-org/product.git /tmp/x' \
         "git commit -m 'later: gh pr create -R team-org/product; git push team'" 'echo gh pr create -R team-org/product' \
         'git commit -m "notes; gh pr comment 5 -R team-org/product -b y"'; do
  both allow "allowed: $c" Bash "$(bashin "$c")"; done
for t in mcp__github__pull_request_read mcp__github__get_file_contents mcp__github__list_pull_requests; do
  both allow "allowed: $t on team-org/product (a read)" "$t" "$(mcpin "$t" '{"owner":"team-org","repo":"product"}')"; done
both allow "allowed: mcp__github__create_pull_request in expat-ready" mcp__github__create_pull_request "$(mcpin mcp__github__create_pull_request '{"owner":"expat-ready","repo":"xpatready"}')"
for t in mcp__Gmail__search_threads mcp__Gmail__read_message mcp__claude-code-remote__send_message mcp__Gmail__create_draft; do
  both allow "allowed: $t (reads, drafts and session messages are not mail sent)" "$t" "$(mcpin "$t" '{"q":"x"}')"; done

out=$(printf '%s' "$(bashin 'gh pr create -R team-org/product -t x')" | python3 -I "$G" --hook)
ok "the refusal carries the rule id, the reason and the fix (LR-051)" "$(jq -e '.hookSpecificOutput.permissionDecisionReason | test("^Rule AGENTS-1: .*team-org.*Fix: ")' <<<"$out" >/dev/null && echo 1)" "$out"
out=$(printf 'not json' | python3 -I "$G" --hook); r=$?
ok "input that is not a hook event: no output, exit 0" "$([ $r = 0 ] && [ -z "$out" ] && echo 1)" "exit $r: $out"
o=$(printf '%s' "$(bashin 'gh pr create -R team-org/product -t x')" | XR_OWN_OWNERS=expat-ready,team-org python3 -I "$G" --hook)
ok "XR_OWN_OWNERS widens what is ours" "$([ -z "$o" ] && echo 1)" "$o"
ok "settings.json runs it only when the file exists ([ -f ] || exit 0)" "$(jq -e '[.hooks.PreToolUse[].hooks[] | select(.command | contains("outside-write-guard.py")) | .command | test("\\[ -f \"\\$f\" \\] \\|\\| exit 0")] | length == 2 and all' "$SET" >/dev/null && echo 1)"
finish
