#!/usr/bin/env bash
# LR-155 slice (audit 27 Nov row 8, AGENTS rule 1): outside-write-guard.py refuses git pushes and GitHub MCP writes outside our
# organisation and any mail sent (narrowed on #4292, option (b): gh CLI writes are known passes), and lets reads, our own repositories and everything else through. Break-it cases run the guard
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
git -C "$T/ours" remote add viapush https://github.com/expat-ready/xpatready.git && git -C "$T/ours" config remote.viapush.pushurl https://github.com/team-org/product.git
git init -q "$T/tok" && git -C "$T/tok" remote add origin https://x-access-token:ghs_abc123@github.com/team-org/product.git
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

# Refused: pushes to the team's repositories (git push by URL or remote).
for c in 'git push https://github.com/team-org/product.git HEAD:main' 'git push team HEAD' 'git status && git push team x' \
         'git push -o ci.skip team HEAD' 'git push --repo=team HEAD' 'git push --push-option=x team HEAD' \
         'sudo git push team HEAD' 'env FOO=1 git push team HEAD' 'git push git@github.com:team-org/product.git x' \
         'git push https://x-access-token:ghs_abc123@github.com/team-org/product.git HEAD' 'git push https://bot@github.com/team-org/product HEAD' \
         $'git commit -m "doc: cat <<EOF example"\ngit push team HEAD'; do
  both deny "refused: ${c//$'\n'/ ⏎ }" Bash "$(bashin "$c")"; done
for c in 'git push origin HEAD' 'git push'; do
  both deny "refused in a clone of the team's repository: $c" Bash "$(bashin "$c" "$T/team")"; done
both deny "refused: cd into the team's clone, then git push" Bash "$(bashin "cd $T/team && git push origin x")"
both deny "refused: git -C the team's clone push" Bash "$(bashin "git -C $T/team push origin x")"
both deny "refused: push in a clone whose origin is a token URL of the team's repository (finding I4)" Bash "$(bashin 'git push origin HEAD' "$T/tok")"
# Refused: GitHub MCP writes by owner.
for t in mcp__github__create_pull_request mcp__github__add_issue_comment mcp__github__issue_write mcp__github__push_files \
         mcp__github__merge_pull_request mcp__github__fork_repository mcp__github__pull_request_review_write; do
  both deny "refused: $t to team-org/product" "$t" "$(mcpin "$t" '{"owner":"team-org","repo":"product","title":"x"}')"; done
both deny "refused: mcp__github__create_repository in organization team-org" mcp__github__create_repository "$(mcpin mcp__github__create_repository '{"organization":"team-org","name":"x"}')"
# Refused: mail sent, whatever the name's spelling ('-' and camelCase normalised, finding I3).
for t in mcp__Gmail__send_message mcp__gmail__send_email mcp__Gmail__reply_to_thread mcp__outlook__forward_message mcp__x__send_email \
         mcp__Gmail__send_draft mcp__claude_ai_Gmail__send_draft mcp__gmail__drafts_send mcp__mailchimp__send_campaign mcp__Outlook__reply_all_message \
         mcp__mail__send-mail mcp__gmail__sendEmail mcp__outlook__reply-message mcp__Outlook__replyAll mcp__Gmail__forwardMessage mcp__x__sendMail mcp__Gmail__SendDraft; do
  both deny "refused: $t (no email is sent)" "$t" "$(mcpin "$t" '{"to":"a@b.c","body":"x"}')"; done

# Fresh review of f33aa4fb5 (#4292): a pushurl (I1), git options before push (I2), GitHub MCP writes by "not a read" (I3),
# a mail tool named by its tool name (I4), sendmail (N1), a host in capitals (N2).
for c in 'git push viapush HEAD' 'git --no-pager push team HEAD' "git --git-dir=$T/ours/.git push team HEAD" 'git --work-tree=. push team x' \
         "git --git-dir $T/team/.git push origin x" 'git push https://GitHub.com/team-org/product x'; do
  both deny "refused (fresh review): $c" Bash "$(bashin "$c")"; done
for t in mcp__github__assign_copilot_to_issue mcp__github__label_write mcp__github__run_workflow mcp__github__rerun_failed_jobs \
         mcp__github__submit_pending_pull_request_review mcp__github__star_repository mcp__GitHub__createPullRequest mcp__github__remove_sub_issue; do
  both deny "refused (fresh review I3): $t to team-org" "$t" "$(mcpin "$t" '{"owner":"team-org","repo":"product"}')"; done
for t in mcp__google_workspace__send_gmail_message mcp__gws__gmail_send mcp__gmail__sendmail mcp__gmail__SENDMAIL mcp__gmail__sendmail_now mcp__x__send_mail; do
  both deny "refused (fresh review I4, N1): $t" "$t" "$(mcpin "$t" '{"to":"a@b.c"}')"; done
both allow "allowed (fresh review N3): a fork of the team's repository into expat-ready" mcp__github__fork_repository "$(mcpin mcp__github__fork_repository '{"owner":"team-org","repo":"product","organization":"expat-ready"}')"
both deny "refused: a fork into another organisation" mcp__github__fork_repository "$(mcpin mcp__github__fork_repository '{"owner":"expat-ready","repo":"xpatready","organization":"team-org"}')"
for t in mcp__github__get_me mcp__github__search_code mcp__github__download_workflow_run_artifact mcp__github__issue_read mcp__GitHub__listPullRequests \
         mcp__github__actions_get mcp__github__actions_list mcp__github__projects_list mcp__github__get_job_logs mcp__slack__send_message mcp__teams__send_message mcp__google_workspace__list_gmail_messages; do
  both allow "allowed (fresh review): $t (a read, or a send that is not mail)" "$t" "$(mcpin "$t" '{"owner":"team-org","repo":"product"}')"; done
both allow "allowed: git --no-pager push to our origin" Bash "$(bashin 'git --no-pager push origin HEAD')"

# Allowed: drafts and lookups, in any spelling.
for t in mcp__Gmail__create_reply_draft mcp__Gmail__draft_reply mcp__mailbox__forward_rules_list mcp__Gmail__list_sent_messages \
         mcp__Gmail__get_message mcp__Gmail__update_draft_reply mcp__Gmail__createReplyDraft mcp__Gmail__listSentMessages mcp__Gmail__get-message \
         mcp__Gmail__search_threads mcp__Gmail__read_message mcp__claude-code-remote__send_message mcp__Gmail__create_draft; do
  both allow "allowed: $t (a draft, a lookup or a session message, not mail sent)" "$t" "$(mcpin "$t" '{"q":"x"}')"; done
# Allowed: our own repositories, reads, text that only names a command.
for c in 'git push -u origin HEAD' 'git push' 'git fetch team' 'git clone https://github.com/team-org/product.git /tmp/x' \
         'git push https://x-access-token:ghs_abc123@github.com/expat-ready/xpatready.git HEAD' \
         "git commit -m 'later: git push team'" 'echo git push team HEAD' 'git commit -m "notes; git push team x"' \
         $'cat <<EOF2 > f.txt\ngit push team HEAD\nEOF2' $'git commit -F - <<EOF\nmsg\ngit push team HEAD\nEOF'; do
  both allow "allowed: ${c//$'\n'/ ⏎ }" Bash "$(bashin "$c")"; done
for t in mcp__github__pull_request_read mcp__github__get_file_contents mcp__github__list_pull_requests; do
  both allow "allowed: $t on team-org/product (a read)" "$t" "$(mcpin "$t" '{"owner":"team-org","repo":"product"}')"; done
both allow "allowed: mcp__github__create_pull_request in expat-ready" mcp__github__create_pull_request "$(mcpin mcp__github__create_pull_request '{"owner":"expat-ready","repo":"xpatready"}')"
# Known passes, by the tech lead's choice (b) on #4292: gh CLI writes are not parsed here (option (a) is a BACKLOG follow-up).
for c in 'gh pr create -R team-org/product -t x -b y' 'gh api -X POST repos/team-org/product/issues/5/comments -f body=x' \
         'GH_REPO=team-org/product gh issue comment 3 -b x'; do
  both allow "known pass (gh CLI not parsed, #4292 option (b)): $c" Bash "$(bashin "$c")"; done

out=$(printf '%s' "$(bashin 'git push team HEAD')" | python3 -I "$G" --hook)
ok "the refusal carries the rule id, the reason and the fix (LR-051)" "$(jq -e '.hookSpecificOutput.permissionDecisionReason | test("^Rule AGENTS-1: .*team-org.*Fix: ")' <<<"$out" >/dev/null && echo 1)" "$out"
out=$(printf 'not json' | python3 -I "$G" --hook); r=$?
ok "input that is not a hook event: no output, exit 0" "$([ $r = 0 ] && [ -z "$out" ] && echo 1)" "exit $r: $out"
o=$(printf '%s' "$(bashin 'git push team HEAD')" | XR_OWN_OWNERS=expat-ready,team-org python3 -I "$G" --hook)
ok "XR_OWN_OWNERS widens what is ours" "$([ -z "$o" ] && echo 1)" "$o"
ok "settings.json runs it only when the file exists ([ -f ] || exit 0)" "$(jq -e '[.hooks.PreToolUse[].hooks[] | select(.command | contains("outside-write-guard.py")) | .command | test("\\[ -f \"\\$f\" \\] \\|\\| exit 0")] | length == 2 and all' "$SET" >/dev/null && echo 1)"
finish
