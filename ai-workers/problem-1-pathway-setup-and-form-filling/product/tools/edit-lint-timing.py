#!/usr/bin/env python3
"""LR-181 follow-up: time the edit-time eslint hook the way #4043 timed LR-083's, on every studio source file.

It runs the hook itself (edit-lint.sh --hook, the exact command .claude/settings.json runs, with the hook's JSON on stdin)
once per file, cold (a fresh eslint each time, no cache), largest files first, and says whether every timed file is under
the bar. The files are the ones the hook lints: prototype/studio .ts .tsx .js .mjs .cjs .mts .cts, not node_modules,
evidence, dist or .d.ts. Python, not bash, so it runs the same on the Mac (no `date +%s%N`, no `find -printf` there).
Needs the studio's node_modules (npm ci in prototype/studio). US$0, no network.   Test: check-edit-lint-timing.sh.
  python3 product/tools/edit-lint-timing.py [N=40 largest files | all] [BAR seconds=2]
Prints one line per file (seconds, lines, path), then
  "edit-lint timing: max X s (file) over N files, bar B s: PASS|FAIL".
Exit 0 PASS, 1 FAIL, 2 cannot run (no eslint, no edit config, no hook, bad arguments).
"""
import json
import os
import subprocess
import sys
import time

TOOLS = os.path.dirname(os.path.abspath(__file__))
HOOK = os.path.join(TOOLS, "edit-lint.sh")
STUDIO = os.path.realpath(os.path.join(TOOLS, "..", "..", "prototype", "studio"))
EXTS = (".ts", ".tsx", ".js", ".mjs", ".cjs", ".mts", ".cts")
SKIP_DIRS = {"node_modules", "dist"}


def source_files():
    """The studio files the hook lints, as (size, relative path), largest first."""
    found = []
    for root, dirs, files in os.walk(STUDIO):
        rel_root = os.path.relpath(root, STUDIO)
        dirs[:] = sorted(d for d in dirs if d not in SKIP_DIRS and not (rel_root == "." and d == "evidence"))
        for name in files:
            if name.endswith(EXTS) and not name.endswith(".d.ts"):
                path = os.path.join(root, name)
                found.append((os.path.getsize(path), os.path.relpath(path, STUDIO)))
    return sorted(found, key=lambda f: (-f[0], f[1]))


def main(argv):
    n = argv[1] if len(argv) > 1 else "40"
    try:
        bar = float(argv[2]) if len(argv) > 2 else 2.0
        limit = None if n == "all" else int(n)
    except ValueError:
        print("usage: edit-lint-timing.py [N | all] [BAR seconds]")
        return 2
    eslint = os.path.join(STUDIO, "node_modules", ".bin", "eslint")
    for need, what in ((eslint, "eslint under prototype/studio/node_modules (run npm ci there)"),
                       (os.path.join(STUDIO, "eslint.edit.config.js"), "prototype/studio/eslint.edit.config.js"),
                       (HOOK, "product/tools/edit-lint.sh")):
        if not os.path.isfile(need):
            # The hook exits 0 at once without these, which would time as a fast PASS: refuse instead.
            print(f"edit-lint timing: no {what}; nothing was timed")
            return 2
    files = source_files()[:limit]
    worst, worst_t = "", 0.0
    for _, rel in files:
        payload = json.dumps({"tool_name": "Edit", "tool_input": {"file_path": os.path.join(STUDIO, rel)}})
        t0 = time.perf_counter()
        subprocess.run(["bash", HOOK, "--hook"], input=payload, text=True, capture_output=True)
        t = time.perf_counter() - t0
        with open(os.path.join(STUDIO, rel), "rb") as fh:
            lines = sum(1 for _ in fh)
        print(f"{t:6.2f} s {lines:6d} lines  {rel}", flush=True)
        if t > worst_t:
            worst, worst_t = rel, t
    verdict = "PASS" if files and worst_t < bar else "FAIL"
    print(f"edit-lint timing: max {worst_t:.2f} s ({worst or 'no file'}) over {len(files)} files, bar {bar:g} s: {verdict}")
    return 0 if verdict == "PASS" else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
