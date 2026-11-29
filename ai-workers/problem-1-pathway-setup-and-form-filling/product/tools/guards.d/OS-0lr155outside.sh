# LR-155 slice (memory-enforcement audit 27 Nov row 8, AGENTS rule 1): outside-write-guard.py, a PreToolUse hook on Bash and
# on MCP tools, refuses GitHub writes outside our organisation and any mail sent. Each row switches one part off, so
# check-outside-write-guard.sh must fail. Rows draftword, lookup, hdquote: review round 2 of #4292; narrowed to option (b) by the tech lead (gh CLI rows dropped), norm and token added; pushurl, gitopts, gitdir, ghread, mailtool, sendmail, case, fork: fresh review of f33aa4fb5.
TESTS="$TESTS check-outside-write-guard.sh"
MUT="$MUT"'
LR155O ours|product/tools/outside-write-guard.py|s/^    return owner is None or owner.lower() in OURS/    return True/|check-outside-write-guard.sh
LR155O mail|product/tools/outside-write-guard.py|s/^        elif m and (MAIL.search(m.group(1)) or MAIL.search(m.group(2))) and mail_sends(m.group(2)):/        elif False:/|check-outside-write-guard.sh
LR155O draft|product/tools/outside-write-guard.py|s/^    return bool(SEND.search(part) or /    return bool(False or /|check-outside-write-guard.sh
LR155O draftword|product/tools/outside-write-guard.py|s/ and "draft" not in part.lower()))/))/|check-outside-write-guard.sh
LR155O lookup|product/tools/outside-write-guard.py|s/^    if LOOKUP.search(part): return False/    pass/|check-outside-write-guard.sh
LR155O mcp|product/tools/outside-write-guard.py|s/^        elif m and "github" in m.group(1).lower() and not MCP_GH_READ.search(norm(m.group(2))):/        elif False:/|check-outside-write-guard.sh
LR155O push|product/tools/outside-write-guard.py|s/^            if rest\[:1\] != \["push"\]:/            if True:/|check-outside-write-guard.sh
LR155O cd|product/tools/outside-write-guard.py|s/^            folder = w\[1\] if os.path.isabs(w\[1\]) else os.path.join(folder, w\[1\]); continue/            continue/|check-outside-write-guard.sh
LR155O quotes|product/tools/outside-write-guard.py|s/^        elif ch in "\x27\\"":/        elif False:/|check-outside-write-guard.sh
LR155O heredoc|product/tools/outside-write-guard.py|s/^                if m: end = m.group(2); break/                pass/|check-outside-write-guard.sh
LR155O wrappers|product/tools/outside-write-guard.py|s/ or w\[0\] in WRAPPERS)/)/|check-outside-write-guard.sh
LR155O pushflags|product/tools/outside-write-guard.py|s/^                elif x in GIT_PUSH_VALUE_FLAGS and i + 1 < len(rest):/                elif False:/|check-outside-write-guard.sh
LR155O hdquote|product/tools/outside-write-guard.py|s/^            elif ch in "\x27\\"":/            elif False:/|check-outside-write-guard.sh
LR155O origin|product/tools/outside-write-guard.py|s/ else origin_owner(g, dest, gd))/ else None)/|check-outside-write-guard.sh
LR155O norm|product/tools/outside-write-guard.py|s/^    part = norm(part)$/    pass/|check-outside-write-guard.sh
LR155O token|product/tools/outside-write-guard.py|s/(?:\[^\/@\\s\]+@)?(?:www/(?:www/|check-outside-write-guard.sh
LR155O pushurl|product/tools/outside-write-guard.py|s/ \["remote", "get-url", "--push", remote\]/ ["remote", "get-url", remote]/|check-outside-write-guard.sh
LR155O gitopts|product/tools/outside-write-guard.py|s/^            while rest and rest\[0\].startswith("-"):/            while False:/|check-outside-write-guard.sh
LR155O gitdir|product/tools/outside-write-guard.py|s/^                if k == "--git-dir": gd = /                if False: gd = /|check-outside-write-guard.sh
LR155O ghread|product/tools/outside-write-guard.py|s/^MCP_GH_READ = re.compile(.*/MCP_GH_READ = re.compile(r"(?!)")/|check-outside-write-guard.sh
LR155O mailtool|product/tools/outside-write-guard.py|s/ or MAIL.search(m.group(2))) and mail_sends/) and mail_sends/|check-outside-write-guard.sh
LR155O sendmail|product/tools/outside-write-guard.py|s/\$.e?mail)", re.I)/$)", re.I)/|check-outside-write-guard.sh
LR155O case|product/tools/outside-write-guard.py|s/\[A-Za-z0-9_.-\]+", re.I)$/[A-Za-z0-9_.-]+")/|check-outside-write-guard.sh
LR155O fork|product/tools/outside-write-guard.py|s/^            fork = norm(m.group(2)) == "fork_repository" and ti.get("organization")/            fork = False/|check-outside-write-guard.sh'
