# LR-155 range-end gap (review of #4340, P-302): ist-time-guard.py judges a range's end when a done or check word comes
# before the range ("worked 00:30-01:45", "check ~01:45-01:50"); a plan, a bare window, an earlier date and a range end
# already written still pass; a planned window's end never excuses a bare stamp, and a date after the range is its day
# (review of #4352). Each row switches one part off, so check-ist-time-guard.sh must fail.
MUT="$MUT"'
LR155R loop|product/tools/ist-time-guard.py|s/^        for m in RANGE.finditer(unquoted):/        for m in []:/|check-ist-time-guard.sh
LR155R past|product/tools/ist-time-guard.py|s/^PAST_BEFORE = re.compile(.*/PAST_BEFORE = re.compile(r"")/|check-ist-time-guard.sh
LR155R plan|product/tools/ist-time-guard.py|s/if STAMP.search(before) or PLAN_END.search(before) or not/if STAMP.search(before) or not/|check-ist-time-guard.sh
LR155R earlier|product/tools/ist-time-guard.py|s/^            elif not rowday and _earlier_date(before, now, yr):/            elif False:/|check-ist-time-guard.sh
LR155R utc|product/tools/ist-time-guard.py|s/(?!\\s\*(?:UTC.GMT.Z\\b))(?:(?:/(?:(?:/|check-ist-time-guard.sh
LR155R tokens|product/tools/ist-time-guard.py|s/^    return {m.group(4) for line in text.splitlines() for m in RANGE.finditer(line)}/    return set()/|check-ist-time-guard.sh
LR155R rangetok|product/tools/ist-time-guard.py|s/ and not (isinstance(t, RangeEnd) and t in range_ends(old))/ and not (t in range_ends(old))/|check-ist-time-guard.sh
LR155R date|product/tools/ist-time-guard.py|s/^                day = g\[7\] and datetime(/                day = False and datetime(/|check-ist-time-guard.sh
LR155R datelater|product/tools/ist-time-guard.py|s/gap = None if day.date() > now.date() and gap > timedelta(hours=6) else gap/gap = gap/|check-ist-time-guard.sh'
