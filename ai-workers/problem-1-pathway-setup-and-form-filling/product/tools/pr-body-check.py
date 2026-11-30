#!/usr/bin/env python3
"""pr-rules in the lane (throughput panel change 8, 30 Nov; lab lane L2 under P-872). pr-rules.yml checks a PR's body
only after the push, so a lane learned of a missing line (LR-138's Mutation line left 5-7 drafts red) a round later.
This runs, before `gh pr create`, `gh pr edit` and `git push`, the body checks of pr-rules.yml ITSELF: it reads the
workflow, takes every step of job pr-rules whose script reads the body or the title ($BODY, $TITLE), and runs that
script as written (bash -eo pipefail, as GitHub does), with the body file as BODY. No copy of a rule lives here: a step
added to or changed in pr-rules.yml is run the next time, and a step this tool cannot run is named, never skipped quietly.
  * Values GitHub gives at the run: ${{ github.repository }} and ${{ github.event.pull_request.number }} become a local
    stand-in; HEAD^1 (the merge commit's main side) becomes --base (default: the merge-base with origin/main). The PR's
    file list (gh api .../pulls/N/files) and labels come from a stand-in gh answering from `git diff <base>...HEAD`
    (or --files), and --label; any other gh call fails the step (fail closed). Step env with other ${{ }} values is left
    out (GH_TOKEN). Records-only (records-only.sh on the file list, as the rec step): steps that skip on records skip.
  * A step whose if: holds anything but !cancelled() and the records test (a draft or event condition) is listed as
    "not run here" with its name; so is a step whose script still holds a ${{ }} after the stand-ins.
Usage (from anywhere in the clone):
  python3 -I product/tools/pr-body-check.py --body <file> [--title "<title>"] [--base <ref>] [--files <paths file>]
         [--label "size: exception"] [--list]
  --list prints the steps it would run and those it cannot, and exits 0.
Exit 0: every body step passed (warnings shown); 1: a step failed (its output and name shown); 2: it cannot read its
input (no body file, no pr-rules.yml, no git), said, never "ok" (LR-043). Test: product/tools/check-pr-body-check.sh."""
import argparse, json, os, re, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
OK_IF = re.compile(r"^\$\{\{\s*(!cancelled\(\)(\s*&&\s*)?)?(steps\.rec\.outputs\.records != 'yes')?\s*\}\}$")
READS = re.compile(r'"\$(BODY|TITLE)"')
GH_SHIM = r'''#!/usr/bin/env python3
import json, os, re, subprocess, sys
a = sys.argv[1:]
jq = a[a.index("--jq") + 1] if "--jq" in a else None
paths = [x for x in a if x.startswith("repos/")]
if a[:1] != ["api"] or len(paths) != 1:
    sys.exit("gh (pr-body-check stand-in): only the PR's file list and labels are answered here: " + " ".join(a))
p = paths[0].split("?")[0]
if re.search(r"/pulls/0/files$", p): data = open(os.environ["PRB_FILES_JSON"]).read()
elif re.search(r"/issues/0/labels$", p): data = open(os.environ["PRB_LABELS_JSON"]).read()
else: sys.exit("gh (pr-body-check stand-in): not answered locally: " + p)
if jq is None: sys.stdout.write(data); sys.exit(0)
sys.exit(subprocess.run(["jq", "-r", jq], input=data, text=True).returncode)
'''


def die(msg):
    print(f"pr-body-check: {msg}: nothing was checked (exit 2)", file=sys.stderr)
    sys.exit(2)


def git(*a, root):
    r = subprocess.run(["git", *a], cwd=root, capture_output=True, text=True)
    if r.returncode:
        die(f"git {' '.join(a)} failed: {r.stderr.strip()[:200]}")
    return r.stdout


def file_list(root, base, files_arg):
    """GitHub's PR file list shape: filename, previous_filename (a rename), additions, deletions."""
    if files_arg:
        try:
            names = [l.strip() for l in open(files_arg, encoding="utf-8") if l.strip()]
        except OSError as e:
            die(f"cannot read --files {files_arg}: {e}")
        return [{"filename": n, "additions": 0, "deletions": 0} for n in names]
    counts = {}
    for l in git("diff", "--numstat", "--no-renames", f"{base}...HEAD", root=root).splitlines():
        a, d, n = l.split("\t", 2)
        counts[n] = (int(a) if a.isdigit() else 0, int(d) if d.isdigit() else 0)
    out = []
    for l in git("diff", "--name-status", "-M", f"{base}...HEAD", root=root).splitlines():
        parts = l.split("\t")
        if parts[0].startswith("R") and len(parts) == 3:
            a, d = counts.get(parts[2], (0, 0))
            out.append({"filename": parts[2], "previous_filename": parts[1], "additions": a, "deletions": d})
        elif len(parts) >= 2:
            a, d = counts.get(parts[1], (0, 0))
            out.append({"filename": parts[1], "additions": a, "deletions": d})
    return out


def plan(wf):
    """(run, skipped): the body steps this runs, as (name, if, env, script); the ones it cannot, as (name, reason)."""
    import yaml  # PyYAML, as write-token.py and check-comment-run.sh
    try:
        d = yaml.safe_load(open(wf, encoding="utf-8"))
        steps = d["jobs"]["pr-rules"]["steps"]
    except Exception as e:  # noqa: BLE001 - any unreadable workflow is exit 2
        die(f"cannot read the steps of job pr-rules in {wf}: {e}")
    run, skipped = [], []
    for s in steps:
        script, name = str(s.get("run") or ""), str(s.get("name") or s.get("id") or "?")
        if not READS.search(script):
            continue
        cond = str(s.get("if") or "${{ !cancelled() }}").strip()
        if not OK_IF.match(cond):
            skipped.append((name, f"its condition needs GitHub's event ({cond})"))
            continue
        script = (script.replace("${{ github.repository }}", "local/repo")
                  .replace("${{ github.event.pull_request.number }}", "0"))
        if "${{" in script:
            skipped.append((name, "its script needs a value only GitHub has (${{ }})"))
            continue
        env = {k: str(v) for k, v in (s.get("env") or {}).items() if "${{" not in str(v)}
        run.append((name, cond, env, script))
    return run, skipped


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--body", required=True)
    ap.add_argument("--title", default="")
    ap.add_argument("--base", default="")
    ap.add_argument("--files", default="")
    ap.add_argument("--label", action="append", default=[])
    ap.add_argument("--list", action="store_true")
    o = ap.parse_args(argv)
    r = subprocess.run(["git", "rev-parse", "--show-toplevel"], cwd=HERE, capture_output=True, text=True)
    if r.returncode:
        die("not inside a git clone")
    root = r.stdout.strip()
    wf = os.path.join(root, ".github", "workflows", "pr-rules.yml")
    if not os.path.isfile(wf):
        die(f"no {wf}")
    steps, skipped = plan(wf)
    if not steps:
        die("pr-rules.yml has no step that reads the body: the workflow changed shape")
    if o.list:
        for n, *_ in steps:
            print(f"run   {n}")
        for n, why in skipped:
            print(f"skip  {n}: {why}")
        return 0
    try:
        body = open(o.body, encoding="utf-8").read()
    except OSError as e:
        die(f"cannot read the body file {o.body}: {e}")
    if shutil.which("jq") is None:
        die("jq is not installed (the stand-in gh runs the steps' --jq filters through it)")
    base = o.base or git("merge-base", "origin/main", "HEAD", root=root).strip()
    base = git("rev-parse", "--verify", f"{base}^{{commit}}", root=root).strip()
    files = file_list(root, base, o.files)
    tmp = tempfile.mkdtemp(prefix="pr-body-check-")
    try:
        bindir = os.path.join(tmp, "bin"); os.mkdir(bindir)
        with open(os.path.join(bindir, "gh"), "w") as f:
            f.write(f"#!{sys.executable}\n" + GH_SHIM.split("\n", 1)[1])
        os.chmod(os.path.join(bindir, "gh"), 0o755)
        fj, lj = os.path.join(tmp, "files.json"), os.path.join(tmp, "labels.json")
        json.dump(files, open(fj, "w")); json.dump([{"name": n} for n in o.label], open(lj, "w"))
        names = "\n".join(p for f in files for p in (f["filename"], f.get("previous_filename")) if p) + "\n"
        rec = subprocess.run(["bash", os.path.join(HERE, "records-only.sh"), "is-records", "--files"], cwd=root, input=names,
                             capture_output=True, text=True).stdout.strip() or "no"
        T = os.path.relpath(HERE, root)
        print(f"pr-body-check: pr-rules.yml's {len(steps)} body step(s) on {o.body}, {len(files)} changed file(s) against {base[:9]}, records only: {rec}")
        failed = 0
        for name, cond, senv, script in steps:
            if rec == "yes" and "records != 'yes'" in cond:
                print(f"skip  {name} (records-only PR)")
                continue
            env = {**os.environ, **senv, "BODY": body.rstrip("\n"), "TITLE": o.title, "T": T, "PATH": bindir + os.pathsep + os.environ.get("PATH", ""),
                   "RUNNER_TEMP": tmp, "GITHUB_STEP_SUMMARY": os.path.join(tmp, "summary.md"), "GITHUB_OUTPUT": os.path.join(tmp, "out"),
                   "GH_TOKEN": "local", "PRB_FILES_JSON": fj, "PRB_LABELS_JSON": lj}
            script = script.replace("HEAD^1", base)
            p = subprocess.run(["bash", "--noprofile", "--norc", "-eo", "pipefail", "-c", script], cwd=root, env=env, capture_output=True, text=True)
            text = (p.stdout + p.stderr).strip()
            warn = "::warning" in text
            print(f"{'FAIL' if p.returncode else 'WARN' if warn else 'PASS'}  {name}" + (f" (exit {p.returncode})" if p.returncode else ""))
            if p.returncode or warn:
                for l in text.splitlines()[-15:]:
                    print(f"      {l}")
            failed += p.returncode != 0
        for n, why in skipped:
            print(f"not run here  {n}: {why}")
        print(f"pr-body-check: {'FAIL, ' + str(failed) + ' step(s) red: fix the body before the push' if failed else 'PASS'}")
        return 1 if failed else 0
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())
