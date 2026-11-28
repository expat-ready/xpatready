#!/usr/bin/env python3
"""LR-104 (FP #176, OS-54): every recurring routine (scheduled task) has a turn cap and a run log, and none reads the old
lead/2026-11-07-lead31 branch. Retired on #3913 (27 Nov) when only "qa after merge" existed; since then "Lab lane starter
(A451)" and "Lab register hourly records batch" run every hour, so the rule is checked again, from the routine list.
  python3 -I routine-check.py ROUTINES.json
ROUTINES.json: the scheduled-task list as list_triggers returns it ({"data": [...]}) or a bare list. Only enabled routines
with a cron schedule are judged (one-shot reminders end by themselves). A prompt counts as having:
  a turn cap  "turn cap <N>" (or "turn cap: <N>"), "at most <N> turns" or "<N> turns at most": always a number
  a run log   "run log" (not after "no" or "without"), or a last PR comment saying what is done ("last PR comment", "PR comment: what is done")
Prints one line per recurring routine and one ACT line per gap. Exit 0 when every one holds, 1 when one has a gap, 2 on
bad input. US$0, no network, no model call. Test: check-routine-check.sh.
"""
import json
import re
import sys

CAP = re.compile(r"turn cap\W{0,3}(?:of |at most )?\d+|at most \d+ turns|\d+ turns at most", re.I)   # a number, never a bare "turn cap"
LOG = re.compile(r"(?<!no )(?<!no a )(?<!without )(?<!without a )run log|last PR comment|PR comment: what is done", re.I)
OLD = "lead/2026-11-07-lead31"


def routines(doc):
    rows = doc.get("data") if isinstance(doc, dict) else doc
    if not isinstance(rows, list):
        raise ValueError("no routine list (expected {\"data\": [...]} or a list)")
    return rows


def judge(rows):
    out, bad = [], 0
    for r in rows:
        if not isinstance(r, dict) or not r.get("enabled") or not (r.get("cron_expression") or "").strip():
            continue
        name = r.get("name") or r.get("id") or "?"
        ds = r.get("derived_state")
        if ds is not None and not isinstance(ds, dict):
            raise ValueError(f"routine {name}: derived_state is not an object")
        prompt = (ds or {}).get("prompt") or r.get("prompt") or ""
        if not isinstance(prompt, str):
            raise ValueError(f"routine {name}: its prompt is not text")
        gaps = [g for g, ok in (("no turn cap", CAP.search(prompt)), ("no run log", LOG.search(prompt)),
                                (f"reads {OLD}", OLD not in prompt)) if not ok]
        out.append(f"routine {name} ({r.get('cron_expression')}): " + ("ok" if not gaps else ", ".join(gaps)))
        for g in gaps:
            out.append(f"ACT   routine {name}: {g} (LR-104): add it to the routine's prompt")
            bad += 1
    if not out:
        out.append("routines: no enabled recurring routine")
    return out, bad


def main(argv):
    if len(argv) != 1:
        print("usage: python3 -I routine-check.py ROUTINES.json"); return 2
    try:
        with open(argv[0], encoding="utf-8") as f:
            out, bad = judge(routines(json.load(f)))
    except (OSError, ValueError) as e:
        print(f"ACT   routines: the list could not be read ({e})"); return 2
    print("\n".join(out))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
