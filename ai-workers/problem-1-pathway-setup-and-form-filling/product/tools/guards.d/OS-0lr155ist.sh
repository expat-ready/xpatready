# LR-155 slice (memory-enforcement audit 27 Nov, top 15 no. 2; fresh review of #4285, review of #4309): ist-time-guard.py
# (P-302) passes plans on a later day over 6 h ahead, quoted words kept as said, a bare time after an earlier date in the
# same clause and first/restarts plans, found by a replay of 4 days of real STATE/DECISIONS lines; near midnight, in another
# clause or in a stamp position it still judges. Each row switches one part off, so check-ist-time-guard.sh must fail.
MUT="$MUT"'
LR155I quoted|product/tools/ist-time-guard.py|s/^        unquoted = QUOTED.sub(.*/        unquoted = line/|check-ist-time-guard.sh
LR155I stampquote|product/tools/ist-time-guard.py|s/m.group(0) if STAMP.search(line\[:m.start()\]) else //|check-ist-time-guard.sh
LR155I laterday|product/tools/ist-time-guard.py|s/^                    if kind != "t" and when.date() > now.date() and gap > timedelta(hours=6) and not STAMP.search(masked\[:m.start()\]):/                    if False:/|check-ist-time-guard.sh
LR155I gap6|product/tools/ist-time-guard.py|s/ and gap > timedelta(hours=6) and not STAMP/ and not STAMP/|check-ist-time-guard.sh
LR155I earlier|product/tools/ist-time-guard.py|s/^                    elif kind == "t" and not rowday and _earlier_date(unquoted\[:m.start()\], now, yr):/                    elif False:/|check-ist-time-guard.sh
LR155I clause|product/tools/ist-time-guard.py|s/^    before = re.split(.*/    pass/|check-ist-time-guard.sh
LR155I first|product/tools/ist-time-guard.py|s/(by.until.till.before.first.restarts.starts.opens.launches.resumes)/(by.until.till.before.restarts.starts.opens.launches.resumes)/|check-ist-time-guard.sh
LR155I restart|product/tools/ist-time-guard.py|s/.first.restarts.starts.opens.launches.resumes)/.first)/|check-ist-time-guard.sh'
