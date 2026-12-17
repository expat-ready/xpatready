#!/usr/bin/env python3
"""LR-155 slice (memory-enforcement audit 27 Nov, row 53; memory app-session-start-cap; LR-104 turn cap): the app starts at
most 10 sessions per typed message, and starts past that fail or stall unseen (this guard's own count was 5 until
16 Dec, when the founder had it raised to the app's 10: rules/caps.md). PreToolUse hook on
start_session / create_session: counts the session starts this turn has already made (since the last message a person
typed, in the hook's transcript_path) and refuses the start past the cap with the fix: start the rest as cards, or in the
founder's next message. Not a person's message: subagent (sidechain) lines, tool results, harness lines marked isMeta
(Stop-hook feedback, a subagent's hand-back), compaction summaries, and lines whose origin.kind is not "human" (task
notifications, scheduled prompts). Not counted: the start being checked (Claude Code writes its tool_use line before the
hook runs; the hook input's tool_use_id) and a start whose tool_result is an error (refused by lane-preflight or a
permission prompt).
Fails open: no transcript, or one that cannot be read, lets the start through.
Env: START_CAP (default 10). Exit 0 always; a refusal is the JSON on stdout.
Test: python3 start-cap-guard.py --self-test. US$0."""
import json, os, re, sys
SELF_TEST = sys.argv[1:] == ["--self-test"]
if not SELF_TEST and os.environ.get("GITHUB_ACTIONS") == "true" and os.environ.get("XR_BUILDER_RUNNER") == "1":  # LAB-AUT-6: Mac-only hook, off on the claude-builder.yml runner
    sys.exit(0)

START = re.compile(r"(^|__)(start_session|create_session)$")


def typed(entry):
    """True for a message a person typed (not a tool result, not a subagent's, not a harness note)."""
    if entry.get("type") != "user" or entry.get("isSidechain") or entry.get("isMeta"):
        return False   # isMeta: Stop-hook feedback, a subagent's hand-back
    if entry.get("isCompactSummary") or entry.get("isVisibleInTranscriptOnly"):
        return False   # a compaction summary in the middle of a turn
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


def starts_this_turn(path, own_id=None):
    """Session starts since the last typed message, without the start being checked and without starts that failed."""
    starts, failed = [], set()
    with open(path, encoding="utf-8") as f:
        for line in f:
            try:
                e = json.loads(line)
            except ValueError:
                continue
            if not isinstance(e, dict):
                continue
            if typed(e):
                starts, failed = [], set()
            elif e.get("isSidechain"):
                continue
            elif e.get("type") == "assistant":
                for c in (e.get("message") or {}).get("content") or []:
                    if isinstance(c, dict) and c.get("type") == "tool_use" and START.search(str(c.get("name") or "")):
                        starts.append(c.get("id"))
            elif e.get("type") == "user" and isinstance((e.get("message") or {}).get("content"), list):
                for c in e["message"]["content"]:
                    if isinstance(c, dict) and c.get("type") == "tool_result" and c.get("is_error"):
                        failed.add(c.get("tool_use_id"))
    return sum(1 for i in starts if i not in failed and not (own_id and i == own_id))


def main():
    try:
        hook = json.load(sys.stdin)
        cap = int(os.environ.get("START_CAP") or 10)
        n = starts_this_turn(hook.get("transcript_path") or "", hook.get("tool_use_id"))
    except (ValueError, OSError, TypeError):
        return 0   # no transcript to read: fail open (the lane preflight still runs)
    if n >= cap:
        print(json.dumps({"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "deny",
            "permissionDecisionReason": f"Rule LR-104: this turn has already started {n} sessions; the app starts at most {cap} per "
            "typed message and starts past that fail or stall unseen (audit 27 Nov row 53). Fix: start the rest as "
            "cards in the app, or after the founder's next message, once this batch is running and confirmed."}}))
    return 0


def self_test():
    """Runs this file as the hook against throwaway transcripts; exit 1 on any FAIL."""
    import subprocess, tempfile
    passed = failed = 0

    def human(text="go"):
        return {"type": "user", "message": {"content": text}}

    def start(i, name="mcp__ccd_session__start_session"):
        return {"type": "assistant", "message": {"content": [{"type": "tool_use", "id": f"t{i}", "name": name}]}}

    def result(i, error=False):
        return {"type": "user", "message": {"content": [{"type": "tool_result", "tool_use_id": f"t{i}", "is_error": error}]}}

    def run(lines, own="town", cap=None, raw=None):
        env = {k: v for k, v in os.environ.items() if k not in ("START_CAP", "GITHUB_ACTIONS", "XR_BUILDER_RUNNER")}
        if cap is not None:
            env["START_CAP"] = str(cap)
        with tempfile.TemporaryDirectory() as d:
            path = os.path.join(d, "t.jsonl")
            if lines is not None:
                with open(path, "w", encoding="utf-8") as f:
                    f.write(raw if raw is not None else "".join(json.dumps(l) + "\n" for l in lines))
            r = subprocess.run([sys.executable, "-I", os.path.abspath(__file__)], env=env, capture_output=True, text=True,
                               input=json.dumps({"transcript_path": path, "tool_use_id": own}))
        return r.returncode, r.stdout

    def ok(name, cond, detail=""):
        nonlocal passed, failed
        if cond:
            passed += 1; print(f"PASS  {name}")
        else:
            failed += 1; print(f"FAIL  {name} — {detail}")

    def denied(out):
        return '"permissionDecision": "deny"' in out

    turn = lambda n: [human()] + [start(i) for i in range(n)]
    for n, want in ((5, False), (9, False), (10, True), (11, True)):   # the 6th to 10th start pass since 16 Dec
        rc, out = run(turn(n) + [start("own")])
        ok(f"{n} starts this turn, then one more: {'refused' if want else 'allowed'}", rc == 0 and denied(out) == want, f"exit {rc}: {out}")
    rc, out = run(turn(10) + [start("own")])
    ok("the refusal names the app's 10 and the fix", "at most 10 per" in out and "LR-104" in out and "cards" in out, out)
    rc, out = run(turn(10) + [human("next batch"), start(20), start("own")])
    ok("a typed message starts a new count", rc == 0 and not denied(out), out)
    rc, out = run(turn(10) + [{"type": "user", "isMeta": True, "message": {"content": "hook feedback"}},
                               {"type": "user", "origin": {"kind": "task-notification"}, "message": {"content": "done"}}, start("own")])
    ok("a harness note or a task notification does not start a new count", denied(out), out)
    rc, out = run(turn(10) + [result(0, error=True), start("own")])
    ok("a start that failed is not counted", rc == 0 and not denied(out), out)
    rc, out = run([human()] + [start(i, "mcp__x__create_session") for i in range(10)] + [start("own")])
    ok("create_session starts are counted too", denied(out), out)
    rc, out = run([human()] + [dict(start(i), isSidechain=True) for i in range(12)] + [start("own")])
    ok("a subagent's starts are not counted", rc == 0 and not denied(out), out)
    rc, out = run(turn(5) + [start("own")], cap=5)
    ok("START_CAP=5 restores the old count", denied(out), out)
    rc, out = run(None)
    ok("no transcript: fails open", rc == 0 and not out.strip(), f"exit {rc}: {out}")
    rc, out = run([], raw="not json\n[1]\n")
    ok("a damaged transcript: fails open", rc == 0 and not out.strip(), f"exit {rc}: {out}")
    print(f"{passed} passed, {failed} failed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(self_test() if SELF_TEST else main())
