#!/usr/bin/env python3
"""A498 (founder, 30 Nov 10:0x IST: "you are only reporting lab status, not product? include both and enforce it"):
one line for every Lead report, the product's Release 1 progress, printed by lab-progress.py ABOVE the lab line.

Usage: product-progress.py [--ref origin/main] [--file CAPABILITIES.md] [--base-file CAPABILITIES.md] [--now ISO]
Counts the R1 rows of qa/CAPABILITIES.md on the ref (default origin/main) by Status (Works / Partial / Not built), the
Works at 07:00 IST today (the cycle start, A244) from the last origin/main commit before then, and the gap to each
target the founder set (A494): TARGETS below. 🟢 when Works now is on or above the straight line from the cycle start
to the next target, else 🔴. Only qa writes Status (P-219, P-314), so the count is qa's, never a builder's claim.
Exit 0 always (a report, not a gate). --file / --base-file / --now: tests.
"""
import os, re, subprocess, sys
from datetime import datetime, timezone, timedelta

IST = timezone(timedelta(hours=5, minutes=30))
TARGETS = [(datetime(2026, 12, 1, 8, 0, tzinfo=IST), 72), (datetime(2026, 12, 3, 8, 0, tzinfo=IST), 82)]   # A494
START = (datetime(2026, 11, 30, 8, 0, tzinfo=IST), 67)   # A494: "from 67 on 30 Nov 08:00"
arg = lambda k: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else None
ref = arg('--ref') or 'origin/main'
here = os.path.dirname(os.path.abspath(__file__))
top = subprocess.run(['git', 'rev-parse', '--show-toplevel'], cwd=here, capture_output=True, text=True).stdout.strip()
rel = os.path.relpath(os.path.join(here, '..', 'qa', 'CAPABILITIES.md'), top) if top else ''

def show(r):
    return subprocess.run(['git', 'show', f'{r}:{rel}'], cwd=here, capture_output=True, text=True).stdout

def counts(text):
    c = {'Works': 0, 'Partial': 0, 'Not built': 0, 'other': 0}
    for line in text.splitlines():
        if not re.match(r'^\| R1\.\d+ \|', line):
            continue
        cells = [x.strip() for x in line.split('|')]
        st = cells[4] if len(cells) > 4 else ''
        c[st if st in c else 'other'] += 1
    return c

now = datetime.fromisoformat(arg('--now')) if arg('--now') else datetime.now(IST)
text = open(arg('--file'), encoding='utf-8').read() if arg('--file') else show(ref)
c = counts(text)
total = sum(c.values())
if not total:
    print(f'🔴 product: Release 1 capabilities not readable on {ref}'); sys.exit(0)
cyc = now.replace(hour=7, minute=0, second=0, microsecond=0)
if now < cyc:
    cyc -= timedelta(days=1)
if arg('--base-file'):
    base = counts(open(arg('--base-file'), encoding='utf-8').read())['Works']
else:
    bc = subprocess.run(['git', 'rev-list', '-1', f'--before={cyc.isoformat()}', ref], cwd=here, capture_output=True, text=True).stdout.strip()
    base = counts(show(bc))['Works'] if bc else None
since = '' if base is None else f' · {c["Works"] - base:+d} since 07:00 IST'
parts, mark = [], '🟢'
prev_t, prev_n = START
for t, n in TARGETS:
    if now < t:
        h = (t - now).total_seconds() / 3600
        parts.append(f'{n} by {t.strftime("%d %b %H:%M")} IST: need {max(n - c["Works"], 0)} in {h:.0f} h')
        if not any(': need ' in x for x in parts[:-1]):   # the first target still ahead decides the pace: on or above the straight line from the last point
            frac = max(0.0, min(1.0, (now - prev_t).total_seconds() / (t - prev_t).total_seconds()))
            if c['Works'] < prev_n + frac * (n - prev_n):
                mark = '🔴'
    else:
        parts.append(f'{n} by {t.strftime("%d %b %H:%M")} IST: {"met" if c["Works"] >= n else "missed by " + str(n - c["Works"])}')
        if c['Works'] < n:
            mark = '🔴'
    prev_t, prev_n = t, n
print(f'{mark} product: Release 1 Works {c["Works"]}/{total} on {ref} (Partial {c["Partial"]}, Not built {c["Not built"]}){since} · '
      + ' · '.join(parts))
