# Throughput panel change 4 (lab lane L2, P-872, 30 Nov; file named OS-0l2c4.sh: check-guards-d.sh reads only OS-<digits>…):
# lane-watchdog.py names lane PRs with no push for 90 min and wakes each head once. Each row switches one rule off, so
# check-lane-watchdog.sh must then fail.
TESTS="$TESTS check-lane-watchdog.sh"
MUT="$MUT"'
L2c4 quiet|product/tools/lane-watchdog.py|s/^        if not quiet:$/        if False:/|check-lane-watchdog.sh
L2c4 once|product/tools/lane-watchdog.py|s/^        if p\["headSha"\] in (p.get("woken") or \[\]):$/        if False:/|check-lane-watchdog.sh
L2c4 rerun|product/tools/lane-watchdog.py|s/^    first = "\/rerun failed\\n\\n" if p.get("failed") else ""$/    first = ""/|check-lane-watchdog.sh
L2c4 memory|product/tools/lane-watchdog.py|s/^    p\["woken"\] = \[sha\] if any(.*/    p["woken"] = []/|check-lane-watchdog.sh
L2c4 ci only|product/tools/lane-watchdog.py|s/^    p\["other"\] = sorted(.*/    p["other"] = []; p["failed"] = sorted({c["name"] for c in checks if c.get("conclusion") == "failure"})/|check-lane-watchdog.sh
L2c4 newest|product/tools/lane-watchdog.py|s/for p in sorted(prs, key=lambda x: -x\["number"\])/for p in sorted(prs, key=lambda x: x["number"])/|check-lane-watchdog.sh'
