# LR-155 slice (memory-enforcement audit 27 Nov row 8, AGENTS rule 1): outside-write-guard.py, a PreToolUse hook on Bash and
# on MCP tools, refuses GitHub writes outside our organisation and any mail sent. Each row switches one part off, so
# check-outside-write-guard.sh must fail. Rows positional to attachedR: review round 1 of #4292.
TESTS="$TESTS check-outside-write-guard.sh"
MUT="$MUT"'
LR155O ours|product/tools/outside-write-guard.py|s/^    return owner is None or owner.lower() in OURS/    return True/|check-outside-write-guard.sh
LR155O mail|product/tools/outside-write-guard.py|s/^        elif m and MAIL_SERVER.search(m.group(1)) and MAIL_SEND.match(m.group(2)):/        elif False:/|check-outside-write-guard.sh
LR155O draft|product/tools/outside-write-guard.py|s/(e?mails?.messages?.threads?.all))?\$"/(e?mails?.messages?.threads?.all))?"/|check-outside-write-guard.sh
LR155O mcp|product/tools/outside-write-guard.py|s/^        elif m and "github" in m.group(1).lower() and MCP_GH_WRITE.search(tool):/        elif False:/|check-outside-write-guard.sh
LR155O push|product/tools/outside-write-guard.py|s/^            if rest\[:1\] != \["push"\]:/            if True:/|check-outside-write-guard.sh
LR155O api|product/tools/outside-write-guard.py|s/^            if not ((method and method != "GET") or (fields and method is None)) or not pos or pos\[0\] == "graphql":/            if True:/|check-outside-write-guard.sh
LR155O origin|product/tools/outside-write-guard.py|s/^            owner = origin_owner(folder)$/            owner = None/|check-outside-write-guard.sh
LR155O cd|product/tools/outside-write-guard.py|s/^            folder = w\[1\] if os.path.isabs(w\[1\]) else os.path.join(folder, w\[1\]); continue/            continue/|check-outside-write-guard.sh
LR155O envrepo|product/tools/outside-write-guard.py|s/^            if w\[0\].startswith("GH_REPO="): env_repo = /            if False: env_repo = /|check-outside-write-guard.sh
LR155O quotes|product/tools/outside-write-guard.py|s/^        elif ch in "\x27\\"":/        elif False:/|check-outside-write-guard.sh
LR155O positional|product/tools/outside-write-guard.py|s/^    return pos, flags$/    return pos + list(flags.values()), flags/|check-outside-write-guard.sh
LR155O repo|product/tools/outside-write-guard.py|s/^            owner = repo_owner(pos\[0\]) if pos else None/            owner = None/|check-outside-write-guard.sh
LR155O heredoc|product/tools/outside-write-guard.py|s/^        if m: end = m.group(2)/        pass/|check-outside-write-guard.sh
LR155O wrappers|product/tools/outside-write-guard.py|s/ or w\[0\] in WRAPPERS)/)/|check-outside-write-guard.sh
LR155O pushflags|product/tools/outside-write-guard.py|s/^                elif x in GIT_PUSH_VALUE_FLAGS and i + 1 < len(rest):/                elif False:/|check-outside-write-guard.sh
LR155O attachedR|product/tools/outside-write-guard.py|s/^        elif x.startswith("-R") and len(x) > 2 and not x.startswith("--"):/        elif False:/|check-outside-write-guard.sh'
