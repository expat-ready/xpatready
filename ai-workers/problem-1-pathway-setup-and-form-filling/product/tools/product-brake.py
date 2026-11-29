#!/usr/bin/env python3
"""Product brake (P-863, founder A461, 29 Nov): while product PRs wait too long, lab and pipeline PRs stay out of the queue.
The brake is ON when the median approve-to-merge time of the last BRAKE_N (6) product merges is over BRAKE_MIN (45) min.
A product merge is a PR merged into main, not labelled records, with at least one file outside the pipeline paths (the
pattern read from .mergify.yml's product queue, so the two never differ) and a title that is not a lab one (LAB_TITLE). Its approve time is the last "review: approved"
label put on before the merge (the issue events). Mergify's own batch PRs (mergify/ branches) are not counted.
  python3 -I product-brake.py              one line: "product brake: on|off: median N min over the last 6 product merges (#..)"
  python3 -I product-brake.py --status     also posts the commit status "product-brake" (success off, failure on or
                                           unreadable) on each open PR labelled "review: approved"; Mergify's pipeline
                                           queue needs it (.mergify.yml; a "Fixes main:" PR, P-214, is let through)
Data from gh api, or BRAKE_DATA, a JSON file {"merged": [{number, title, merged_at, labels, head, files, approved_at}], "open":
[{number, sha}]} (tests; with --status the posts go to BRAKE_POSTS, one JSON line each). Exit 0 off, 1 on, 2 unreadable
(fails closed: with --status the PRs get failure). Test: check-product-brake.sh.
"""
import datetime, json, os, re, subprocess, sys

TOOLS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(TOOLS, "../../../.."))
CTX = "product-brake"
LABEL = "review: approved"
# A lab or pipeline title (the lanes' title forms): such a PR is never a product merge, even when one file sends it to the
# product queue (a .gitignore, a screens/B119 script).
LAB_TITLE = re.compile(r"\blab\b|\bLR-\d+|^(tooling|pipeline|ship-security|cleanup|lead|records|qa)\b", re.I)


def pipeline_pattern():
    """The product queue's own pipeline-path exclusion, 'files ~= ^(?!(...))', read as text (no YAML library needed)."""
    with open(os.environ.get("BRAKE_MERGIFY", os.path.join(ROOT, ".mergify.yml")), encoding="utf-8") as f:
        for line in f:
            m = re.match(r"^\s*- files ~= (\^\(\?!.*)$", line)
            if m:
                return re.compile(m.group(1).strip())
    raise ValueError(".mergify.yml has no product pipeline-path pattern")


def gh(path):
    r = subprocess.run(["gh", "api", path], capture_output=True, text=True, timeout=30)   # one page each: the last 100 closed PRs are enough
    if r.returncode != 0:
        raise ValueError(f"gh api {path.split('?')[0]} failed: {(r.stderr or r.stdout).strip()[:160]}")
    return json.loads(r.stdout)


def live(n):
    """The last product merges with their approve time, newest first, and the open labelled PRs."""
    pipe = pipeline_pattern(); merged = []
    for p in gh("repos/{owner}/{repo}/pulls?state=closed&base=main&sort=updated&direction=desc&per_page=100"):
        if (not p.get("merged_at") or any(l["name"] == "records" for l in p.get("labels", [])) or p["head"]["ref"].startswith("mergify/")
                or LAB_TITLE.search(p.get("title") or "")):
            continue
        files = [f["filename"] for f in gh(f"repos/{{owner}}/{{repo}}/pulls/{p['number']}/files?per_page=100")]
        if files and all(pipe.match(f) is None for f in files):   # every file a pipeline path: not product
            continue
        ev = [e for e in gh(f"repos/{{owner}}/{{repo}}/issues/{p['number']}/events?per_page=100")
              if e.get("event") == "labeled" and (e.get("label") or {}).get("name") == LABEL and e["created_at"] <= p["merged_at"]]
        if ev:
            merged.append({"number": p["number"], "merged_at": p["merged_at"], "approved_at": ev[-1]["created_at"]})
        if len(merged) >= n:
            break
    return merged, labelled()


def labelled():
    """The open PRs labelled review: approved (the ones Mergify may queue), as {number, sha}."""
    if os.environ.get("BRAKE_DATA"):
        with open(os.environ["BRAKE_DATA"], encoding="utf-8") as f:
            return json.load(f).get("open", [])
    return [{"number": p["number"], "sha": p["head"]["sha"]} for p in gh("repos/{owner}/{repo}/pulls?state=open&per_page=100")
            if any(l["name"] == LABEL for l in p.get("labels", []))]


def planted(n):
    with open(os.environ["BRAKE_DATA"], encoding="utf-8") as f:
        d = json.load(f)
    pipe = pipeline_pattern(); merged = []
    for p in sorted(d["merged"], key=lambda p: p["merged_at"], reverse=True):
        if ("records" in p.get("labels", []) or p.get("head", "").startswith("mergify/") or not p.get("approved_at")
                or LAB_TITLE.search(p.get("title") or "")):
            continue
        if p.get("files") and all(pipe.match(f) is None for f in p["files"]):
            continue
        merged.append(p)
    return merged[:n], labelled()


def t(s):
    return datetime.datetime.fromisoformat(s.replace("Z", "+00:00"))


def judge(merged, n, limit):
    if not merged:
        return False, f"product brake: off: no product merge to measure (last {n})"
    mins = sorted((t(p["merged_at"]) - t(p["approved_at"])).total_seconds() / 60 for p in merged)
    k = len(mins); med = mins[k // 2] if k % 2 else (mins[k // 2 - 1] + mins[k // 2]) / 2
    on = med > limit
    prs = " ".join(f"#{p['number']}" for p in merged)
    return on, (f"product brake: {'on' if on else 'off'}: median {med:.0f} min approve-to-merge over the last {k} product "
                f"merges (limit {limit:g}; {prs})" + (": lab and pipeline PRs wait out of the queue (P-863)" if on else ""))


def post(prs, state, desc):
    for p in prs:
        body = {"state": state, "description": desc[:139], "context": CTX}
        if os.environ.get("BRAKE_POSTS"):
            with open(os.environ["BRAKE_POSTS"], "a", encoding="utf-8") as f:
                f.write(json.dumps({"sha": p["sha"], **body}) + "\n")
            continue
        r = subprocess.run(["gh", "api", "-X", "POST", f"repos/{{owner}}/{{repo}}/statuses/{p['sha']}", "--input", "-"],
                           input=json.dumps(body), capture_output=True, text=True, timeout=30)
        if r.returncode != 0:
            print(f"ACT   product brake: the status on #{p['number']} could not be posted ({r.stderr.strip()[:120]})")


def main(argv):
    n = int(os.environ.get("BRAKE_N", "6")); limit = float(os.environ.get("BRAKE_MIN", "45"))
    status = argv == ["--status"]
    if argv and not status:
        print("usage: python3 -I product-brake.py [--status]"); return 2
    try:
        merged, opened = planted(n) if os.environ.get("BRAKE_DATA") else live(n)
        on, line = judge(merged, n, limit)
    except (OSError, ValueError, KeyError, TypeError, IndexError, subprocess.SubprocessError) as e:
        print(f"ACT   product brake: unreadable ({e}): lab and pipeline PRs wait (fails closed, P-863)")
        if status:
            try:
                post(labelled(), "failure", "product brake unreadable: lab and pipeline PRs wait (P-863)")
            except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError) as e2:
                print(f"ACT   product brake: no status posted either ({e2})")
        return 2
    print(("ACT   " if on else "") + line)
    if status:
        post(opened, "failure" if on else "success", line.replace("product brake: ", ""))
    return 1 if on else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
