#!/usr/bin/env python3
"""A427/A440: one line for every Lead check — lab register progress against the committed plan.

Usage: lab-progress.py [--ref origin/main] [--results F] [--rules-file F] [--rules]
Reads design/lab-register-2026-11-27.md on the ref (default origin/main), counts live rows (not DROP,
not MERGED-INTO, not DEFERRED: those are counted apart, LR-173) by gate (Status starts with Built / Proven), and compares with the plan the founder
was given (A420): all Built by 27 Nov 23:00 IST, all Proven by 28 Nov 10:00 IST.
The rate is measured from the previous run's snapshot (kept in $TMPDIR/lab-progress.log), never assumed.
P-868 (30 Nov): "Proven" counts only rows whose last nightly re-proof passed (lab-proofs.py run, pushed by
.github/workflows/lab-proofs.yml to the branch lab/proof-results); Proven rows that are manual, failed or not re-run are
shown apart. --results F reads a results file instead (tests); with --file and no --results there are none.
Line 0 (A498, 30 Nov): product-progress.py's 🟢/🔴 product line, first. Line 1 (unchanged start, the Lead's check reads it): 🟢/🔴 lab: Built b/L, Proven by machine p/L, then the split.
Line 2: the rule register's "Enforced by" column of RULES.md (or --rules-file F) as machine / partial / script by hand /
prose only. --rules prints line 2 alone. Exit 0 always (a report, not a gate).
"""
import os, re, subprocess, sys, time
from datetime import datetime, timezone, timedelta

IST = timezone(timedelta(hours=5, minutes=30))
BUILT_BY = datetime(2026, 11, 27, 23, 0, tzinfo=IST)
PROVEN_BY = datetime(2026, 11, 28, 10, 0, tzinfo=IST)
ref = sys.argv[sys.argv.index('--ref') + 1] if '--ref' in sys.argv else (sys.argv[sys.argv.index('--file') + 1] if '--file' in sys.argv else 'origin/main')
here = os.path.dirname(os.path.abspath(__file__))
rel = os.path.relpath(os.path.join(here, '..', 'design', 'lab-register-2026-11-27.md'),
                      subprocess.run(['git', 'rev-parse', '--show-toplevel'], cwd=here, capture_output=True, text=True).stdout.strip())
text = (open(sys.argv[sys.argv.index('--file') + 1], encoding='utf-8').read() if '--file' in sys.argv
        else subprocess.run(['git', 'show', f'{ref}:{rel}'], cwd=here, capture_output=True, text=True).stdout)   # --file: tests
RES_REF, RES_FILE = 'origin/lab/proof-results', 'lab-proof-results.tsv'
if '--file' not in sys.argv and '--rules' not in sys.argv:   # A498: the product line comes first in every Lead report
    subprocess.run([sys.executable, '-I', os.path.join(here, 'product-progress.py'), '--ref', ref])
    sys.stdout.flush()


def rules_line():
    """machine (CI/GitHub/hook, no "part"/"owed") · partial (any enforcer with "part" or "owed") · script by hand · prose."""
    if '--rules-file' in sys.argv:
        try:
            body = open(sys.argv[sys.argv.index('--rules-file') + 1], encoding='utf-8').read()
        except OSError:
            body = ''
    elif '--file' in sys.argv:   # a test's register: the RULES.md beside these tools, when there is one
        try:
            body = open(os.path.join(here, '..', 'RULES.md'), encoding='utf-8').read()
        except OSError:
            body = ''
    else:   # the same ref as the register (default origin/main), so both lines describe one commit
        body = subprocess.run(['git', 'show', f'{ref}:{os.path.join(os.path.dirname(os.path.dirname(rel)), "RULES.md")}'],
                              cwd=here, capture_output=True, text=True).stdout
    lines = body.split('\n')
    n = {'machine': 0, 'partial': 0, 'script': 0, 'prose': 0}
    owed = 0
    for line in lines:
        if not line.startswith('|') or line.startswith('|---'):
            continue
        c = [x.strip() for x in line.split('|')]
        if len(c) < 5 or c[1] == 'ID':
            continue
        e = c[3]
        if e.lower().startswith('prose') or not e:
            n['prose'] += 1
        elif re.search(r'\b(part|owed)\b', e, re.I):
            n['partial'] += 1
            owed += bool(re.search(r'\bowed\b', e, re.I))
        elif re.search(r'\b(CI|hook|GitHub)\b', e):
            n['machine'] += 1
        else:
            n['script'] += 1
    total = sum(n.values())
    if not total:
        return f'🔴 rules: no rule rows read in RULES.md on {ref}'
    return (f"rules: {total} in RULES.md on {ref} · machine-enforced {n['machine']} (CI, GitHub or hook, no part or owed) · "
            f"partial {n['partial']} ({owed} of them owed: not built) · script run by hand {n['script']} · prose only {n['prose']}")


if '--rules' in sys.argv:
    print(rules_line()); sys.exit(0)

# P-868: the last nightly re-proof, {id: pass|fail|manual}, and its header (sha, time)
res_text = ''
if '--results' in sys.argv:
    try:
        res_text = open(sys.argv[sys.argv.index('--results') + 1], encoding='utf-8').read()
    except OSError:
        res_text = ''
elif '--file' not in sys.argv:
    try:   # git only: refresh the results branch quietly; a failed fetch keeps the last one fetched
        subprocess.run(['git', 'fetch', '-q', 'origin', '+refs/heads/lab/proof-results:refs/remotes/origin/lab/proof-results'],
                       cwd=here, capture_output=True, timeout=20)
    except Exception:
        pass
    res_text = subprocess.run(['git', 'show', f'{RES_REF}:{RES_FILE}'], cwd=here, capture_output=True, text=True).stdout
res, res_head = {}, ''
for rl in res_text.split('\n'):
    if rl.startswith('# lab-proof results'):
        res_head = rl
        continue
    rc = rl.split('\t')
    if len(rc) >= 2 and re.match(r'^LR-\d+$', rc[0]) and rc[1] in ('pass', 'fail', 'manual'):
        res[rc[0]] = rc[1]
res_age = ''
m = re.search(r'· ([0-9a-f]{7,40}|unknown) · (\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ)', res_head)   # unknown: run outside git
if m:
    age_h = (datetime.now(timezone.utc) - datetime.strptime(m.group(2), '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc)).total_seconds() / 3600
    res_age = f'nightly re-proof {m.group(1)[:9]}, {age_h:.0f} h ago' + (' (over 36 h: stale)' if age_h > 36 else '')
else:
    res_age = 'no nightly re-proof read'

live = built = proven = deferred = 0
by = {'pass': 0, 'fail': 0, 'manual': 0, 'none': 0}
for line in text.split('\n'):
    if not re.match(r'^\| LR-\d+', line):
        continue
    c = [x.strip() for x in line.split('|')]
    if len(c) < 11 or c[4].startswith(('DROP', 'MERGED-INTO')):
        continue
    if c[4].startswith('DEFERRED'):   # LR-173 (P-861): out of the goal, counted apart (register-rows.py due watches their triggers)
        deferred += 1
        continue
    live += 1
    st = c[8]
    if st.startswith('Proven'):
        built += 1
        k = res.get(c[1], 'none')
        by[k] += 1
        proven += k == 'pass'
    elif st.startswith('Built') and not st.startswith('Built pending'):
        built += 1
if not live:
    print('🔴 lab: register not readable on ' + ref); sys.exit(0)
now = datetime.now(IST)
log = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'lab-progress.log')
rate = None
try:
    last = open(log).read().split('\n')[-2].split()
    dt_h = (time.time() - float(last[0])) / 3600
    if dt_h > 0.2:
        rate = (built - int(last[1])) / dt_h
except Exception:
    pass
try:
    if '--file' not in sys.argv:   # a test or by-hand run on a file never feeds the measured rate
        open(log, 'a').write(f'{time.time():.0f} {built} {proven}\n')
except Exception:
    pass
h_left = max((BUILT_BY - now).total_seconds() / 3600, 0.01)
need = (live - built) / h_left
on_track = rate is not None and rate >= need
mark = '🟢' if on_track else '🔴'
eta = ''
if rate and rate > 0:
    eta = ' · Built ETA at this rate ' + (now + timedelta(hours=(live - built) / rate)).strftime('%d %b %H:%M IST')
rate_s = 'not yet measured' if rate is None else f'{rate:.1f} rows/h'
print(f'{mark} lab: Built {built}/{live} ({100*built//live}%), Proven by machine {proven}/{live} ({100*proven//live}%) on {ref} · '
      f'Proven in the register {by["pass"] + by["fail"] + by["manual"] + by["none"]}: by machine {by["pass"]}, manual {by["manual"]}, '
      f'failed {by["fail"]}, not re-run {by["none"]} ({res_age}) · '
      f'plan Built 27 Nov 23:00, Proven 28 Nov 10:00 IST · need {need:.1f} rows/h, measured {rate_s}{eta} · '
      f'{deferred} deferred (out of the goal)')
print(rules_line())
