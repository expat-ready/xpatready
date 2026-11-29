#!/usr/bin/env python3
"""Product brake (P-863, founder A461, 29 Nov): while product PRs wait too long, lab and pipeline PRs stay out of the queue.
ON when both hold: the median approve-to-merge time of the last BRAKE_N (6) product merges is over BRAKE_MIN (45) min,
and a product PR is waiting (open, not a draft, labelled `review: approved`); with no product PR waiting the lab crowds nobody, so the
brake can never hold the lab for ever while product is idle.
A product PR is not labelled records, not a Mergify batch (mergify/ branch), has a title that is not a lab one (LAB_TITLE)
and at least one file outside the pipeline paths (the pattern read from .mergify.yml's product queue, so the two never
differ). Merges are taken newest merged_at first, from up to BRAKE_PAGES (3) pages of the 100 most recently updated closed
PRs. The approve time is the FIRST `review: approved` label put on before the merge (a PR bounced and labelled again
waited from its first approval).
  python3 -I product-brake.py              one line: "product brake: on|off: median N min ... (#..)"
  python3 -I product-brake.py --status     also posts the commit status "product-brake" (success off, failure on or
                                           unreadable) on each open labelled PR that is not product (product never needs
                                           it); Mergify's pipeline queue needs it (.mergify.yml)
GitHub is read through `gh api` only (tests put a stand-in gh first on PATH). Exit 0 off, 1 on, 2 unreadable or a status
not posted (fails closed: with --status the PRs get failure). Test: check-product-brake.sh.
"""
import datetime, json, os, re, subprocess, sys

TOOLS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(TOOLS, "../../../.."))
CTX = "product-brake"
LABEL = "review: approved"
# A lab or pipeline title (the lanes' title forms): such a PR is never product, even when one file sends it to the product
# queue (a .gitignore, a screens/B119 script).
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
    r = subprocess.run(["gh", "api", path], capture_output=True, text=True, timeout=30)
    if r.returncode != 0:
        raise ValueError(f"gh api {path.split('?')[0]} failed: {(r.stderr or r.stdout).strip()[:160]}")
    out = json.loads(r.stdout)
    if not isinstance(out, list):
        raise ValueError(f"gh api {path.split('?')[0]} did not give a list")
    return out


def pages(path, n):
    out = []
    for k in range(1, n + 1):
        got = gh(f"{path}&page={k}"); out += got
        if len(got) < 100:
            break
    return out


def product(p, pipe):
    """Is this PR (a REST pull object) product work? Reads its files only when the cheap tests pass."""
    if (any(l["name"] == "records" for l in p.get("labels", [])) or p["head"]["ref"].startswith("mergify/")
            or LAB_TITLE.search(p.get("title") or "")):
        return False
    files = [f["filename"] for f in pages(f"repos/{{owner}}/{{repo}}/pulls/{p['number']}/files?per_page=100", 3)]
    return not files or any(pipe.match(f) for f in files)


def approved_at(p):
    ev = [e for e in pages(f"repos/{{owner}}/{{repo}}/issues/{p['number']}/events?per_page=100", 3)
          if e.get("event") == "labeled" and (e.get("label") or {}).get("name") == LABEL and e["created_at"] <= p["merged_at"]]
    return min(e["created_at"] for e in ev) if ev else None


def measure(n):
    """The last n product merges (newest merged first) with their first approve time; the open labelled PRs, each marked
    product or not."""
    pipe = pipeline_pattern(); merged = []
    closed = pages("repos/{owner}/{repo}/pulls?state=closed&base=main&sort=updated&direction=desc&per_page=100",
                   int(os.environ.get("BRAKE_PAGES", "3")))
    for p in sorted((p for p in closed if p.get("merged_at")), key=lambda p: p["merged_at"], reverse=True):
        if len(merged) >= n:
            break
        if product(p, pipe):
            a = approved_at(p)
            if a:
                merged.append({"number": p["number"], "merged_at": p["merged_at"], "approved_at": a})
    waiting = [{"number": p["number"], "sha": p["head"]["sha"], "product": product(p, pipe)}
               for p in gh("repos/{owner}/{repo}/pulls?state=open&per_page=100")
               if any(l["name"] == LABEL for l in p.get("labels", [])) and not p.get("draft")]
    return merged, waiting


def t(s):
    return datetime.datetime.fromisoformat(s.replace("Z", "+00:00"))


def judge(merged, waiting, n, limit):
    if not merged:
        return False, f"product brake: off: no product merge to measure (last {n})"
    mins = sorted((t(p["merged_at"]) - t(p["approved_at"])).total_seconds() / 60 for p in merged)
    k = len(mins); med = mins[k // 2] if k % 2 else (mins[k // 2 - 1] + mins[k // 2]) / 2
    wait = [p["number"] for p in waiting if p["product"]]
    on = med > limit and bool(wait)
    prs = " ".join(f"#{p['number']}" for p in merged)
    why = (": lab and pipeline PRs wait out of the queue (P-863)" if on else
           ": no product PR waiting, so the lab crowds nobody" if med > limit else "")
    return on, (f"product brake: {'on' if on else 'off'}: median {med:.0f} min approve-to-merge over the last {k} product "
                f"merges (limit {limit:g}; {prs}); product PRs waiting: {len(wait)}" + why)


def post(prs, state, desc):
    """Posts on the PRs that are not product; returns how many posts failed."""
    bad = 0
    for p in prs:
        if p.get("product"):
            continue
        body = {"state": state, "description": desc[:139], "context": CTX}
        r = subprocess.run(["gh", "api", "-X", "POST", f"repos/{{owner}}/{{repo}}/statuses/{p['sha']}", "--input", "-"],
                           input=json.dumps(body), capture_output=True, text=True, timeout=30)
        if r.returncode != 0:
            bad += 1; print(f"ACT   product brake: the status on #{p['number']} could not be posted ({r.stderr.strip()[:120]})")
    return bad


def main(argv):
    n = int(os.environ.get("BRAKE_N", "6")); limit = float(os.environ.get("BRAKE_MIN", "45"))
    status = argv == ["--status"]
    if argv and not status:
        print("usage: python3 -I product-brake.py [--status]"); return 2
    try:
        merged, waiting = measure(n)
        on, line = judge(merged, waiting, n, limit)
    except (OSError, ValueError, KeyError, TypeError, IndexError, subprocess.SubprocessError) as e:
        print(f"ACT   product brake: unreadable ({e}): lab and pipeline PRs wait (fails closed, P-863)")
        if status:
            try:   # the open labelled PRs again, without the files: every one gets failure (a product PR ignores it)
                post([{"number": p["number"], "sha": p["head"]["sha"]} for p in gh("repos/{owner}/{repo}/pulls?state=open&per_page=100")
                      if any(l["name"] == LABEL for l in p.get("labels", []))], "failure",
                     "product brake unreadable: lab and pipeline PRs wait (P-863)")
            except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError) as e2:
                print(f"ACT   product brake: no status posted either ({e2})")
        return 2
    print(("ACT   " if on else "") + line)
    if status and post(waiting, "failure" if on else "success", line.replace("product brake: ", "")):
        return 2
    return 1 if on else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
