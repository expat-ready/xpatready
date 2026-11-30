# LR-104 (file named OS-0lr104.sh: check-guards-d.sh reads only OS-<digits>...; FP #176, OS-54): every recurring routine has a
# turn cap and a run log and reads main, judged by routine-check.py from the routine list.
TESTS="$TESTS check-routine-check.sh"   # LR-104: routine-check.py flags a recurring routine without a cap or a log
MUT="$MUT"'
LR104 enabled|product/tools/routine-check.py|s/ or not r.get("enabled")//|check-routine-check.sh
LR104 exit|product/tools/routine-check.py|s/return 1 if bad else 0/return 0/|check-routine-check.sh
LR104 cap|product/tools/routine-check.py|s/("no turn cap", CAP.search(prompt)), //|check-routine-check.sh
LR104 log|product/tools/routine-check.py|s/("no run log", LOG.search(prompt)),//|check-routine-check.sh
LR104 old|product/tools/routine-check.py|s/(f"reads {OLD}", OLD not in prompt)//|check-routine-check.sh
LR104 unread|product/tools/routine-check.py|s/the list could not be read ({e})"); return 2/x"); return 0/|check-routine-check.sh
LR104 negative|product/tools/routine-check.py|s/(?<!no )(?<!no a )(?<!without )(?<!without a )run log/run log/|check-routine-check.sh
LR104 number|product/tools/routine-check.py|s/turn cap\\W{0,3}(?:of .at most )?\\d+/turn cap/|check-routine-check.sh'
