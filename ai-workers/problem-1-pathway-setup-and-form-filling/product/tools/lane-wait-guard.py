#!/usr/bin/env python3
"""A468 (founder 29 Nov 14:1x IST: "you are not enforcing also the rule that you are reviewing all the lanes ... two lanes
... are waiting for your inputs"; "Yes, build it"). In the Lead's copy, no turn ends while a cloud lane waits for the Lead
and the Lead has not answered it since the lane's last message.

A lane waits when the saved app view (state/app-view-latest.json, written by lead-watch.sh app-view-read) shows it in the
cloud, not "(ended)", with state need_input, blocked or failed, or with a non-empty "waits_for". It is answered when the
Lead's transcript shows, after the lane's last_message_at: a browser navigate to that lane's claude.ai/code page (built-in
browser or Chrome), then a typed message and a plain Return or Enter (sent; cmd+Return only queues on claude.ai), before the next navigate. A lane the Lead leaves waiting on purpose is
written in state/lanes-parked.tsv ("<session id>\t<ISO time>\t<reason>"), which counts only after the lane's last message.

A missing, unreadable or over-60-minute-old view never blocks (B197 keeps the view fresh); a transcript that cannot be
read never blocks. Prints one "- Rule A468: ..." line per waiting lane, nothing when all are answered.
  python3 -I lane-wait-guard.py --view state/app-view-latest.json --transcript <path> [--parked state/lanes-parked.tsv]
Env NOW (epoch seconds, tests). Test: check-lane-wait-guard.sh.
"""
import argparse, json, os, re, sys, time
from datetime import datetime, timezone

WAIT_STATES = {"need_input", "blocked", "failed"}
NAV = re.compile(r"^mcp__(remote-devices__)?(Claude_Browser|claude-in-chrome)__navigate$")
BROWSER = re.compile(r"^mcp__(remote-devices__)?(Claude_Browser|claude-in-chrome)__")
MAX_VIEW_AGE = 3600


def ts(v):
    try:
        return datetime.fromisoformat(str(v).replace("Z", "+00:00")).timestamp()
    except ValueError:
        return None


def key(sid):  # cse_01Ln6... in the app view, session_01Ln6... in the page URL: the part after the prefix
    return re.sub(r"^(cse|session)_", "", str(sid or ""))


def actions(path):
    """(time, kind, url) in order: kind 'nav' (with its url) or 'type' for every browser call that types."""
    out = []
    with open(path, encoding="utf-8", errors="replace") as fh:
        for ln in fh:
            try:
                e = json.loads(ln)
            except ValueError:
                continue
            if not isinstance(e, dict) or e.get("type") != "assistant":
                continue
            t = ts(e.get("timestamp", "")) or 0
            for b in (e.get("message") or {}).get("content") or []:
                if not isinstance(b, dict) or b.get("type") != "tool_use":
                    continue
                name, inp = str(b.get("name", "")), b.get("input") or {}
                calls = [(name, inp)]
                if name.endswith("browser_batch"):
                    calls = [("mcp__Claude_Browser__" + str(a.get("name", "")), a.get("input") or {}) for a in inp.get("actions") or [] if isinstance(a, dict)]
                for n, i in calls:
                    if NAV.match(n) or n.endswith("__navigate"):
                        out.append((t, "nav", str(i.get("url", ""))))
                    elif BROWSER.match(n) and (i.get("action") == "type" or "form_input" in n):
                        out.append((t, "type", ""))
                    elif BROWSER.match(n) and i.get("action") == "key" and re.fullmatch(r"\s*(Return|Enter)\s*", str(i.get("text", ""))):
                        out.append((t, "send", ""))
    return out


def answered(acts, k, since):
    """On the lane's page: a typed message, then Return or Enter (sent), both after the lane's last message. Typing
    without sending does not count: Lead 11 left an answer unsent in a lane's box for 18 h (found 29 Nov by Lead 19)."""
    on = typed = False
    for t, kind, url in acts:
        if kind == "nav":
            on, typed = k in url, False
        elif on and t >= since and kind == "type":
            typed = True
        elif on and typed and kind == "send":
            return True
    return False


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--view", required=True)
    ap.add_argument("--transcript", required=True)
    ap.add_argument("--parked", default="")
    a = ap.parse_args()
    now = float(os.environ.get("NOW") or time.time())
    try:
        view = json.load(open(a.view, encoding="utf-8"))
    except (OSError, ValueError):
        return 0
    saved = ts(view.get("saved_at", ""))
    if view.get("unreadable") or saved is None or now - saved > MAX_VIEW_AGE:
        return 0
    try:
        acts = actions(a.transcript)
    except OSError:
        return 0
    parked = {}
    if a.parked and os.path.exists(a.parked):
        for ln in open(a.parked, encoding="utf-8", errors="replace"):
            p = ln.rstrip("\n").split("\t")
            if len(p) >= 3 and p[2].strip() and ts(p[1]) is not None:
                parked[key(p[0])] = max(parked.get(key(p[0]), 0), ts(p[1]))
    for lane in view.get("lanes") or []:
        if not isinstance(lane, dict) or lane.get("where") != "cloud" or "(ended)" in str(lane.get("title", "")):
            continue
        waits = str(lane.get("waits_for") or "").strip()
        if lane.get("state") not in WAIT_STATES and waits.lower() in ("", "none"):
            continue
        k, since = key(lane.get("session_id")), ts(lane.get("last_message_at", "")) or 0
        if not k or answered(acts, k, since) or parked.get(k, -1) >= since:
            continue
        print(f'- Rule A468: lane "{lane.get("title", "?")}" ({lane.get("session_id")}) waits for the Lead since '
              f'{lane.get("last_message_at", "?")}: "{(waits or lane.get("state", ""))[:140]}". Fix: open '
              f'https://claude.ai/code/session_{k} in the built-in browser and type the answer or next step (founder A468), '
              f'or park it with a reason: printf \'%s\\t%s\\t%s\\n\' {lane.get("session_id")} "$(date -u +%FT%TZ)" "<reason>" '
              f'>> ai-workers/problem-1-pathway-setup-and-form-filling/product/state/lanes-parked.tsv (from the copy root)')
    return 0


if __name__ == "__main__":
    sys.exit(main())
