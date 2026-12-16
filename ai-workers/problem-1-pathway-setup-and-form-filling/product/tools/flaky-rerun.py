#!/usr/bin/env python3
"""PIPE-247b (P-973 (b), founder 9 Dec): decide whether a finished workflow run's failed jobs are re-run ONCE.

Called by .github/workflows/flaky-rerun.yml (workflow_run: GitHub runs MAIN's copy of that file, and the job reads this
script and the list from main, never from the PR). It prints one line and exits 0 either way:
    rerun: <the failed jobs, comma-separated>          the workflow then asks GitHub to re-run the failed jobs
    no: <why>                                          nothing is re-run
Rules, every one must hold for "rerun":
  1. the run ended "failure" (not cancelled, not timed out as a whole: a cancel is a person's or GitHub's choice, P-371);
  2. it is the run's FIRST attempt (run_attempt 1): a re-run is attempt 2, so the workflow never re-runs twice, and a
     run a person already re-ran is left alone;
  3. it is a pull request's run (event pull_request) on a branch that is not a merge-queue batch (mergify/**): a batch
     that fails is split by Mergify at once, so a re-run there would test a batch that no longer exists;
  4. every failed job (conclusion failure or timed_out; a cancelled job counts as failed here: nothing explains it) is
     on the list for this workflow, as "rerun" (a job that fails with no code cause) or "report" (a job that only
     reports the others' results, such as ci's own "ci": it fails whenever one of them does, and GitHub re-runs it
     with them); and at least one is a "rerun" job. One failed job off the list and nothing is re-run.
The list (.github/flaky-jobs.txt): one rule per line, tab-separated, # starts a comment, blank lines skipped:
    rerun<TAB><workflow name><TAB><job name or glob>      e.g.  rerun   ci   shard (*)
    report<TAB><workflow name><TAB><job name or glob>     e.g.  report  ci   ci
A glob uses * and ? only. fnmatchcase would read [...] as a character class, so a pattern holding [ or ] is refused
(Copilot on #6119): "shard (2)" matches itself, and ( ) are plain. A line that is not one of these is an error (exit 2):
a broken list must never re-run anything.
    python3 -I flaky-rerun.py --list FILE --jobs JOBS.json --workflow ci --attempt 1 --event pull_request \
        --branch claude/x --conclusion failure
JOBS.json: the jobs API's answer for that attempt ({"jobs": [...]} or a list of such pages). US$0, no network.
"""
import argparse
import fnmatch
import json
import re
import sys


def read_list(path):
    rules = []
    with open(path, encoding="utf-8") as f:
        for n, raw in enumerate(f, 1):
            line = raw.rstrip("\n").rstrip("\r")
            if not line.strip() or line.lstrip().startswith("#"):
                continue
            parts = line.split("\t")
            if len(parts) != 3 or parts[0] not in ("rerun", "report") or not parts[1].strip() or not parts[2].strip():
                raise ValueError(f"{path}:{n}: not 'rerun|report<TAB>workflow<TAB>job': {line!r}")
            if "[" in parts[2] or "]" in parts[2]:
                raise ValueError(f"{path}:{n}: only * and ? are globs here; [ or ] is refused: {line!r}")
            rules.append((parts[0], parts[1].strip(), parts[2].strip()))
    return rules


def read_jobs(path):
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    pages = data if isinstance(data, list) else [data]
    jobs, total = [], 0
    for p in pages:
        if not isinstance(p, dict) or not isinstance(p.get("jobs"), list):
            raise ValueError(f"{path}: not the jobs API's answer")
        jobs.extend(p["jobs"])
        total = max(total, int(p.get("total_count") or 0))
    if total > len(jobs):   # a job not read could be a failure off the list (review of PIPE-247b, Nit 2)
        raise ValueError(f"{path}: {total} jobs, only {len(jobs)} read")
    return jobs


def clean(name):
    """A job name as printed: letters, digits, spaces and plain marks only, at most 120 characters. A fork's own ci.yml
    names its jobs, so a newline or "::" must never reach the log as a workflow command (review of PIPE-247b, Nit 1)."""
    return re.sub(r"[^A-Za-z0-9 ()._,/-]", "?", name)[:120]


def kind_of(rules, workflow, job):
    for kind, wf, pat in rules:
        if wf == workflow and fnmatch.fnmatchcase(job, pat):
            return kind
    return None


def decide(rules, jobs, workflow, attempt, event, branch, conclusion):
    if conclusion != "failure":
        return f"no: the run ended {conclusion or 'unknown'}, not failure"
    if attempt != "1":
        return f"no: attempt {attempt} (only a first attempt is re-run, once)"
    if event != "pull_request":
        return f"no: event {event or 'unknown'} (only a pull request's run)"
    if branch.startswith("mergify/"):
        return "no: a merge-queue batch (Mergify splits a failed batch at once)"
    failed = [str(j.get("name", "")) for j in jobs if j.get("conclusion") in ("failure", "timed_out", "cancelled")]
    if not failed:
        return "no: no failed job found"
    off = [j for j in failed if kind_of(rules, workflow, j) is None]
    if off:
        return "no: off the list: " + ", ".join(sorted(set(clean(j) for j in off)))
    if not any(kind_of(rules, workflow, j) == "rerun" for j in failed):
        return "no: only report jobs failed (nothing on the rerun list)"
    return "rerun: " + ", ".join(sorted(set(clean(j) for j in failed)))


def main():
    a = argparse.ArgumentParser()
    for k in ("list", "jobs", "workflow", "attempt", "event", "branch", "conclusion"):
        a.add_argument("--" + k, required=True)
    o = a.parse_args()
    try:
        rules = read_list(o.list)
        jobs = read_jobs(o.jobs)
    except (OSError, ValueError) as e:
        print(f"error: {e}", file=sys.stderr)
        return 2
    print(decide(rules, jobs, o.workflow, o.attempt, o.event, o.branch, o.conclusion))
    return 0


if __name__ == "__main__":
    sys.exit(main())
