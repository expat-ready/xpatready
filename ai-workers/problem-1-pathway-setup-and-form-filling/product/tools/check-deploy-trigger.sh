#!/usr/bin/env bash
# L-PIPE10 (Lead 59, 8 Dec 2026): staging deploys itself on each merge to main. Proves deploy.yml's start rules:
#   T1  the gate step, run as the job runs it (bash, the real step text): passes push and workflow_dispatch on
#       refs/heads/main; fails, in words, on another branch, a tag, a pull request, a schedule, another repository and a
#       wrong staging role ARN (the repository, main-only and role-ARN checks are kept)
#   T2  the push filter: main only, no tags; an app change or a deploy.yml change starts a run, a records-only, qa-only
#       or other-workflow change starts none (GitHub's glob rules: ** crosses folders, * does not)
#   T3  the production job's if:, evaluated: skipped on every push, runs only by hand with its role variable set, and
#       keeps environment: production (P-875)
#   T4  AWS trust unchanged: the staging and build jobs name no environment (their token's subject stays
#       ref:refs/heads/main, deploy-access.ts DEPLOY_SUBJECTS); build and staging queue one at a time,
#       cancel-in-progress false, in their own groups (P-371)
# US$0, no network, no AWS.   bash product/tools/check-deploy-trigger.sh [deploy.yml]
set -u
ROOT="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)" || exit 2
WF="${1:-$ROOT/.github/workflows/deploy.yml}"
[ -f "$WF" ] || { echo "no $WF: nothing was checked"; exit 2; }
python3 -c 'import yaml' 2>/dev/null || { echo "PyYAML is missing; nothing was checked"; exit 2; }
cd "$ROOT" || exit 2
python3 -I - "$WF" <<'PY'
import os, re, subprocess, sys, tempfile, yaml
wf = sys.argv[1]
w = yaml.safe_load(open(wf))
on = w.get("on", w.get(True))
jobs = w["jobs"]
res = {"pass": 0, "fail": 0}
def ok(name, cond, detail=""):
    res["pass" if cond else "fail"] += 1
    print(("PASS  " if cond else "FAIL  ") + name + ("" if cond else " — " + detail))

# T1: the gate step, run under bash with the event and ref a run would carry
gate = [s for s in jobs["gate"]["steps"] if s.get("id") == "check"]
ok("T1 the gate has its check step", len(gate) == 1)
ROLE = "arn:aws:iam::123456789012:role/xr-github-deploy-staging"
def gate_run(event, ref, repo="expat-ready/xpatready", role=ROLE, prod=""):
    with tempfile.TemporaryDirectory() as t:
        env = dict(os.environ, REPO=repo, EVENT=event, REF=ref, SHA="a" * 40, STAGING_ROLE=role, PRODUCTION_ROLE=prod,
                   GITHUB_OUTPUT=os.path.join(t, "out"), RUNNER_TEMP=t)
        p = subprocess.run(["bash", "-e", "-c", gate[0]["run"]], env=env, capture_output=True, text=True)
        return p.returncode, p.stdout + p.stderr
for ev, ref in [("push", "refs/heads/main"), ("workflow_dispatch", "refs/heads/main")]:
    rc, out = gate_run(ev, ref)
    ok(f"T1 gate passes {ev} on {ref} (exit {rc})", rc == 0 and f"({ev} on {ref})" in out, out.strip())
for ev, ref, why in [("push", "refs/heads/feature", "refused:"), ("workflow_dispatch", "refs/heads/feature", "refused:"),
                     ("push", "refs/tags/v1", "refused:"), ("pull_request", "refs/heads/main", "refused:"),
                     ("pull_request_target", "refs/heads/main", "refused:"), ("schedule", "refs/heads/main", "refused:"),
                     ("push", "refs/heads/main-x", "refused:")]:
    rc, out = gate_run(ev, ref)
    ok(f"T1 gate refuses {ev} on {ref} (exit {rc})", rc == 1 and why in out, out.strip())
rc, out = gate_run("push", "refs/heads/main", repo="someone/fork")
ok(f"T1 gate refuses a push to main in another repository (exit {rc})", rc == 1 and "not someone/fork" in out, out.strip())
rc, out = gate_run("push", "refs/heads/main", role="arn:aws:iam::123456789012:role/xr-github-deploy-production")
ok(f"T1 gate refuses a wrong staging role ARN on a push (exit {rc})", rc == 1 and "AWS_STAGING_DEPLOY_ROLE_ARN" in out, out.strip())

# T2: the push filter
push = (on or {}).get("push") or {}
ok("T2 push is on main only (branches: [main], no tags, no ignore lists)",
   push.get("branches") == ["main"] and not ({"tags", "tags-ignore", "branches-ignore", "paths-ignore"} & set(push)), str(push))
ok("T2 dispatch by hand is kept", "workflow_dispatch" in (on or {}), str(on))
def glob_re(g):  # GitHub filter globs: ** any characters, * any but /, ? one but /
    out = ""; i = 0
    while i < len(g):
        if g.startswith("**", i): out += ".*"; i += 2
        elif g[i] == "*": out += "[^/]*"; i += 1
        elif g[i] == "?": out += "[^/]"; i += 1
        else: out += re.escape(g[i]); i += 1
    return re.compile(out + r"\Z")
pats = [glob_re(p) for p in push.get("paths", [])]
def starts(files): return any(p.match(f) for f in files for p in pats)
S = "ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio"
PR = "ai-workers/problem-1-pathway-setup-and-form-filling/product"
ok("T2 the filter's studio path is the workflow's STUDIO", f"{w['env']['STUDIO']}/**" in push.get("paths", []), str(push.get("paths")))
for files, want, name in [
    ([f"{S}/apps/api/src/main.ts"], True, "an app change"),
    ([f"{S}/Dockerfile"], True, "the Dockerfile"),
    ([f"{S}/prisma/migrations/20261208_x/migration.sql"], True, "a migration"),
    ([".github/workflows/deploy.yml"], True, "deploy.yml itself"),
    ([f"{PR}/STATE.md", f"{S}/apps/web/src/App.tsx"], True, "records and an app change together"),
    ([f"{PR}/STATE.md", f"{PR}/BACKLOG.md"], False, "records only"),
    ([f"{PR}/qa/reports/2026-12-08-after-merge.md", f"{PR}/qa/reviews/x.pr-body.md"], False, "qa only"),
    ([".github/workflows/ci.yml"], False, "another workflow"),
    ([f"{PR}/tools/check-deploy-trigger.sh"], False, "a product tool"),
    (["ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio-notes.md"], False, "a sibling of the studio folder")]:
    ok(f"T2 a push with {name} {'starts a deploy' if want else 'starts none'}", starts(files) == want, str(files))

# T3: production's if:, evaluated
prod = jobs["production"]
cond = prod.get("if", "")
def ev(event, role):
    py = cond.replace("github.event_name", repr(event)).replace("vars.AWS_PRODUCTION_DEPLOY_ROLE_ARN", repr(role))
    py = py.replace("&&", " and ").replace("||", " or ")
    if re.search(r"[A-Za-z_]+\.[A-Za-z_]", py.replace("'", "")) or "(" in py: return None  # an unknown term: not evaluated
    return eval(py, {"__builtins__": {}}, {})
R = "arn:aws:iam::123456789012:role/xr-github-deploy-production"
for event, role, want in [("push", R, False), ("push", "", False), ("workflow_dispatch", R, True), ("workflow_dispatch", "", False)]:
    got = ev(event, role)
    ok(f"T3 production {'runs' if want else 'is skipped'} on {event} with the role variable {'set' if role else 'empty'}", got is want, f"if: {cond} -> {got}")
ok("T3 production keeps environment: production (P-875)", prod.get("environment") == "production", str(prod.get("environment")))
ok("T3 production still needs staging", "staging" in prod.get("needs", []), str(prod.get("needs")))

# T4: trust subject and queueing
for j in ("gate", "build", "staging"):
    ok(f"T4 {j} names no environment (subject stays ref:refs/heads/main)", "environment" not in jobs[j], str(jobs[j].get("environment")))
trust = open(os.path.join(S, "deploy/cdk/lib/deploy-access.ts")).read()
ok("T4 staging's role still trusts only ref:refs/heads/main", "staging: [`${SUBJECT_PREFIX}:ref:refs/heads/main`]," in trust, "deploy-access.ts DEPLOY_SUBJECTS changed")
cb, cs = jobs["build"].get("concurrency") or {}, jobs["staging"].get("concurrency") or {}
ok("T4 staging queues in deploy-staging, never cancelling the one deploying", cs == {"group": "deploy-staging", "cancel-in-progress": False}, str(cs))
ok("T4 build queues one at a time, never cancelling the one building", cb.get("cancel-in-progress") is False and bool(cb.get("group")), str(cb))
ok("T4 build's group is not staging's (a waiting build must not replace a waiting staging job)", cb.get("group") != cs.get("group"), str(cb))
ok("T4 no workflow-level concurrency (production's wait for approval must not hold staging deploys)", "concurrency" not in w, str(w.get("concurrency")))
print(f"{res['pass']} passed, {res['fail']} failed")
sys.exit(1 if res["fail"] else 0)
PY
