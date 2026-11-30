# Throughput panel change 8 (lab lane L2, P-872, 30 Nov; file named OS-0l2c8.sh: check-guards-d.sh reads only OS-<digits>…):
# pr-body-check.py runs pr-rules.yml's own body steps in the lane before gh pr create, gh pr edit and git push. Each row
# switches one of its rules off, so check-pr-body-check.sh must then fail.
TESTS="$TESTS check-pr-body-check.sh"
MUT="$MUT"'
L2c8 red|product/tools/pr-body-check.py|s/^            failed += p.returncode != 0$/            failed += 0/|check-pr-body-check.sh
L2c8 body steps|product/tools/pr-body-check.py|s/^        if not READS.search(script):$/        if False:/|check-pr-body-check.sh
L2c8 no body|product/tools/pr-body-check.py|s/^        die(f"cannot read the body file {o.body}: {e}")$/        body = ""/|check-pr-body-check.sh
L2c8 merge-base|product/tools/pr-body-check.py|s/^            script = script.replace("HEAD^1", base)$/            pass/|check-pr-body-check.sh
L2c8 git list|product/tools/pr-body-check.py|s/^    out, f = \[\], git("diff", "--numstat", "-M", "-z", f"{base}...HEAD", root=root).split("\\0")$/    out, f = [], [""]/|check-pr-body-check.sh
L2c8 renames|product/tools/pr-body-check.py|s/^        if n:$/        if True:/|check-pr-body-check.sh'
