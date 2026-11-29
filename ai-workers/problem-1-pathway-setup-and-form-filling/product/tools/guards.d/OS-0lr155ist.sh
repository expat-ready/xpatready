# LR-155 slice (memory-enforcement audit 27 Nov, top 15 no. 2; fresh review of #4285): ist-time-guard.py (P-302) passes
# plans on a later day, quoted words kept as said, a bare time after an earlier date and first/restart plans, found by a
# replay of 4 days of real STATE/DECISIONS lines. Each row switches one part off, so check-ist-time-guard.sh must fail.
MUT="$MUT"'
LR155I quoted|product/tools/ist-time-guard.py|s/^        masked = QUOTED.sub(lambda m: "#" \* len(m.group(0)), line)/        masked = line/|check-ist-time-guard.sh
LR155I laterday|product/tools/ist-time-guard.py|s/^                    if kind != "t" and when.date() > now.date() and not STAMP.search(masked\[:m.start()\]):/                    if False:/|check-ist-time-guard.sh
LR155I earlier|product/tools/ist-time-guard.py|s/^                    elif kind == "t" and not rowday and _earlier_date(line\[:m.start()\], now, yr):/                    elif False:/|check-ist-time-guard.sh
LR155I first|product/tools/ist-time-guard.py|s/(by.until.till.before.first)/(by.until.till.before)/|check-ist-time-guard.sh
LR155I restart|product/tools/ist-time-guard.py|s/.restarts?.starts?.opens?.launch(?:es)?.resumes?)/)/|check-ist-time-guard.sh'
