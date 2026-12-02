#!/usr/bin/env python3
"""A572 (founder, 2 Dec 12:2x IST: the Stop hooks block too often, "is there any more smarter way?"): which of stop-check.sh's
reasons block this stop in the Lead's copy. Every rule keeps its check; only when it blocks changes.

  (1) A turn the founder typed is never held up for the state of the world: lines about the reply itself (LR-176 asks
      the founder to click, P-478 a bare PR number, P-771 blames machines without a number) still block once, because
      the fix is a rewrite of the reply; every other line (A468 lane waits, P-778 questions, P-756 records, LR-155
      scratch, STANDARDS-7 ...) waits for the next check turn, where the condition is read again.
  (2) In any other turn (the 30-minute check, a standby's gap check, a side-session or CI event), a line already raised
      under DEDUP_MIN (25) minutes ago is a note, not a block: each issue blocks once per check, not on every stop.

Reads the reasons (lines "- Rule ...", each continuing until the next "- ") on stdin. Args: --transcript <jsonl>
--state <dir> [--now <epoch>] [--dedup-min <n>]. Prints JSON {"block": "<lines that block>", "notes": "<one line>"}.
The memory is <state>/stop-seen.tsv ("<epoch>\t<fingerprint>"; fingerprint = sha1 of the line with digits removed).
A missing or unreadable transcript counts as a non-founder turn (fail closed: the line blocks once). Test: check-stop-turn-filter.sh.
"""
import argparse, hashlib, json, os, re, sys, time

CHECK_PROMPTS = ("run lead-watch; read state start here", "run lead-watch gap", "run lead-heartbeat; notify the founder if stale")
AUTO_STARTS = ("<side-sessions-event", "<ci-monitor-event", "<scheduled-task", "<<autonomous")
SKIP_STARTS = ("Stop hook feedback", "<system-reminder>", "<task-notification", "[SYSTEM NOTIFICATION")
REPLY_RULES = re.compile(r"^(- )?Rule (LR-176|P-478|P-771|ENF-771)\b")
ENTRY_START = re.compile(r"^(- |Rule [A-Z0-9]+-?[0-9A-Za-z]*: )")  # P-771's reason has no leading "- " (review on #4619)


def norm(t):
    return re.sub(r"[ .]+$", "", re.sub(r"\s+", " ", t.lower()).strip())


def turn_prompt(path):
    last = None
    try:
        with open(path, encoding="utf-8") as f:
            for line in f:
                try:
                    e = json.loads(line)
                except Exception:
                    continue
                if e.get("type") != "user" or e.get("isMeta"):
                    continue
                c = (e.get("message") or {}).get("content")
                t = c if isinstance(c, str) else " ".join(x.get("text", "") for x in (c or []) if isinstance(x, dict) and x.get("type") == "text")
                t = t.strip()
                if t and not t.startswith(SKIP_STARTS):
                    last = t
    except OSError:
        return None
    return last


def founder_turn(prompt):
    if not prompt:
        return False
    n = norm(prompt)
    if any(p in n for p in CHECK_PROMPTS):
        return False
    return not prompt.lstrip().startswith(AUTO_STARTS)


def entries(text):
    out, cur = [], []
    for line in text.splitlines():
        if ENTRY_START.match(line) and cur:
            out.append("\n".join(cur)); cur = []
        if line.strip() or cur:
            cur.append(line)
    if cur:
        out.append("\n".join(cur))
    return [e for e in out if e.strip()]


def short(e):
    return re.sub(r"\s+", " ", e).removeprefix("- ")[:108]


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--transcript", default="")
    a.add_argument("--state", required=True)
    a.add_argument("--now", type=int, default=int(time.time()))
    a.add_argument("--dedup-min", type=int, default=int(os.environ.get("DEDUP_MIN", "25")))
    o = a.parse_args()
    es = entries(sys.stdin.read())
    block, deferred, repeat = [], [], []
    if founder_turn(turn_prompt(o.transcript) if o.transcript else None):
        for e in es:
            (block if REPLY_RULES.match(e) else deferred).append(e)
    else:
        seen_path = os.path.join(o.state, "stop-seen.tsv")
        seen = {}
        try:
            with open(seen_path, encoding="utf-8") as f:
                for line in f:
                    p = line.rstrip("\n").split("\t")
                    if len(p) == 2 and p[0].isdigit():
                        seen[p[1]] = max(seen.get(p[1], 0), int(p[0]))
        except OSError:
            pass
        keep = {k: v for k, v in seen.items() if o.now - v < 24 * 3600}
        for e in es:
            fp = hashlib.sha1(re.sub(r"\d", "", e).encode()).hexdigest()
            if fp in keep and 0 <= o.now - keep[fp] < o.dedup_min * 60:
                repeat.append(e)
            else:
                block.append(e); keep[fp] = o.now
        try:
            os.makedirs(o.state, exist_ok=True)
            tmp = f"{seen_path}.{os.getpid()}.tmp"
            with open(tmp, "w", encoding="utf-8") as f:
                f.writelines(f"{v}\t{k}\n" for k, v in keep.items())
            os.replace(tmp, seen_path)
        except OSError:
            pass
    notes = []
    if deferred:
        notes.append(f"A572: {len(deferred)} rule item(s) wait for the next 30-min check, not your reply ({'; '.join(short(e) for e in deferred)})")
    if repeat:
        notes.append(f"A572: {len(repeat)} item(s) already raised in the last {o.dedup_min} min ({'; '.join(short(e) for e in repeat)})")
    print(json.dumps({"block": "\n".join(block) + ("\n" if block else ""), "notes": "; ".join(notes)}))


if __name__ == "__main__":
    main()
