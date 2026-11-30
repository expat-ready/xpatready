# LR-155 slice (memory-enforcement audit top 15 no. 2, P-611a; lab lane rules-enforce, 29 Nov): every declared hook is
# wired or listed with its reason (hook-wiring.py, run by pr-rules); each row switches one part off, so check-hook-wiring.sh fails.
TESTS="$TESTS check-hook-wiring.sh"
MUT="$MUT"'
LR155W refuse|product/tools/hook-wiring.py|s/    return 1 if out else 0/    return 0/|check-hook-wiring.sh
LR155W unlisted|product/tools/hook-wiring.py|s/    for n in sorted(declared - wired - set(listed)):/    for n in []:/|check-hook-wiring.sh
LR155W ruleid|product/tools/hook-wiring.py|s/        elif not RULE_ID.search(why):/        elif False:/|check-hook-wiring.sh
LR155W stale|product/tools/hook-wiring.py|s/        elif n in wired:/        elif False:/|check-hook-wiring.sh
LR155W closed|product/tools/hook-wiring.py|s/        sys.exit(2)/        return ""/|check-hook-wiring.sh
LR155W form|product/tools/hook-wiring.py|s/bHook \\(/bNOHook \\(/|check-hook-wiring.sh
LR155W transitive|product/tools/hook-wiring.py|s/ for w in wired if w != n)}/ for w in code if w != n)}/|check-hook-wiring.sh
LR155W comment|product/tools/hook-wiring.py|s/    code = {n: code_only(t) for/    code = {n: t for/|check-hook-wiring.sh
LR155W boundary|product/tools/hook-wiring.py|s/called = lambda n, body: re.search(/called = lambda n, body: (n in body) or re.search(/|check-hook-wiring.sh
LR155W testdeclare|product/tools/hook-wiring.py|s/if not test(n) and DECLARE/if DECLARE/|check-hook-wiring.sh
LR155W twofield|product/tools/hook-wiring.py|s/        if len(f) != 2 or not f\[1\].strip():/        if False:/|check-hook-wiring.sh
LR155W gone|product/tools/hook-wiring.py|s/        if n not in text:/        if False:/|check-hook-wiring.sh
LR155W nodeclare|product/tools/hook-wiring.py|s/        elif n not in declared:/        elif False:/|check-hook-wiring.sh
LR155W wired|../../.github/workflows/pr-rules.yml|s/run: python3 -I "$T\/hook-wiring.py"/run: true/|check-hook-wiring.sh'
