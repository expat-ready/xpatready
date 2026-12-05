#!/usr/bin/env python3
"""LR-155 slice (memory-enforcement audit 27 Nov, row 8; AGENTS rule 1): no GitHub write in a repository outside our own
organisation (the team's repositories are read-only), and no email sent. Narrowed on #4292 (tech lead, 30 Nov, option
(b)) to the parts that can be judged reliably:

PreToolUse hook on Bash and on MCP tools (matcher ^mcp__). Refuses:
* GitHub MCP writes whose `owner` (or `organization`) is not ours: every tool on a github server is a write unless its
  normalised name reads (get_*, list_*, search_*, download_*, *_read, *_get, *_list); a fork is judged by the `organization` it lands in.
* An MCP mail tool (gmail, mail, outlook or smtp in the server's or the tool's own name) that sends, replies or forwards. The tool's own name is normalised first ('-' and camelCase to '_':
  send-mail, sendEmail and reply-message are send_mail, send_email, reply_message). A name holding the word send
  (send_message, send_draft, drafts_send, send_campaign), or reply/forward without draft (reply_to_thread,
  reply_all_message) is mail sent; create_reply_draft, draft_reply and lookups (forward_rules_list, list_sent, get_message)
  pass.
* Bash `git push` to a remote or URL whose owner is not ours: a github URL (https, ssh, git@, with or without a
  user:token@ part, any case), else the push URL of the named remote (origin by default; remote.X.pushurl first) in the
  folder the command runs in (`cd X`, `git -C X`, `--git-dir X` followed; git's own options before push are skipped). A leading command/env/sudo/nohup/time/exec or VAR=x is skipped; heredoc bodies and quoted text are not
  commands.
Known passes (not refused): every gh CLI write (gh pr|issue|release|label|repo|api; option (a) of #4292 is its own
BACKLOG follow-up), an ssh host alias or url.<x>.insteadOf rewrite (the target cannot be told), mail services with no
"mail" in their names (postmark, fastmail's submit), gh api graphql, `bash -c`/`eval`/subshell/`$(…)`/pushd wrappers, curl to the API (LR-060's one door).
Ours: XR_OWN_OWNERS (comma list), default expat-ready. A target that cannot be told passes (fails open); exit 0 always,
a deny is the JSON on stdout. Also by hand:  python3 outside-write-guard.py --hook < hook.json
Test: check-outside-write-guard.sh. US$0, no network."""
import json, os, re, sys

OURS = {o.strip().lower() for o in os.environ.get("XR_OWN_OWNERS", "expat-ready").split(",") if o.strip()}
GIT_PUSH_VALUE_FLAGS = {"-o", "--push-option", "--receive-pack", "--exec", "--repo"}
GIT_VALUE_OPTS = {"-C", "-c", "--git-dir", "--work-tree", "--namespace", "--exec-path", "--config-env"}   # git's own options before the subcommand
MCP_GH_READ = re.compile(r"^(get|list|search|download)_|_(read|get|list)$")   # a GitHub MCP tool is a write unless its name says read (fresh review I3)
MCP_NAME = re.compile(r"^mcp__(.+?)__(.+)$")
MAIL = re.compile(r"gmail|mail|outlook|smtp", re.I)   # in the server's name or the tool's own name (fresh review I4)
SEND = re.compile(r"(^|_)send(_|$|e?mail)", re.I)   # sending (a draft too: send_draft, drafts_send) is always mail sent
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
URL = re.compile(r"(?:https?://(?:[^/@\s]+@)?(?:www\.)?|ssh://git@|git@)github\.com[/:]([A-Za-z0-9_.-]+)/[A-Za-z0-9_.-]+", re.I)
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


def origin_owner(folder, remote="origin", gitdir=None):
    """The owner of the URL `git push <remote>` sends to: its push URL (remote.X.pushurl), else its URL (fresh review I1)."""
    import subprocess
    cmd = ["git", "-C", folder] + (["--git-dir", gitdir] if gitdir else []) + ["remote", "get-url", "--push", remote]
    try:
        url = subprocess.run(cmd, capture_output=True, text=True, timeout=5).stdout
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
            g, gd, rest = folder, None, w[1:]
            while rest and rest[0].startswith("-"):   # git's own options: --no-pager, -C x, --git-dir=x … (fresh review I2)
                k, _, v = rest[0].partition("=")
                if k in GIT_VALUE_OPTS and not v and len(rest) > 1:
                    v = rest[1]; rest = rest[1:]
                if k == "-C": g = v if os.path.isabs(v) else os.path.join(g, v)
                if k == "--git-dir": gd = v if os.path.isabs(v) else os.path.join(g, v)
                rest = rest[1:]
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
            owner = url_owner(dest) or (None if "/" in dest or ":" in dest else origin_owner(g, dest, gd))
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
        elif m and (MAIL.search(m.group(1)) or MAIL.search(m.group(2))) and mail_sends(m.group(2)):
            why = f"{tool} sends mail."
        elif m and re.match(r"send_?e?mail$", norm(m.group(2))):
            why = f"{tool} sends mail."
        elif m and "github" in m.group(1).lower() and not MCP_GH_READ.search(norm(m.group(2))):
            fork = norm(m.group(2)) == "fork_repository" and ti.get("organization")   # a fork lands in organization (fresh review N3)
            owner = str(ti.get("organization") if fork else (ti.get("owner") or ti.get("organization") or ""))
            if owner and not ours(owner):
                why = f"{tool} writes to {owner}/{ti.get('repo', ti.get('name', '?'))}."
    except Exception:
        return 0   # a guard bug never stops work (fails open)
    if why:
        deny(why)
    return 0


if __name__ == "__main__":
    sys.exit(main())
