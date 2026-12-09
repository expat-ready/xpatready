#!/bin/bash
[ "${GITHUB_ACTIONS:-}" = true ] && [ "${XR_BUILDER_RUNNER:-}" = 1 ] && exit 0  # LAB-AUT-6: Mac-only hook, off on the claude-builder.yml runner
# SessionStart hook (P-189): tell the session which copy it is in, its one command, and where its start read is (LR-052).
# The session's own copy comes from the hook input (in lane sessions $CLAUDE_PROJECT_DIR is the main copy).
input=$(cat 2>/dev/null); cwd=$(printf '%s' "$input" | jq -r '.cwd // empty' 2>/dev/null)
# LAB-AUTONOMY (9 Dec): SessionStart also fires on resume, clear, compact and fork (hooks docs, SessionStart "source").
# Only a new session (source startup, or none given) runs lead-sync, which may stash and recut; on the others the
# copy is fetched and fast-forwarded only when clean, as for every other copy, so a compaction never moves work away.
src=$(printf '%s' "$input" | jq -r '.source // empty' 2>/dev/null)
ROOT=$(git -C "${cwd:-.}" rev-parse --show-toplevel 2>/dev/null) || ROOT="$(cd "$(dirname "$0")/../../../.." && pwd)"
PH="$ROOT/ai-workers/problem-1-pathway-setup-and-form-filling/product"
cd "$ROOT" || exit 0; LANE=$(bash "$PH/tools/lane.sh" whoami 2>/dev/null)
# P-87: the pre-push hook refuses pushes to main; switch it on in every copy (GitHub cannot lock main on this plan).
[ -n "$(git config core.hooksPath)" ] || git config core.hooksPath .githooks 2>/dev/null
# E1 (Lead 18, 29 Nov; founder 13:04 IST "Can't my Mac copy and main always be in sync?"): the Lead's copy starts on
# origin/main or the session does not start. lead-sync.sh fetches main only, stashes changed files by name, recuts or
# merges main in, and proves 0 behind; when it refuses, this hook warns at once and its marker makes lead-sync-gate.sh
# retry once per prompt and refuse commits, pushes and PR creation (LS-H; prompts are no longer blocked).
behind=""; sync=""
case "$LANE:${src:-startup}" in lead:startup|lead-stale:startup)
  sync=$(SYNC_FETCH_S=12 bash "$PH/tools/lead-sync.sh" start "$ROOT" 2>&1)
  # LS-H (d), Lead 55's ruling 8 Dec: a refusal no longer stops the session (continue:false froze the founder's first
  # typed turn); it warns, and lead-sync-gate.sh refuses commits, pushes and PR creation until a sync succeeds.
  case "$sync" in REFUSED*)
    jq -n --arg r "$sync" '{systemMessage:("⚠ " + $r + " Commits, pushes and PR creation are refused in this copy until lead-sync.sh start succeeds."),
      hookSpecificOutput:{hookEventName:"SessionStart",additionalContext:("WARN (E1, LS-H d): " + $r + " This copy is not on origin/main: git commit, git push, gh pr create and lead-pr.sh are refused here until `bash ai-workers/problem-1-pathway-setup-and-form-filling/product/tools/lead-sync.sh start` succeeds. Do what the refusal names first and tell the founder in one line.")}}'
    exit 0;; esac
  LANE=$(bash "$PH/tools/lane.sh" whoami 2>/dev/null);;
esac
# Pull at start (P-82), other copies: fetch main and this branch's own upstream only (E1: never every branch: about 2,000
# heads made the fetch slow and left tmp_pack files); a clean copy is fast-forwarded to its upstream; never fails the hook.
up=$(git rev-parse --abbrev-ref --symbolic-full-name '@{upstream}' 2>/dev/null | sed -n 's#^origin/##p')
TO=$(command -v timeout || command -v gtimeout || true)   # gtimeout on the Mac (Homebrew)
# main alone decides "reachable"; the upstream is fetched apart and its failure ignored (a branch deleted on GitHub)
if [ -n "$sync" ]; then case "$sync" in "WARN (E1): another lead-sync"*) behind="NOTE: $sync";; WARN*) behind="NOTE: GitHub could not be reached at session start: this copy may be behind. Run git fetch and pull before working (P-82).";; esac
elif ! ${TO:+"$TO" 15} git fetch -q origin main 2>/dev/null; then
  behind="NOTE: GitHub could not be reached at session start: this copy may be behind. Run git fetch and pull before working (P-82)."
elif { [ -z "$up" ] || [ "$up" = main ] || ${TO:+"$TO" 15} git fetch -q origin "$up" 2>/dev/null; true; } && n=$(git rev-list --count HEAD..@{upstream} 2>/dev/null) && [ "$n" -gt 0 ]; then
  if [ -z "$(git status --porcelain --untracked-files=no 2>/dev/null)" ] && git merge -q --ff-only @{upstream} >/dev/null 2>&1; then
    behind="Pulled $n new commit(s) from GitHub at session start (P-82). Skills and hooks that changed take effect in the next session."
  else behind="NOTE: this branch is $n commit(s) behind GitHub and could not fast-forward (local changes or diverged): pull before working (P-82)."; fi
fi
# LR-156 (founder A433/A434, trunk-based development): the Lead copy runs live main and writes on a lead/<date> branch
# under 24 h. After the fetch, a lead/* copy whose records are all on main, or whose base is over 24 h old, is recut onto
# lead/<today IST> from origin/main; one that cannot be (unpushed work, changed files) gets a loud warning with the
# exact commands (lead-age.sh recut, never losing work). Then the copy's age line.
# E1: lead-sync.sh above replaces lead-age.sh recut at session start; its line and the age line are shown.
age=""
case "$LANE" in lead|lead-stale) age=$(printf '%s\n%s' "$sync" "$(bash "$PH/tools/lead-age.sh" line 2>/dev/null)" | sed '/^$/d');; esac
# A368 (#3506): every other role gets this copy's age against origin/main (copy-age.sh); the Lead's is lead-age.sh's above
case "$LANE" in lead|lead-stale) ;; *) fe=1; grep -q "could not be reached" <<<"$behind" && fe=""; age=$(FETCHED=$fe bash "$PH/tools/copy-age.sh" 2>/dev/null);; esac
case "$LANE" in
  lead-stale) head="STALE LEAD COPY (LR-156): this lead branch is over 24 h old or over 200 commits behind origin/main and could not be recut; fix it before anything else (the command is below).";;
  lead) head="This is the tech lead's main copy (Mac). The founder types /lead here. Builders run /next <area> in their own copies; qa runs /qa. Way of working: product/WAY-OF-WORKING.md.";;
  screens|forms|evidence|runtime|qa) head="This is the $LANE builder's copy (branch $(git branch --show-current)). Command: /next $LANE (qa: /qa <mode>). Way of working: product/WAY-OF-WORKING.md; work list: product/BACKLOG.md.";;
  *) head="This copy is not bound yet: /next <area> (screens, forms, runtime, evidence) or /qa binds it. Way of working: product/WAY-OF-WORKING.md.";;
esac
# LR-166 (founder A455): the Lead's copy (and an unbound one) over 20 behind origin/main or on a base over 24 h old gets the
# line lead-watch.sh refuses with (copy-gate.sh, on the fetch above): the same command, at the top.
case "$LANE" in lead|lead-stale|unbound) gate=$(COPY_GATE_NOFETCH=1 bash "$PH/tools/copy-gate.sh" "$ROOT" 2>/dev/null) && gate="";; esac
# OS-86 / LR-143 (founder A417): an account change opens a switch and prints its checklist first (switch.sh detect).
sw=$(bash "$PH/tools/switch.sh" detect 2>/dev/null)
# The start read (LR-052, FP #54 and #186; P-545): a pointer, not the page. Pasting STATE.md made every session start
# about 12.5 KB (measured 27 Nov), read on every task; now the current_lead line and where the start read lives, so the
# whole output stays under 1,536 bytes (check-session-start-size.sh). STATE.md is where the records are (records-dir.sh,
# PS-1b: the Lead's private copy, else this copy's); once it has left xpatready, the public CURRENT-LEAD.md line.
if RD=$(bash "$PH/tools/records-dir.sh" 2>/dev/null); then w="product/STATE.md"; [ "$RD" = "$PH" ] || w="$RD/STATE.md (private copy)"; cl=$(grep -m1 '^current_lead:' "$RD/STATE.md" 2>/dev/null | cut -c1-240)
else w="product/CURRENT-LEAD.md (STATE.md is the Lead's, in the private repository)"; cl=$(grep -m1 '^current_lead:' "$PH/CURRENT-LEAD.md" 2>/dev/null | cut -c1-240); fi
page="Start read (P-545): product/RULES.md and $w (\"Start here\"), then your own backlog row. Not pasted here (LR-052: session start under 1.5 KB)."
[ -n "$cl" ] && page="$page"$'\n'"$cl"
# LR-174 (founder A455): every session knows the GitHub budget (5,000/h on the user token; one full lead-watch ~2,650).
ghl="GitHub budget (LR-174): read product/rules/github-limits.md before any loop of GitHub calls (user token: 5,000/h, shared)."
ctx=$([ -n "${gate:-}" ] && { echo "$gate"; echo; }; [ -n "$sw" ] && { echo "$sw"; echo; }; [ -n "$age" ] && { echo "$age"; echo; }; echo "$head"; echo "$ghl"; [ -n "$behind" ] && { echo; echo "$behind"; }; echo; echo "$page")
jq -n --arg c "$ctx" '{hookSpecificOutput:{hookEventName:"SessionStart",additionalContext:$c}}'
