# P-868 (1) and (4) (file named OS-0p868.sh: check-guards-d.sh reads only OS-<digits>…; founder, 30 Nov): the lab
# register's Proven rows are re-proved nightly from design/lab-proofs.tsv (lab-proofs.py), lab-progress.py counts only
# re-proved rows as Proven by machine, and prints RULES.md's "Enforced by" split. Each row switches one part off, so
# check-lab-proofs.sh must then fail.
TESTS="$TESTS check-lab-proofs.sh"   # P-868: lab re-proof and honest counting
MUT="$MUT"'
P868 missing|product/tools/lab-proofs.py|s/^    missing = \[rid for rid in proven if rid not in seen\]/    missing = []/|check-lab-proofs.sh
P868 invent|product/tools/lab-proofs.py|s/            if not in_evidence(part, proven\[rid\]):/            if False:/|check-lab-proofs.sh
P868 notproven|product/tools/lab-proofs.py|s/        if rid not in proven:   # a records/        if False:   # a records/|check-lab-proofs.sh
P868 twice|product/tools/lab-proofs.py|s/        if rid in seen:/        if False:/|check-lab-proofs.sh
P868 reason|product/tools/lab-proofs.py|s/            if not note:/            if False:/|check-lab-proofs.sh
P868 out|product/tools/lab-proofs.py|s/        ok = code == 0 and .*/        ok = code == 0/|check-lab-proofs.sh
P868 once|product/tools/lab-proofs.py|s/        if key not in cache:/        if True:/|check-lab-proofs.sh
P868 red|product/tools/lab-proofs.py|s/    return 1 if n\[.fail.\] else 0/    return 0/|check-lab-proofs.sh
P868 count|product/tools/lab-progress.py|s/        proven += k == .pass./        proven += 1/|check-lab-proofs.sh
P868 read|product/tools/lab-progress.py|s/        res\[rc\[0\]\] = rc\[1\]/        pass/|check-lab-proofs.sh
P868 stale|product/tools/lab-progress.py|s/ if age_h > 36 else/ if False else/|check-lab-proofs.sh
P868 partial|product/tools/lab-progress.py|s/            n\[.partial.\] += 1/            n["machine"] += 1/|check-lab-proofs.sh
P868 prose|product/tools/lab-progress.py|s/        if e.lower().startswith(.prose.) or not e:/        if not e:/|check-lab-proofs.sh
P868 word|product/tools/lab-proofs.py|s/    part = . .\.join(part\.split())$/    part = part.split(chr(124) * 2)[0].strip()/|check-lab-proofs.sh
P868 bound|product/tools/lab-proofs.py|s/r.(?<!\[\\w\.\/-\]). + re.escape(want)/re.escape(want)/|check-lab-proofs.sh
P868 warn|product/tools/lab-proofs.py|s/(fails if .--strict. in sys.argv else warns)\.append(\(f.{rid}: listed\)/fails.append(\1/|check-lab-proofs.sh
P868 strict|product/tools/lab-proofs.py|s/(fails if .--strict. in sys.argv else warns)\.append(\(f.{rid}: listed\)/warns.append(\1/|check-lab-proofs.sh
P868 unknown|product/tools/lab-progress.py|s/,40}.unknown) · /,40}) · /|check-lab-proofs.sh
P868 rulesfile|product/tools/lab-progress.py|/RULES.md beside these tools, when there is one/,/body = ..$/s/        except OSError:/        except ImportError:/|check-lab-proofs.sh
P868 repcount|product/tools/lab-proofs.py|s/        by\[res\[rid\]\[1\] if rid in res else .none.\]\.append(rid)/        by["pass"].append(rid)/|check-lab-proofs.sh
P868 repfail|product/tools/lab-proofs.py|s/        for rid in by\[.fail.\]:$/        for rid in []:/|check-lab-proofs.sh
P868 creds|../../.github/workflows/lab-proofs.yml|s/with: { fetch-depth: 0, persist-credentials: false }/with: { fetch-depth: 0 }/|check-lab-proofs.sh
P868 token|../../.github/workflows/lab-proofs.yml|s/    permissions: { contents: read }$/    permissions: { contents: write }/|check-lab-proofs.sh
P868 pin|../../.github/workflows/lab-proofs.yml|s/gh issue pin "\$n"/: issue "$n"/|check-lab-proofs.sh
P868 morning|../../.github/workflows/lab-proofs.yml|s/    - cron: "0 2 \* \* \*"/    - cron: "0 3 * * *"/|check-lab-proofs.sh
P868 prcheck|../../.github/workflows/lab-proofs-check.yml|s/design\/lab-proofs.tsv"$/design\/other.tsv"/|check-lab-proofs.sh
P868 builtin|product/tools/lab-proofs.py|s/    if not part or part.split()\[0\] in BUILTINS:/    if not part:/|check-lab-proofs.sh
P868 safe|product/tools/lab-proofs.py|s/{safe(c\[5\]\[:160\])}/{c[5][:160]}/|check-lab-proofs.sh
P868 issuesjob|../../.github/workflows/lab-proofs.yml|/^  report:/,/^  issues:/s/permissions: { contents: read }/permissions: { contents: read, issues: write }/|check-lab-proofs.sh'
