#!/usr/bin/env python3
"""DEMO-SCRIPT (CR-837): every scene of the demo script is backed by capabilities that are Works and journeys that exist.

Reads the Scenes table of design/demo-script-2026-12.md and qa/CAPABILITIES.md as it is on a git ref (origin/main by
default). For each scene: every id in "Backed by" (R1.n or Cn.n) must be Works, and every path in "Journey" must exist
under prototype/studio/ and be a walk (tests/journeys/j_*.ts), a pack (acceptance/*.test.ts) or a check
(tests/check_*.ts). Exactly one scene may say "Concept" in "Backed by" (P-990 D2: the AI-worker layer as a labelled
concept scene); its Scene cell must say "Concept: not built".
  python3 -I product/tools/demo-script-check.py                       # script on disk, capabilities on origin/main
  python3 -I product/tools/demo-script-check.py --ref HEAD --script /tmp/mutated.md
Exit 0 all scenes pass; 1 a scene fails (named); 2 usage or an unreadable file.
"""
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
PRODUCT = HERE.parent
STUDIO = PRODUCT.parent / "prototype" / "studio"
CAPS_PATH = "ai-workers/problem-1-pathway-setup-and-form-filling/product/qa/CAPABILITIES.md"
STATUSES = ("Works", "Partial", "Broken", "Not built", "Not tested")
ID = re.compile(r"^(R1\.[0-9]+|C[0-9]+\.[0-9]+)$")
JOURNEY = re.compile(r"^(tests/journeys/j_[0-9]+\.ts|acceptance/[A-Za-z0-9.\-]+\.test\.ts|tests/check_[a-z0-9_]+\.(ts|cjs))$")


def arg(name, default):
    a = sys.argv[1:]
    return a[a.index(name) + 1] if name in a and a.index(name) + 1 < len(a) else default


def cells(line):
    return [x.strip() for x in line.strip().strip("|").split("|")] if line.lstrip().startswith("|") else []


def read_caps(text):
    """capability id -> status: the first cell after the id's description that is a status word."""
    caps = {}
    for line in text.split("\n"):
        c = cells(line)
        if len(c) > 4 and ID.match(c[0]):
            caps[c[0]] = next((x for x in c[2:6] if x in STATUSES), "unknown")
    return caps


def read_scenes(text):
    rows, header = [], None
    in_scenes = False
    for line in text.split("\n"):
        if line.startswith("## "):
            in_scenes = line.strip() == "## Scenes"
            continue
        c = cells(line)
        if not in_scenes or not c:
            continue
        if header is None:
            header = c
            continue
        if set("".join(c)) <= set("-: "):
            continue
        rows.append(dict(zip(header, c)))
    return header or [], rows


def main():
    script = Path(arg("--script", str(PRODUCT / "design" / "demo-script-2026-12.md")))
    ref = arg("--ref", "origin/main")
    try:
        text = script.read_text()
    except OSError as e:
        print(f"usage: cannot read the script {script}: {e}")
        return 2
    git = subprocess.run(["git", "-C", str(PRODUCT), "show", f"{ref}:{CAPS_PATH}"], capture_output=True, text=True)
    if git.returncode != 0:
        print(f"usage: cannot read {CAPS_PATH} on {ref}: {git.stderr.strip()}")
        return 2
    caps = read_caps(git.stdout)
    header, scenes = read_scenes(text)
    need = ["#", "Scene", "URL on the golden copy", "What to click", "What the viewer sees", "Words (voice-over)", "Backed by", "Journey"]
    missing = [h for h in need if h not in header]
    if missing or not scenes:
        print(f"FAIL  the Scenes table lacks {missing or 'rows'}")
        return 1
    fails, concepts = [], []
    for s in scenes:
        n, name = s.get("#", "?"), s.get("Scene", "")
        for h in need[1:6]:
            if not s.get(h):
                fails.append(f"scene {n} ({name}): empty \"{h}\"")
        backed = [x.strip() for x in s.get("Backed by", "").split(",") if x.strip()]
        if backed == ["Concept"]:
            concepts.append(n)
            if "Concept: not built" not in name:
                fails.append(f"scene {n} ({name}): a concept scene must say \"Concept: not built\" in its Scene cell")
            print(f"PASS  scene {n} {name}: the one labelled concept scene")
            continue
        bad = []
        if not backed:
            bad.append("no capability in Backed by")
        for cap in backed:
            st = caps.get(cap) if ID.match(cap) else None
            if st != "Works":
                bad.append(f"{cap} is {st or 'not a capability row'} on {ref}")
        journeys = [x.strip().strip("`") for x in s.get("Journey", "").split(",") if x.strip()]
        if not journeys:
            bad.append("no journey")
        for j in journeys:
            if not JOURNEY.match(j):
                bad.append(f"{j} is not a walk, pack or check path")
            elif not (STUDIO / j).is_file():
                bad.append(f"{j} does not exist")
        if bad:
            fails.append(f"scene {n} ({name}): " + "; ".join(bad))
        else:
            print(f"PASS  scene {n} {name}: {', '.join(backed)} Works; {len(journeys)} journey file(s)")
    if len(concepts) > 1:
        fails.append(f"more than one concept scene: {', '.join(concepts)} (P-990 D2 allows one)")
    for f in fails:
        print(f"FAIL  {f}")
    print(f"{'PASS' if not fails else 'FAIL'}  {len(scenes)} scenes, {len(fails)} failing, capabilities read on {ref}")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
