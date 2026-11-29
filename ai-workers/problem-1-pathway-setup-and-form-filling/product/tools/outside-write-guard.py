#!/usr/bin/env python3
"""LR-155 slice (memory-enforcement audit 27 Nov, row 8; AGENTS rule 1): no pull request, issue, comment, push or other
GitHub write in a repository outside our own organisation (the team's repositories are read-only), and no email sent.

PreToolUse hook on Bash and on MCP tools (matcher ^mcp__). Refuses:
* Bash: `gh pr|issue|release|label <write verb>`, `gh repo edit|delete|rename|archive|create`, `gh api` that writes
  (-X/--method other than GET, or a field -f/-F/--field/--raw-field/--input without -X GET) and `git push`, when the
  target repository's owner is not ours. The target is read only from the command's own arguments, never from a flag's
  value (a --body citing github.com/<owner>/ is text): -R/--repo, then a positional github URL, `repos/<owner>/` endpoint
  or OWNER/REPO (gh repo), then GH_REPO, else the origin of the folder the command runs in (`cd X`, `git -C X` are
  followed). A leading command/env/sudo/nohup/time/exec is skipped; heredoc bodies are text, not commands.
* GitHub MCP writes (create_*, update_*, add_*, delete_*, merge_*, push_files, issue_write, …) whose `owner` (or
  `organization`) is not ours. Reads pass.
* An MCP mail tool that sends, replies or forwards: a name holding the word send (send_message, send_draft, drafts_send,
  send_campaign), or reply/forward without draft (reply_to_thread, reply_all_message); create_reply_draft, draft_reply
  and listings or lookups (forward_rules_list, list_sent, get_message) pass.
Known passes (not refused; none happens by accident): gh api graphql mutations, `bash -c`/`eval`/subshell/`$(…)`/pushd
wrappers, gh subcommands other than those above (workflow, run, secret, variable), curl to the API (LR-060's one door).
Ours: XR_OWN_OWNERS (comma list), default expat-ready. A target that cannot be told passes (fails open); exit 0 always,
a deny is the JSON on stdout. Also by hand:  python3 outside-write-guard.py --hook < hook.json
Test: check-outside-write-guard.sh. US$0, no network."""
import json, os, re, sys

OURS = {o.strip().lower() for o in os.environ.get("XR_OWN_OWNERS", "expat-ready").split(",") if o.strip()}
GH_WRITE = {"pr": {"create", "comment", "edit", "close", "reopen", "merge", "review", "ready", "lock", "unlock"},
            "issue": {"create", "comment", "edit", "close", "reopen", "delete", "transfer", "lock", "unlock", "pin", "unpin"},
            "release": {"create", "edit", "delete", "upload"}, "label": {"create", "edit", "delete", "clone"},
            "repo": {"create", "edit", "delete", "rename", "archive"}}   # fork makes a repository of ours: not a write to theirs
GH_VALUE_FLAGS = {"-t", "--title", "-b", "--body", "-F", "--body-file", "-B", "--base", "-H", "--head", "-l", "--label",
                  "-a", "--assignee", "-m", "--milestone", "-r", "--reviewer", "-p", "--project", "-R", "--repo", "-f",
                  "--field", "--raw-field", "-X", "--method", "--header", "-q", "--jq", "-T", "--template", "--input",
                  "-n", "--notes", "--notes-file", "-d", "--description", "-c", "--color", "--add-label", "--remove-label",
                  "--add-assignee", "--remove-assignee", "--add-reviewer", "--remove-reviewer", "--add-project",
                  "--remove-project", "-s", "--subject", "--target", "--homepage", "--visibility", "--reason", "-e",
                  "--editor", "--cache", "--hostname", "--preview", "--source", "--remote", "--team", "--gitignore",
                  "--license", "--template-repo", "--default-branch"}
GIT_PUSH_VALUE_FLAGS = {"-o", "--push-option", "--receive-pack", "--exec", "--repo"}
MCP_GH_WRITE = re.compile(r"__(create_|update_|add_|delete_|merge_|push_files$|issue_write$|sub_issue_write$|"
                          r"pull_request_review_write$|fork_repository$|request_copilot_review$|resolve_review_thread$|"
                          r"unresolve_review_thread$|actions_run_trigger$|enable_pr_auto_merge$|disable_pr_auto_merge$)")
MCP_NAME = re.compile(r"^mcp__(.+?)__(.+)$")
MAIL_SERVER = re.compile(r"gmail|mail|outlook|smtp", re.I)
SEND = re.compile(r"(^|_)send(_|$)", re.I)   # sending (a draft too: send_draft, drafts_send) is always mail sent
REPLY_FORWARD = re.compile(r"(^|_)(reply|forward)(_|$)", re.I)   # mail sent unless it only makes a draft
LOOKUP = re.compile(r"^(list|get|search|read)_|_list$", re.I)


def mail_sends(part):
    """True when an MCP mail tool's own name (after mcp__<server>__) sends, replies or forwards mail."""
    if LOOKUP.search(part): return False
    return bool(SEND.search(part) or (REPLY_FORWARD.search(part) and "draft" not in part.lower()))
URL = re.compile(r"(?:https?://(?:www\.)?|ssh://git@|git@)github\.com[/:]([A-Za-z0-9_.-]+)/[A-Za-z0-9_.-]+")
ENDPOINT = re.compile(r"^/?repos/([A-Za-z0-9_.-]+)/[A-Za-z0-9_.-]+")
WRAPPERS = {"command", "env", "sudo", "nohup", "time", "exec", "builtin"}
HEREDOC = re.compile(r"<<-?\s*(['\"]?)([A-Za-z_][A-Za-z0-9_]*)\1")


def deny(why):
    print(json.dumps({"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "deny",
        "permissionDecisionReason": f"Rule AGENTS-1: {why} The team's repositories are read-only and no email is sent "
        "(AGENTS.md rule 1, audit 27 Nov row 8). Fix: write only in expat-ready repositories; a message for the team goes "
        "to the founder as a draft in the PR or the records, never sent from here."}}))


def ours(owner):
    return owner is None or owner.lower() in OURS


def url_owner(text):
    m = URL.search(text)
    return m.group(1) if m else None


def origin_owner(folder, remote="origin"):
    import subprocess
    try:
        url = subprocess.run(["git", "-C", folder, "remote", "get-url", remote], capture_output=True, text=True, timeout=5).stdout
    except (OSError, subprocess.SubprocessError):
        return None
    return url_owner(url.strip())


def drop_heredocs(cmd):
    """A heredoc's body is text fed to a command (a file, a commit message), never commands: its lines are dropped.
    A << inside quotes ("doc: cat <<EOF example") is text and starts nothing."""
    out, end, q = [], None, None
    for line in cmd.split("\n"):
        if end is not None:
            if line.strip() == end: end = None
            continue
        out.append(line)
        i = 0
        while i < len(line):
            ch = line[i]
            if q:
                q = None if ch == q else q
            elif ch in "'\"":
                q = ch
            elif line.startswith("<<", i) and not line.startswith("<<<", i):
                m = HEREDOC.match(line, i)
                if m: end = m.group(2); break
            i += 1
    return "\n".join(out)


def segments(cmd):
    """Top-level commands, split at ; & | and newlines outside quotes (a ; in a commit message is text)."""
    out, cur, q = [], "", None
    for ch in drop_heredocs(cmd):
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
    import shlex
    try:
        return shlex.split(seg)
    except ValueError:
        return seg.split()


def gh_args(w):
    """(positional arguments, {flag: value}) of a gh command's words after the subcommand; a flag's value is never positional."""
    pos, flags, i = [], {}, 0
    while i < len(w):
        x = w[i]
        if x.startswith("--") and "=" in x:
            k, v = x.split("=", 1); flags[k] = v
        elif x.startswith("-R") and len(x) > 2 and not x.startswith("--"):
            flags["-R"] = x[2:]
        elif x.startswith("-X") and len(x) > 2:
            flags["-X"] = x[2:]
        elif x.startswith("-") and x != "-":
            if x in GH_VALUE_FLAGS and i + 1 < len(w) and not URL.match(w[i + 1]):   # -d/-e/-c are switches on some verbs: a URL after one is the selector
                flags[x] = w[i + 1]; i += 1
            else:
                flags[x] = ""
        else:
            pos.append(x)
        i += 1
    return pos, flags


def repo_owner(value):
    """OWNER from OWNER/REPO, HOST/OWNER/REPO or a URL; None when it names no owner."""
    if not value: return None
    o = url_owner(value)
    if o: return o
    parts = value.strip("/").split("/")
    return parts[-2] if len(parts) >= 2 else None


def bash(cmd, cwd):
    folder, env_repo = cwd or ".", os.environ.get("GH_REPO", "")
    for seg in segments(cmd):
        w = words(seg)
        while w and (re.match(r"^[A-Za-z_][A-Za-z0-9_]*=", w[0]) or w[0] in WRAPPERS):   # VAR=x or a wrapper before the command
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
            if rest[:1] != ["push"]:
                continue
            args, dest, i = [], None, 1
            while i < len(rest):
                x = rest[i]
                if x.startswith("--repo="): dest = x.split("=", 1)[1]
                elif x in GIT_PUSH_VALUE_FLAGS and i + 1 < len(rest):
                    if x == "--repo": dest = rest[i + 1]
                    i += 1
                elif not x.startswith("-"): args.append(x)
                i += 1
            dest = dest or (args[0] if args else "origin")
            owner = url_owner(dest) or (None if "/" in dest or ":" in dest else origin_owner(g, dest))
            if not ours(owner):
                return f"`git push` to {dest} goes to {owner}'s repository."
            continue
        if w[0] != "gh" or len(w) < 2:
            continue
        sub, verb = w[1], (w[2] if len(w) > 2 else "")
        if sub == "api":
            pos, flags = gh_args(w[2:])
            method = (flags.get("-X") or flags.get("--method") or "").upper() or None
            fields = any(k in flags for k in ("-f", "-F", "--field", "--raw-field", "--input"))
            if not ((method and method != "GET") or (fields and method is None)) or not pos or pos[0] == "graphql":
                continue
            m = ENDPOINT.match(pos[0])
            if m and not ours(m.group(1)):
                return f"`gh api` writes ({method or 'POST'}) to {m.group(1)}'s repository."
            continue
        if verb not in GH_WRITE.get(sub, ()):
            continue
        pos, flags = gh_args(w[3:])
        owner = repo_owner(flags.get("-R") or flags.get("--repo"))
        if owner is None and sub == "repo":
            owner = repo_owner(pos[0]) if pos else None
            if owner is None and verb == "create": continue   # a new repository under this account
        if owner is None:
            owner = next((o for o in (url_owner(p) for p in pos) if o), None)
        if owner is None and env_repo:
            owner = repo_owner(env_repo) or env_repo.split("/")[0]
        if owner is None:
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
        m = MCP_NAME.match(tool)
        if tool == "Bash":
            why = bash(str(ti.get("command") or ""), hook.get("cwd"))
        elif m and MAIL_SERVER.search(m.group(1)) and mail_sends(m.group(2)):
            why = f"{tool} sends mail."
        elif m and re.match(r"send_e?mail$", m.group(2), re.I):
            why = f"{tool} sends mail."
        elif m and "github" in m.group(1).lower() and MCP_GH_WRITE.search(tool):
            owner = str(ti.get("owner") or ti.get("organization") or "")
            if owner and not ours(owner):
                why = f"{tool} writes to {owner}/{ti.get('repo', ti.get('name', '?'))}."
    except Exception:
        return 0   # a guard bug never stops work (fails open)
    if why:
        deny(why)
    return 0


if __name__ == "__main__":
    sys.exit(main())
