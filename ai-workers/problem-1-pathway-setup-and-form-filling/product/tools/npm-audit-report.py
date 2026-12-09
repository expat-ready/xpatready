#!/usr/bin/env python3
"""npm audit of the studio package, counted (P-776's condition: npm ci and npm audit in CI on the package; Lead 25, 24 Nov).
Reads two `npm audit --json` answers, the PR's and the base's: the PR's count by severity, and the packages with a finding
the base does not have (or a more severe one). With --block (L-PIPE9 P7, P-946: ci job gates) such a package fails the
check, exit 1; a finding the base already has is a warning, so a new advisory on an old package never stops every PR
(the nightly reports it). Main had 0 findings when it became blocking (7 Dec 2026).
   python3 -I product/tools/npm-audit-report.py --head head.json [--base base.json] [--summary FILE] [--block]
An answer that is no audit (network, registry error, cut) is said, exit 2, never "0 findings". Test: check-npm-audit-report.sh (--block needs --base)."""
import argparse, json, re, sys
ORDER = ("critical", "high", "moderate", "low", "info")


def safe(s, n=80):
    return re.sub(r"[^ -~]+", " ", str(s)).replace("::", ": :").replace("##[", "# #[").replace("|", "/").replace("<", "&lt;").replace("`", "'")[:n]


def read(path):
    d = json.load(open(path, encoding="utf-8"))
    e = d.get("error") if isinstance(d, dict) else {}
    if not isinstance(d, dict) or e or "metadata" not in d:      # npm's failures: {"error":{"code","summary"}} or {"message","uri"}
        raise ValueError("no audit answer: " + safe((e or {}).get("summary") or (e or {}).get("code") or (d.get("message") if isinstance(d, dict) else "") or "fields missing", 120))
    c, v = d["metadata"]["vulnerabilities"], d["vulnerabilities"]
    if not isinstance(v, dict) or not all(isinstance(c.get(k), int) for k in (*ORDER, "total")):
        raise ValueError("no audit answer: fields missing")
    if len(v) != c["total"]:
        raise ValueError(f"total {c['total']} but {len(v)} packages")
    return c, {k: x["severity"] for k, x in v.items()}


def main():
    a = argparse.ArgumentParser(); a.add_argument("--head", required=True); a.add_argument("--base"); a.add_argument("--summary"); a.add_argument("--block", action="store_true"); o = a.parse_args()
    if o.block and not o.base:
        a.error("--block needs --base")
    mode = "blocking" if o.block else "report only"
    c, v = read(o.head); counts = ", ".join(f"{c[k]} {k}" for k in ORDER if c[k]) or "none"
    line = f"npm audit (studio, {mode}): {c['total']} packages with a finding ({counts})"
    rows, warn, new = [], "", {}
    if o.base:
        try:
            b, w = read(o.base)
            new = {k: s for k, s in v.items() if k not in w or ORDER.index(s) < ORDER.index(w[k])}
            line += f"; the base has {b['total']}; {len(new)} new or more severe here, {len([k for k in w if k not in v])} gone"
            order = sorted(new.items(), key=lambda x: (ORDER.index(x[1]), x[0]))
            rows = [f"| `{safe(k)}` | {s} |" for k, s in order]
            warn = f"{len(new)} packages with a new or more severe finding than the base: " + ", ".join(safe(k, 40) for k, _ in order[:5]) if new else ""
        except Exception as e:
            line += "; the base could not be read"; warn = f"the base's audit could not be read ({type(e).__name__}: {safe(e)})"
            if o.block:
                raise
    print(line)
    if warn:
        print(f"::{'error' if o.block and new else 'warning'} title=npm audit (P-776, {mode})::{warn}")
    if o.summary:
        with open(o.summary, "a", encoding="utf-8") as fh:
            fh.write(f"### {line}\n" + ("\n| New or more severe | Severity |\n|---|---|\n" + "\n".join(rows[:50]) + "\n" if rows else "") + (f"\n{len(rows) - 50} more.\n" if len(rows) > 50 else ""))
    if o.block and new:
        print(f"FAIL  npm audit: {len(new)} package(s) with a finding the base does not have; update or replace them (npm audit fix, or a pinned override with its reason)")
        sys.exit(1)


try:
    main()
except Exception as e:
    m = f"npm audit (studio): not read ({type(e).__name__}: {safe(e, 160)}): the findings were not counted"
    print(("::error" if "--block" in sys.argv else "::warning") + " title=npm audit (P-776)::" + m)
    f = sys.argv[sys.argv.index("--summary") + 1] if "--summary" in sys.argv[:-1] else ""
    if f:
        with open(f, "a", encoding="utf-8") as fh:
            fh.write(f"### {m}\n")
    sys.exit(2)
