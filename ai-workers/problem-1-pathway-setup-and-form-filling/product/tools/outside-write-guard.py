#!/usr/bin/env python3
"""LR-155 slice (memory-enforcement audit 27 Nov, row 8; AGENTS rule 1): no pull request, issue, comment, push or other
GitHub write in a repository outside our own organisation (the team's repositories are read-only), and no email sent.

PreToolUse hook on Bash and on MCP tools (matcher ^mcp__). Refuses:
* Bash: `gh pr|issue|release|repo|label <write verb>`, `gh api` that writes (-X/--method other than GET, or a field
  -f/-F/--field/--raw-field/--input without -X GET) and `git push`, when the target repository's owner is not ours. The
  target: -R/--repo, a github.com URL or repos/<owner>/<repo> path in the segment, GH_REPO, else the origin of the folder
  the command runs in (`cd X`, `git -C X` are followed). A target that cannot be told passes (fails open).
* GitHub MCP writes (create_*, update_*, add_*, delete_*, merge_*, push_files, issue_write, fork_repository, …) whose
  `owner` is not ours. Reads pass.
* Any MCP tool that sends, replies to or forwards mail (a Gmail, Outlook or other mail connector).
Ours: XR_OWN_OWNERS (comma list), default expat-ready. Exit 0 always; a deny is the JSON on stdout. Also by hand:
  python3 outside-write-guard.py --hook < hook.json
Test: check-outside-write-guard.sh. US$0, no network."""
import json, os, re, shlex, subprocess, sys

OURS = {o.strip().lower() for o in os.environ.get("XR_OWN_OWNERS", "expat-ready").split(",") if o.strip()}
GH_WRITE = {"pr": {"create", "comment", "edit", "close", "reopen", "merge", "review", "ready", "lock", "unlock"},
            "issue": {"create", "comment", "edit", "close", "reopen", "delete", "transfer", "lock", "unlock", "pin", "unpin"},
            "release": {"create", "edit", "delete", "upload"}, "label": {"create", "edit", "delete", "clone"},
            "repo": {"create", "edit", "delete", "rename", "archive", "fork"}}
MCP_GH_WRITE = re.compile(r"^mcp__[^_].*?__(create_|update_|add_|delete_|merge_|push_files$|issue_write$|sub_issue_write$|"
                          r"pull_request_review_write$|fork_repository$|request_copilot_review$|resolve_review_thread$|"
                          r"unresolve_review_thread$|actions_run_trigger$|enable_pr_auto_merge$|disable_pr_auto_merge$)")
MAIL = re.compile(r"^mcp__.*(gmail|mail|outlook|smtp).*__.*(send|reply|forward)|^mcp__.*__(send|reply_to|forward)_?(an_)?(e?mail|message_email)",
                  re.I)
URL = re.compile(r"github\.com[/:]([A-Za-z0-9_.-]+)/[A-Za-z0-9_.-]+|(?:^|[\s/'\"])repos/([A-Za-z0-9_.-]+)/[A-Za-z0-9_.-]+")


def deny(why):
    print(json.dumps({"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "deny",
        "permissionDecisionReason": f"Rule AGENTS-1: {why} The team's repositories are read-only and no email is sent "
        "(AGENTS.md rule 1, audit 27 Nov row 8). Fix: write only in expat-ready repositories; a message for the team goes "
        "to the founder as a draft in the PR or the records, never sent from here."}}))


def ours(owner):
    return owner is None or owner.lower() in OURS


def origin_owner(folder, remote="origin"):
    try:
        url = subprocess.run(["git", "-C", folder, "remote", "get-url", remote], capture_output=True, text=True, timeout=5).stdout
    except (OSError, subprocess.SubprocessError):
        return None
    m = URL.search(url.strip())
    return (m.group(1) or m.group(2)) if m else None


def segments(cmd):
    """Top-level commands, split at ; & | and newlines outside quotes (a ; in a commit message is text)."""
    out, cur, q = [], "", None
    for ch in cmd:
        if q:
            cur += ch; q = None if ch == q else q
        elif ch in "'\"":
            cur += ch; q = ch
        elif ch in ";&|\n":
            out.append(cur); cur = ""
        else:
            cur += ch
    return [s for s in out + [cur] if s.strip()]


def words(seg):
    try:
        return shlex.split(seg)
    except ValueError:
        return seg.split()


def target(w, seg, env_repo):
    """The owner a gh command writes to, from -R/--repo, a URL or repos/ path, then GH_REPO; None = this folder's origin."""
    for i, x in enumerate(w):
        if x in ("-R", "--repo") and i + 1 < len(w):
            return w[i + 1].split("/")[-2] if w[i + 1].count("/") >= 1 else None
        if x.startswith("--repo="):
            return x.split("=", 1)[1].split("/")[-2] if "/" in x else None
    m = URL.search(seg)
    if m:
        return m.group(1) or m.group(2)
    return env_repo.split("/")[0] if env_repo else None


def bash(cmd, cwd):
    folder, env_repo = cwd or ".", os.environ.get("GH_REPO", "")
    for seg in segments(cmd):
        w = words(seg)
        while w and re.match(r"^[A-Za-z_][A-Za-z0-9_]*=", w[0]):   # VAR=x before the command
            if w[0].startswith("GH_REPO="): env_repo = w[0].split("=", 1)[1]
            w = w[1:]
        if w[:1] == ["export"]:
            for x in w[1:]:
                if x.startswith("GH_REPO="): env_repo = x.split("=", 1)[1]
            continue
        if not w:
            continue
        if w[0] == "cd" and len(w) > 1:
            folder = w[1] if os.path.isabs(w[1]) else os.path.join(folder, w[1]); continue
        if w[0] == "git":
            g = folder; rest = w[1:]
            while len(rest) > 1 and rest[0] in ("-C", "-c"):
                if rest[0] == "-C": g = rest[1] if os.path.isabs(rest[1]) else os.path.join(folder, rest[1])
                rest = rest[2:]
            if rest[:1] == ["push"]:
                args = [x for x in rest[1:] if not x.startswith("-")]
                dest = args[0] if args else "origin"
                m = URL.search(dest)
                owner = (m.group(1) or m.group(2)) if m else origin_owner(g, dest)
                if not ours(owner):
                    return f"`git push` to {dest} goes to {owner}'s repository."
            continue
        if w[0] != "gh" or len(w) < 2:
            continue
        sub, verb = w[1], (w[2] if len(w) > 2 else "")
        if sub == "api":
            method = None
            for i, x in enumerate(w):
                if x in ("-X", "--method") and i + 1 < len(w): method = w[i + 1].upper()
                elif x.startswith("--method="): method = x.split("=", 1)[1].upper()
                elif x.startswith("-X") and len(x) > 2: method = x[2:].lstrip("=").upper()
            fields = any(x in ("-f", "-F", "--field", "--raw-field", "--input") or x.startswith(("--field=", "--raw-field=", "--input="))
                         for x in w)
            writes = (method and method != "GET") or (fields and method is None)
            if not writes or "graphql" in w:
                continue
            owner = target(w, seg, "")
            if owner and not ours(owner):
                return f"`gh api` writes ({method or 'POST'}) to {owner}'s repository."
            continue
        if verb in GH_WRITE.get(sub, ()):
            owner = target(w, seg, env_repo)
            if owner is None and not (sub == "repo" and verb == "create"):
                owner = origin_owner(folder)
            if not ours(owner):
                return f"`gh {sub} {verb}` writes to {owner}'s repository."
    return None


def main():
    try:
        hook = json.load(sys.stdin)
    except ValueError:
        return 0
    tool, ti = str(hook.get("tool_name") or ""), hook.get("tool_input") or {}
    why = None
    try:
        if tool == "Bash":
            why = bash(str(ti.get("command") or ""), hook.get("cwd"))
        elif MAIL.search(tool):
            why = f"{tool} sends mail."
        elif MCP_GH_WRITE.search(tool) and "github" in tool.lower():
            owner = str(ti.get("owner") or "")
            if owner and not ours(owner):
                why = f"{tool} writes to {owner}/{ti.get('repo', '?')}."
    except Exception:
        return 0   # a guard bug never stops work (fails open)
    if why:
        deny(why)
    return 0


if __name__ == "__main__":
    sys.exit(main())
