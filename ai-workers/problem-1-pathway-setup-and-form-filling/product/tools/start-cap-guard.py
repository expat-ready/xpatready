#!/usr/bin/env python3
"""LR-155 slice (memory-enforcement audit 27 Nov, row 53; memory app-session-start-cap; LR-104 turn cap): the app starts at
most 5 sessions at once (and 10 per message), and starts past that fail or stall unseen. PreToolUse hook on
start_session / create_session: counts the session starts this turn has already made (since the last message a person
typed, in the hook's transcript_path) and refuses the start past the cap with the fix: start the rest as cards, or in the
next turn once this batch is running. Subagent (sidechain) lines, tool results and lines whose origin.kind is not
"human" (task notifications, hook feedback, scheduled prompts) are not a person's message.
Fails open: no transcript, or one that cannot be read, lets the start through.
Env: START_CAP (default 5). Exit 0 always; a refusal is the JSON on stdout. Test: check-start-cap-guard.sh. US$0."""
import json, os, re, sys

START = re.compile(r"(^|__)(start_session|create_session)$")


def typed(entry):
    """True for a message a person typed (not a tool result, not a subagent's, not a harness note)."""
    if entry.get("type") != "user" or entry.get("isSidechain") or entry.get("isMeta"):
        return False
    origin = entry.get("origin")
    if isinstance(origin, dict) and origin.get("kind") and origin.get("kind") != "human":
        return False   # a task notification, a hook's feedback or a scheduled prompt is not a person's message
    content = (entry.get("message") or {}).get("content")
    if isinstance(content, str):
        return bool(content.strip())
    if isinstance(content, list):
        kinds = {c.get("type") for c in content if isinstance(c, dict)}
        return "tool_result" not in kinds and bool(kinds & {"text", "image"})
    return False


def starts_this_turn(path):
    n = 0
    with open(path, encoding="utf-8") as f:
        for line in f:
            try:
                e = json.loads(line)
            except ValueError:
                continue
            if typed(e):
                n = 0
            elif e.get("type") == "assistant" and not e.get("isSidechain"):
                for c in (e.get("message") or {}).get("content") or []:
                    if isinstance(c, dict) and c.get("type") == "tool_use" and START.search(str(c.get("name") or "")):
                        n += 1
    return n


def main():
    try:
        hook = json.load(sys.stdin)
        cap = int(os.environ.get("START_CAP") or 5)
        n = starts_this_turn(hook.get("transcript_path") or "")
    except (ValueError, OSError, TypeError):
        return 0   # no transcript to read: fail open (the lane preflight still runs)
    if n >= cap:
        print(json.dumps({"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "deny",
            "permissionDecisionReason": f"Rule LR-104: this turn has already started {n} sessions; the app runs at most {cap} at "
            "once (10 per message) and starts past that fail or stall unseen (audit 27 Nov row 53). Fix: start the rest as "
            "cards in the app, or in the next turn once this batch is running and confirmed."}}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
