# P-868 (1) and (4) (file named OS-0p868.sh: check-guards-d.sh reads only OS-<digits>…; founder, 30 Nov): the lab
# register's Proven rows are re-proved nightly from design/lab-proofs.tsv (lab-proofs.py), lab-progress.py counts only
# re-proved rows as Proven by machine, and prints RULES.md's "Enforced by" split. Each row switches one part off, so
# check-lab-proofs.sh must then fail.
TESTS="$TESTS check-lab-proofs.sh"   # P-868: lab re-proof and honest counting
MUT="$MUT"'
P868 missing|product/tools/lab-proofs.py|s/^    missing = \[rid for rid in proven if rid not in seen\]/    missing = []/|check-lab-proofs.sh
P868 invent|product/tools/lab-proofs.py|s/            if k not in proven\[rid\]:/            if False:/|check-lab-proofs.sh
P868 notproven|product/tools/lab-proofs.py|s/        if rid not in proven:$/        if False:/|check-lab-proofs.sh
P868 twice|product/tools/lab-proofs.py|s/        if rid in seen:/        if False:/|check-lab-proofs.sh
P868 reason|product/tools/lab-proofs.py|s/            if not note:/            if False:/|check-lab-proofs.sh
P868 out|product/tools/lab-proofs.py|s/        ok = code == 0 and .*/        ok = code == 0/|check-lab-proofs.sh
P868 once|product/tools/lab-proofs.py|s/        if key not in cache:/        if True:/|check-lab-proofs.sh
P868 red|product/tools/lab-proofs.py|s/    return 1 if n\[.fail.\] else 0/    return 0/|check-lab-proofs.sh
P868 count|product/tools/lab-progress.py|s/        proven += k == .pass./        proven += 1/|check-lab-proofs.sh
P868 read|product/tools/lab-progress.py|s/        res\[rc\[0\]\] = rc\[1\]/        pass/|check-lab-proofs.sh
P868 stale|product/tools/lab-progress.py|s/ if age_h > 36 else/ if False else/|check-lab-proofs.sh
P868 partial|product/tools/lab-progress.py|s/            n\[.partial.\] += 1/            n["machine"] += 1/|check-lab-proofs.sh
P868 prose|product/tools/lab-progress.py|s/        if e.lower().startswith(.prose.) or not e:/        if not e:/|check-lab-proofs.sh'
