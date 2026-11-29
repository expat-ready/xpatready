# LR-155 slice (memory-enforcement audit 27 Nov row 8, AGENTS rule 1): outside-write-guard.py, a PreToolUse hook on Bash and
# on MCP tools, refuses GitHub writes outside our organisation and any mail sent. Each row switches one part off, so check-outside-write-guard.sh must fail.
TESTS="$TESTS check-outside-write-guard.sh"
MUT="$MUT"'
LR155O ours|product/tools/outside-write-guard.py|s/^    return owner is None or owner.lower() in OURS/    return True/|check-outside-write-guard.sh
LR155O mail|product/tools/outside-write-guard.py|s/^        elif MAIL.search(tool):/        elif False:/|check-outside-write-guard.sh
LR155O mcp|product/tools/outside-write-guard.py|s/^        elif MCP_GH_WRITE.search(tool) and "github" in tool.lower():/        elif False:/|check-outside-write-guard.sh
LR155O push|product/tools/outside-write-guard.py|s/^            if rest\[:1\] == \["push"\]:/            if False:/|check-outside-write-guard.sh
LR155O api|product/tools/outside-write-guard.py|s/^            writes = (method and method != "GET") or (fields and method is None)/            writes = False/|check-outside-write-guard.sh
LR155O origin|product/tools/outside-write-guard.py|s/^                owner = origin_owner(folder)$/                owner = None/|check-outside-write-guard.sh
LR155O cd|product/tools/outside-write-guard.py|s/^            folder = w\[1\] if os.path.isabs/            pass; _ = w[1] if os.path.isabs/|check-outside-write-guard.sh
LR155O envrepo|product/tools/outside-write-guard.py|s/^            if w\[0\].startswith("GH_REPO="): env_repo = /            if False: env_repo = /|check-outside-write-guard.sh
LR155O quotes|product/tools/outside-write-guard.py|s/^        elif ch in "\x27\\"":/        elif False:/|check-outside-write-guard.sh'
