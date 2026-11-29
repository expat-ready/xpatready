#!/usr/bin/env python3
"""LR-155 slice (memory-enforcement audit 27 Nov, row 8; AGENTS rule 1): no GitHub write in a repository outside our own
organisation (the team's repositories are read-only), and no email sent. Narrowed on #4292 (tech lead, 30 Nov, option
(b)) to the parts that can be judged reliably:

PreToolUse hook on Bash and on MCP tools (matcher ^mcp__). Refuses:
* GitHub MCP writes (create_*, update_*, add_*, delete_*, merge_*, push_files, issue_write, …) whose `owner` (or
  `organization`) is not ours. Reads pass.
* An MCP mail tool that sends, replies or forwards. The tool's own name is normalised first ('-' and camelCase to '_':
  send-mail, sendEmail and reply-message are send_mail, send_email, reply_message). A name holding the word send
  (send_message, send_draft, drafts_send, send_campaign), or reply/forward without draft (reply_to_thread,
  reply_all_message) is mail sent; create_reply_draft, draft_reply and lookups (forward_rules_list, list_sent, get_message)
  pass.
* Bash `git push` to a remote or URL whose owner is not ours: a github URL (https, ssh, git@, with or without a
  user:token@ part), else the named remote's URL (origin by default) in the folder the command runs in (`cd X`, `git -C X`
  followed). A leading command/env/sudo/nohup/time/exec or VAR=x is skipped; heredoc bodies and quoted text are not
  commands.
Known passes (not refused): every gh CLI write (gh pr|issue|release|label|repo|api; option (a) of #4292 is its own
BACKLOG follow-up), gh api graphql, `bash -c`/`eval`/subshell/`$(…)`/pushd wrappers, curl to the API (LR-060's one door).
Ours: XR_OWN_OWNERS (comma list), default expat-ready. A target that cannot be told passes (fails open); exit 0 always,
a deny is the JSON on stdout. Also by hand:  python3 outside-write-guard.py --hook < hook.json
Test: check-outside-write-guard.sh. US$0, no network."""
import json, os, re, sys

OURS = {o.strip().lower() for o in os.environ.get("XR_OWN_OWNERS", "expat-ready").split(",") if o.strip()}
GIT_PUSH_VALUE_FLAGS = {"-o", "--push-option", "--receive-pack", "--exec", "--repo"}
MCP_GH_WRITE = re.compile(r"__(create_|update_|add_|delete_|merge_|push_files$|issue_write$|sub_issue_write$|"
                          r"pull_request_review_write$|fork_repository$|request_copilot_review$|resolve_review_thread$|"
                          r"unresolve_review_thread$|actions_run_trigger$|enable_pr_auto_merge$|disable_pr_auto_merge$)")
MCP_NAME = re.compile(r"^mcp__(.+?)__(.+)$")
MAIL_SERVER = re.compile(r"gmail|mail|outlook|smtp", re.I)
SEND = re.compile(r"(^|_)send(_|$)", re.I)   # sending (a draft too: send_draft, drafts_send) is always mail sent
REPLY_FORWARD = re.compile(r"(^|_)(reply|forward)(_|$)", re.I)   # mail sent unless it only makes a draft
LOOKUP = re.compile(r"^(list|get|search|read)_|_list$", re.I)


def norm(name):
    """An MCP tool name as snake case: '-' and camelCase to '_' (send-mail, sendEmail -> send_mail, send_email)."""
    return re.sub(r"([a-z0-9])([A-Z])", r"\1_\2", name).replace("-", "_").lower()


def mail_sends(part):
    """True when an MCP mail tool's own name (after mcp__<server>__) sends, replies or forwards mail."""
    part = norm(part)
    if LOOKUP.search(part): return False
    return bool(SEND.search(part) or (REPLY_FORWARD.search(part) and "draft" not in part.lower()))
URL = re.compile(r"(?:https?://(?:[^/@\s]+@)?(?:www\.)?|ssh://git@|git@)github\.com[/:]([A-Za-z0-9_.-]+)/[A-Za-z0-9_.-]+")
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


def bash(cmd, cwd):
    folder = cwd or "."
    for seg in segments(cmd):
        w = words(seg)
        while w and (re.match(r"^[A-Za-z_][A-Za-z0-9_]*=", w[0]) or w[0] in WRAPPERS):   # VAR=x or a wrapper before the command
            w = w[1:]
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
        elif m and re.match(r"send_e?mail$", norm(m.group(2))):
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
