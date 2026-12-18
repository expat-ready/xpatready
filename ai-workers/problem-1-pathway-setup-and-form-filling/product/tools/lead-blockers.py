#!/usr/bin/env python3
"""L-PIPE8 P6 (Lead 56, 8 Dec): three things that block a merge or a lane while no check said so, as lead-watch lines.

  (a) a lane blocked on the Lead over 30 min: in the saved app view (state/app-view.json, app-view-json.py), a session
      not "(ended)" with state need_input and idle over 30 min. app-view-check.sh already flags it at any age; this is
      the RED escalation.
  (b) a staged "Reviewer: Approve <sha>" whose sha is not the PR's head: for each open PR, its branch's
      qa/reviews/<branch with / as ->.approve (read at the PR head, else origin/<branch>; reviewer-gate.py staged_line(),
      the gate's own reader: the whole file is that one line, Lead 69's ruling) approves another commit. The gate refuses a head that differs from the Approve (REVIEW LAST, Lead 56, 8 Dec), so
      the PR waits until a fresh reviewer approves its real head. P-964: an Approve naming the head's parent is not
      flagged when the head commit changes only that file (reviewer-gate.py staged_from_git, the gate's own rule).
  (c) ENF-943 (P-943): CURRENT-LEAD.md's current_lead id is not the one session titled "▶ CURRENT Lead…", or two
      sessions carry "▶ CURRENT" for one role. Titles come from the saved app view and, when the Lead saved it, a
      list_sessions TSV (<session id>\\t<title>); unreadable or absent: a warn line, never a pass.
      Ids of different kinds (a local_ id against a cse_/session_ id: one session's desktop and claude.ai ids) are
      compared by the title's "Lead <n>" instead (SETUP-DRIFT-ENF943, Lead 12, 17 Dec).

  python3 -I product/tools/lead-blockers.py --view <app-view.json> --pulls <open-pulls.json> --current <CURRENT-LEAD.md>
      [--sessions <sessions.tsv>] [--repo <dir>] [--now <ISO>]
Prints "ACT   RED ..." per finding, "warn  ..." per part it could not read, then one summary line "lead blockers: ...".
Exit = number of ACT lines (lead-watch.sh counts them). Reads files and git only; no network, US$0.
Test: product/tools/check-lead-blockers.sh (a pass and a fail per part).
"""
import argparse, json, os, re, subprocess, sys
from datetime import datetime, timezone

P = "ai-workers/problem-1-pathway-setup-and-form-filling/product"
BLOCK_MIN = 30


def key(sid):
    """local_e34e…, session_01…, cse_01… → the part after the prefix, so one session's ids compare equal."""
    return re.sub(r"^(local|session|cse)_", "", str(sid or "").strip())


def kind(sid):
    """ENF-943: local_ ids are the desktop app's, cse_ and session_ ids claude.ai's; one session can carry one of each.
    None for an id with neither prefix (compared by key alone, as before)."""
    s = str(sid or "").strip()
    return "local" if s.startswith("local_") else "cloud" if re.match(r"^(cse|session)_", s) else None


def load_json(path):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError, TypeError):
        return None


def part_a(view, out):
    if not isinstance(view, dict) or not isinstance(view.get("lanes"), list) or view.get("unreadable"):
        out.append("warn  (a) lanes blocked on the Lead: the saved app view is missing or unreadable (lead-watch.sh app-view-read)")
        return 0
    n = 0
    for l in view["lanes"]:
        t = str(l.get("title") or "")
        if "(ended)" in t or l.get("state") != "need_input" or not isinstance(l.get("idle_min"), int) or l["idle_min"] <= BLOCK_MIN:
            continue
        n += 1
        out.append(f"ACT   RED lane blocked on the Lead {l['idle_min']} min (over {BLOCK_MIN}): {t[:80]} · needs: {l.get('waits_for') or 'input'}"
                   f"{' · ' + l['session_id'] if l.get('session_id') else ''}: answer it now (L-PIPE8 P6a)")
    return n


def _rg():
    """reviewer-gate.py, the one reviewer rule (P-964), loaded by path (python3 -I leaves this folder off sys.path)."""
    import importlib.util
    spec = importlib.util.spec_from_file_location("reviewer_gate", os.path.join(os.path.dirname(os.path.abspath(__file__)), "reviewer-gate.py"))
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    return m


RG = _rg()


def git_raw(repo, *a):
    r = subprocess.run(["git", "-C", repo, *a], capture_output=True)
    return r.stdout if r.returncode == 0 else None



def part_b(pulls, repo, out):
    if not isinstance(pulls, list):
        out.append("warn  (b) staged Approves: the open PRs were not read (open-pulls.json)")
        return 0, 0
    n = seen = 0
    for p in pulls:
        try:
            ref, sha, num = p["head"]["ref"], p["head"]["sha"], p["number"]
        except (KeyError, TypeError):
            continue
        f = RG.staged_path(ref)
        text = git_raw(repo, "show", f"{sha}:{f}")
        if text is None:
            text = git_raw(repo, "show", f"origin/{ref}:{f}")
        if text is None:
            continue
        seen += 1
        at = RG.staged_line(text)
        if at and at != sha.lower():
            try:   # P-964: naming the head's parent is fine when the head commit stages only that file (reviewer-gate.py)
                if RG.staged_from_git(repo, sha, ref)[0]:   # (ok, why, named)
                    continue
            except RG.Unread:
                pass
            n += 1
            out.append(f"ACT   RED #{num} staged \"Reviewer: Approve {at[:12]}\" is not its head {sha[:12]} ({f.rsplit('/', 1)[-1]}): "
                       f"the gate refuses it; a fresh reviewer approves the real head, nothing pushed after (L-PIPE8 P6b)")
    return n, seen


def titles(view, sessions_path, out):
    """[(id key or None, title, id kind or None)] from the saved app view and the Lead's saved list_sessions TSV; None when neither reads."""
    got, read = [], False
    if isinstance(view, dict) and isinstance(view.get("lanes"), list) and not view.get("unreadable"):
        read = True
        got += [(key(l.get("session_id")) or None, str(l.get("title") or ""), kind(l.get("session_id"))) for l in view["lanes"]]
    if sessions_path:
        try:
            with open(sessions_path, encoding="utf-8") as f:
                rows = [l.rstrip("\n").split("\t", 1) for l in f if "\t" in l]
            read = True
            got += [(key(i) or None, t, kind(i)) for i, t in rows]
        except OSError:
            out.append(f"warn  (c) ENF-943: the saved session list {sessions_path} is not readable; the app view alone is read")
    return got if read else None


def part_c(view, sessions_path, current_path, out):
    try:
        cur = open(current_path, encoding="utf-8").read()
    except OSError:
        out.append(f"ACT   RED ENF-943: {current_path} is not readable: no one knows who the current Lead is (L-PIPE8 P6c)")
        return 1
    m = re.search(r"^current_lead:\s*(\S+)\s+(Lead\s+\d+)", cur, re.M)
    if not m:
        out.append("ACT   RED ENF-943: CURRENT-LEAD.md has no \"current_lead: <id> Lead <n>\" line (L-PIPE8 P6c)")
        return 1
    want_id, want_name, want_kind = key(m.group(1)), m.group(2), kind(m.group(1))
    t = titles(view, sessions_path, out)
    if t is None:
        out.append("warn  (c) ENF-943: no session titles readable (saved app view or list_sessions TSV): not checked")
        return 0
    marked = {}
    kinds = {}
    for sid, title, k in t:
        if sid and k:
            kinds.setdefault(sid, k)
        g = re.match(r"^\s*▶\s*CURRENT\s+(.+?)(?:\s+\d+|\s+·|$)", title)
        if g:
            role = g.group(1).strip().lower()
            if (sid, title) not in marked.setdefault(role, []):
                marked[role].append((sid, title))
    # one session seen in both sources (same id, or the same title without an id) counts once
    n = 0
    for role, rows in sorted(marked.items()):
        uniq = {}
        for sid, title in rows:
            uniq.setdefault(sid or title, (sid, title))
        if len(uniq) > 1:
            n += 1
            out.append(f"ACT   RED ENF-943: {len(uniq)} sessions carry \"▶ CURRENT {role}\": "
                       f"{'; '.join(x[1][:60] for x in uniq.values())}: keep one, retitle the others (L-PIPE8 P6c)")
    leads = list({(s or ti): (s, ti) for s, ti in marked.get("lead", [])}.values())
    if not leads:
        n += 1
        out.append(f"ACT   RED ENF-943: no session is titled \"▶ CURRENT Lead\" while CURRENT-LEAD.md names {want_name} ({m.group(1)[:20]}…) (L-PIPE8 P6c)")
    elif len(leads) == 1:
        sid, title = leads[0]
        by_title = re.search(rf"\b{re.escape(want_name)}\b", title) is not None
        # ENF-943: CURRENT-LEAD.md may hold the desktop app's local_ id while the view shows the claude.ai cse_/session_
        # id of the same session (or the reverse); ids of different kinds never compare equal, so the title's
        # "Lead <n>" decides. Same kind (or a kind unknown): the ids decide, as before.
        mixed = bool(sid and want_kind and kinds.get(sid) and kinds[sid] != want_kind)
        same = (by_title if mixed else sid == want_id) if sid else by_title
        if not same:
            n += 1
            out.append(f"ACT   RED ENF-943: CURRENT-LEAD.md names {want_name} ({m.group(1)[:20]}…) but the session titled "
                       f"\"{title[:60]}\" is {sid or 'another'}: one of them is wrong (L-PIPE8 P6c)")
    return n


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument("--view"); ap.add_argument("--pulls"); ap.add_argument("--current", required=True)
    ap.add_argument("--sessions"); ap.add_argument("--repo", default=".")
    a = ap.parse_args(argv)
    view = load_json(a.view) if a.view else None
    pulls = load_json(a.pulls) if a.pulls else None
    out = []
    na = part_a(view, out)
    nb, seen = part_b(pulls, a.repo, out)
    nc = part_c(view, a.sessions, a.current, out)
    print("\n".join(out + [f"lead blockers: {na} lane(s) blocked on the Lead over {BLOCK_MIN} min, {nb} staged Approve(s) not the head "
                           f"(of {seen} PR(s) with a .approve file), ENF-943 {'red' if nc else 'ok'} (L-PIPE8 P6)"]))
    return sum(1 for l in out if l.startswith("ACT"))


if __name__ == "__main__":
    sys.exit(min(main(sys.argv[1:]), 100))
