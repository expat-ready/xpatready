#!/usr/bin/env python3
"""Build the completion register rows (CR-001...) from files on main.
Run from the product folder: python3 -I build.py <scratch dir>  -> rows.json
Inputs: qa/CAPABILITIES.md, BACKLOG.md, design/cutlist-forecast-2026-12-10/rows.csv,
design/r1-resort-2026-12-09/resort.csv, design/production-inputs-checklist-2026-12-08.md,
design/ag7109-build-rows-2026-12-09.md, design/full-power-plan-2026-11-17.md,
scratch: merges.txt (git log of main merges), openprs.txt (GitHub open PRs), asks.tsv, decisions.tsv
"""
import csv, json, re, sys, collections

S = sys.argv[1]
TR = {
    'R1': 'Release 1 capability', 'PL': 'Production look', 'REQ': 'Additional requirements (triage)',
    'PC': 'Pathway Configurator studio', 'LAB': 'Lab clean-up', 'PROD': 'Production deploy & outside accounts',
    'DEMO': 'Investor demo & team-code comparison'}
rows = []

def add(**k):
    k.setdefault('depends', ''); k.setdefault('eta', ''); k.setdefault('evidence', '')
    rows.append(k)

def short(s, n=170):
    s = re.sub(r'\*\*|`', '', s).strip()
    s = re.sub(r'\s+', ' ', s)
    m = re.match(r'(.{20,}?[.;])\s', s)
    if m and len(m.group(1)) <= n:
        s = m.group(1)
    return s if len(s) <= n else s[:n - 1].rstrip() + '…'

# ---------- PR evidence ----------
merged = []  # (num, date, text)
for l in open(f'{S}/merges.txt'):
    p = l.rstrip('\n').split('\t')
    if len(p) < 3:
        continue
    m = re.search(r'Merge pull request #(\d+)', p[2])
    if m:
        merged.append((int(m.group(1)), p[1], '\t'.join(p[2:])))
openp = []
for l in open(f'{S}/openprs.txt'):
    m = re.match(r'(\d+) (True|False) (\S+) \| (.*)', l)
    if m and not m.group(3).startswith('mergify/'):
        openp.append((int(m.group(1)), m.group(2) == 'True', m.group(3) + ' ' + m.group(4)))
# merged text = subject + tab + body; keep the PR title (body) only
merged = [(n, d, t.split('\t', 1)[1] if '\t' in t else t) for n, d, t in merged]

def idre(i):
    return re.compile(r'(?<![\w.-])' + re.escape(i) + r'(?![\w])', re.I)

NONPRODUCT = re.compile(r'^(records|qa|docs: records)\b', re.I)
def head(t):
    t = re.sub(r'^Merge pull request #\d+ from \S+\s*', '', t).strip()
    return '' if NONPRODUCT.match(t) else t.split(' — ')[0]
def pr_status(i):
    r = idre(i)
    op = [n for n, d, t in openp if r.search(head(t.split(' ', 1)[1] if ' ' in t else t))]
    mg = [(n, d) for n, d, t in merged if r.search(head(t))]
    return op, mg

# ---------- 1. Release 1 capabilities and studio rows ----------
cap = open('qa/CAPABILITIES.md').read().splitlines()
for l in cap:
    c = [x.strip() for x in l.split('|')]
    if re.match(r'\| R1\.\d+', l):
        i, name, mod, st, tested, done = c[1], re.sub(r'^\d+\s+', '', c[2]), c[3], c[4], c[5], c[7]
        if st == 'Works':
            add(src=i, name=name, track='R1', owner='qa', status='Done', evidence=f'qa/CAPABILITIES.md {i}: Works, tested on {tested}',
                done_when=short(done), eta='')
        else:
            add(src=i, name=name, track='R1', owner='founder' if i == 'R1.1' else 'runtime lane', status='Founder step' if i == 'R1.1' else 'In flight',
                evidence=f'qa/CAPABILITIES.md {i}: {st}, tested on {tested}', done_when=short(done), eta='10 Dec 14:00 IST (est., rolling-flow-plan v2)',
                depends='founder: SmokeStaffRead redeploy + xr/staging/SMOKE_STAFF_TOTP secret (P-988)' if i == 'R1.1' else 'QA-1060 fix; passkey device step QA-1059 (founder)')
    elif re.match(r'\| C\d+\.\d+', l):
        i, name, ms, st, tested, done = c[1], c[3], c[4], c[5], c[6], c[7]
        if st == 'Works':
            add(src=i, name=name, track='PC', owner='qa', status='Done', evidence=f'qa/CAPABILITIES.md {i}: Works, tested on {tested}', done_when=short(done))
        elif ms == 'Parked':
            add(src=i, name=name, track='PC', owner='Lead', status='Dropped', evidence=f'qa/CAPABILITIES.md {i}: {st}, Parked',
                done_when='—', reason='Parked online-portal capture (P-102); the Chrome fill extension stays out of Release 1 (P-960 (3), R1-RESORT founder rows)')
        elif ms.startswith('Team'):
            add(src=i, name=name, track='PC', owner='Lead', status='Dropped', evidence=f'qa/CAPABILITIES.md {i}: {st}, {ms}',
                done_when='—', reason=f'Partner team builds it ({ms}); not ours to build')
        elif ms == 'M4':
            add(src=i, name=name, track='PC', owner='Lead', status='Dropped', evidence=f'qa/CAPABILITIES.md {i}: {st}, M4',
                done_when='—', reason='Chrome "Fill this screen" extension is out of Release 1 (P-960 (3))')
        else:
            add(src=i, name=name, track='PC', owner='runtime lane', status='Not shaped', evidence=f'qa/CAPABILITIES.md {i}: {st} ({ms})',
                done_when=short(done), eta='shape by 14 Dec 11:00 IST re-forecast')

# ---------- 2. Backlog rows, line 1137 to the end (current sections) ----------
bl = open('BACKLOG.md').read().splitlines()
SKIP_SECT = ('## Owners',)
section = ''
hdr = None
seen = set()

def area_owner(a):
    a = a.lower()
    if a.startswith('founder'):
        return 'founder'
    for w in ('runtime', 'screens', 'forms', 'evidence', 'qa', 'deploy'):
        if a.startswith(w) or a.startswith('**' + w):
            return w + ' lane'
    return 'Lead'

def track_for(i, area, sect):
    u = i.upper()
    if u.startswith('PL-'):
        return 'PL'
    if u.startswith(('IR', 'TRUST-', 'DD-4', 'N-LIFT', 'GTM-3')) or u == 'PORT-CHECK' and False:
        return 'DEMO'
    if u.startswith(('DD-3', 'DD-5', 'STAGING', 'GTM', 'PF-4PCOG', 'DEPLOY-ENV', 'D6-', 'TRK-8D-73')):
        return 'PROD'
    if u.startswith(('PIPE', 'LAB-', 'L-PIPE', 'RUNS-', 'ENF-', 'QA-AUTO', 'QA-J', 'LEAD-WATCH', 'FOUNDER-', 'PORT-CHECK', 'DD-1', 'DD-2', 'DD-6', 'IR8-PIN', 'B164', 'B165', 'B168', 'MIGRATION')):
        return 'LAB'
    if u.startswith(('AG17', 'CP9', 'RQ-', 'AG7109', 'B170', 'I18N', 'AG11', 'P940', 'DD-7', 'X-', 'TRK-8D-09', 'TRK-8D-33', 'TRK-8D-30', 'TRK-8D-31', 'TRK-8D-40')):
        return 'REQ'
    if u.startswith(('ADOBE', 'FORMS-80', 'B174', 'B166', 'B169', 'B167', 'C3.', 'G1-', 'N', 'TRK-8D-52')) and not u.startswith('N-LIFT'):
        return 'PC'
    return 'R1'

sect_date = ''
for ln, l in enumerate(bl, 1):
    if ln < 1137:
        continue
    if l.startswith('## '):
        section = l[3:].strip(); hdr = None
        m = re.search(r'(\d{1,2} (?:Oct|Nov|Dec))', section)
        sect_date = m.group(1) if m else ''
        continue
    if l.startswith('|'):
        c = [x.strip() for x in l.strip().strip('|').split('|')]
        if set(''.join(c)) <= set('-: '):
            continue
        if c[0] in ('#', 'Row', 'ID', 'Register item', 'Row(s)') or c[0].startswith('Row'):
            hdr = [h.lower() for h in c]; continue
        if hdr is None:
            continue
        raw = re.sub(r'\*\*|~~', '', c[0]).strip()
        if raw.startswith('B170h'):
            continue
        i = raw.split(' ')[0].rstrip(':')
        if section.startswith('Register follow-ups'):
            i = re.match(r'(TRK-8D-\d+)', raw).group(1) if re.match(r'TRK-8D-\d+', raw) else i
        rest = raw[len(i):].strip(' ()')
        d = dict(zip(hdr, c))
        what = d.get('what') or d.get('what, in plain words') or d.get('item') or d.get('item ') or d.get('rows') or (c[2] if len(c) > 2 else '')
        if section.startswith('Register follow-ups'):
            what = raw + ': ' + c[1]
        done = next((v for k, v in d.items() if k.startswith('done when')), '')
        area = d.get('area', '') or d.get('lane', '') or d.get('owner', '')
        key = i.upper()
        if key in seen:
            continue
        seen.add(key)
        add(src=i, name=short((rest + ' ' + what).strip() if rest and not rest[0].isdigit() else what, 150), track=track_for(i, area, section),
            owner=area_owner(area) if area else 'Lead', status='?', done_when=short(done) if done else '', section=section, sect_date=sect_date, line=ln)
    elif re.match(r'\* \*\*([A-Z][\w.-]+)', l):
        i = re.match(r'\* \*\*([A-Z][\w.-]+)', l).group(1)
        if i.upper() in seen:
            continue
        seen.add(i.upper())
        m = re.match(r'\* \*\*[^(]*\(([^)]*)\)', l)
        area = m.group(1) if m else ''
        add(src=i, name=short(re.sub(r'^\* \*\*[^*]*\*\*:?', '', l), 150), track=track_for(i, area, section), owner=area_owner(area),
            status='?', done_when='', section=section, sect_date=sect_date, line=ln)

# AG7109 build rows (design file; not yet in BACKLOG)
for l in open('design/ag7109-build-rows-2026-12-09.md'):
    m = re.match(r'\| \*\*(AG7109-\w+|B170f)\*\* \| (\w+) \| \*\*([^*]+)\*\*', l)
    if m and m.group(1).upper() not in seen:
        seen.add(m.group(1).upper())
        add(src=m.group(1), name=m.group(3).strip(), track='REQ', owner=m.group(2) + ' lane', status='?', done_when='named test in design/ag7109-build-rows-2026-12-09.md',
            section='AG7109 build rows (design file, not in BACKLOG)', sect_date='9 Dec', line=0)

# statuses for backlog-derived rows
READY_SECT = ('Ready rows, shaped',)
for r in rows:
    if r['status'] != '?':
        continue
    op, mg = pr_status(r['src'])
    sect = r.get('section', '')
    if op:
        r['status'] = 'In flight'; r['evidence'] = 'open PR ' + ', '.join(f'#{n}' for n in op) + (f'; earlier merged #{mg[0][0]}' if mg else '')
        r['eta'] = 'est. 11 Dec 20:00 IST'
    elif mg:
        titles = [head(t) for n, d, t in merged if n in {m[0] for m in mg}]
        parts = any(re.search(r'\b(part \d|step [A-Z]\b|part 1)', t, re.I) for t in titles)
        last = any(re.search(r'\b(last part|final part|step B)\b', t, re.I) for t in titles)
        if parts and not last:
            r['status'] = 'In flight'; r['evidence'] = 'part merged ' + ', '.join(f'#{n} ({d})' for n, d in mg[:3]) + '; later parts not seen on main'
            r['eta'] = 'est. 12 Dec 20:00 IST'
        else:
            r['status'] = 'Done'; r['evidence'] = 'merged ' + ', '.join(f'#{n} ({d})' for n, d in mg[:3]) + ' (PR title match)'
    elif sect.startswith(READY_SECT) or 'READY' in sect or sect.startswith('24/7') or sect.startswith('AG-17 and CP-9') or sect.startswith('AG7109'):
        r['status'] = 'Ready'; r['evidence'] = f'BACKLOG.md:{r["line"]} shaped' if r['line'] else 'design/ag7109-build-rows-2026-12-09.md'
        r['eta'] = 'est. by 15 Jan 2027 RC freeze' if r['track'] == 'REQ' else 'est. 12 Dec'
    else:
        r['status'] = 'Not shaped'; r['evidence'] = f'BACKLOG.md:{r["line"]} ({sect[:60]})'
        old = r['sect_date'] and (r['sect_date'].endswith(('Oct', 'Nov')))
        if old or sect.startswith(('Now', 'Next', 'Later', 'Features')):
            r['note'] = 'stale: section dated before 1 Dec with no PR; Lead confirms or drops at the 14 Dec re-forecast'
        r['eta'] = 'shape by 14 Dec 11:00 IST re-forecast'
    if r['owner'] == 'founder' and r['status'] not in ('Done',) and not r.get('note'):
        r['status'] = 'Founder step'
    if not r.get('done_when'):
        r['done_when'] = 'shaped row with a testable Done when (Lead), then built and proven'

# Specific known facts (from STATE/rolling plan on main, 10 Dec)
DONE_ON_MAIN = {
    'PIPE-FLAKE-FO3ST3': '164fec08 (8 Dec): tests/check_fo3st3_types_browser.ts lines 206-209 wait for the Dubai reload and compute the hour (#5989 fix)',
    'ENF-OPENER': '0dc4976dd1 (OPENER-ROOT-BODY, #5904): qa-pr-trigger.yml line 14, qa-pr-opener.sh line 83',
    'ENF-943': '73773fee3d (L-PIPE8 P6): lead-blockers.py check (c), tests in check-lead-blockers.sh, run by lead-watch.sh',
}
for r in rows:
    s = r['src'].upper()
    # S6 batch 3 (10 Dec): found done on main while shaping; their PR titles do not name the row, so the title match misses them
    if s in DONE_ON_MAIN:
        r['status'] = 'Done'; r['evidence'] = DONE_ON_MAIN[s]; r['eta'] = ''; r.pop('note', None)
    if s == 'FOUNDER-VIEW' and r['status'] != 'Done':
        r['status'] = 'Ready'
    if s in ('QA-1060',):
        r['eta'] = '10 Dec 13:30 IST (est., rolling-flow-plan v2)'
    if s == 'LAB-AUT-6':
        r['depends'] = 'founder: setup-token'
    if s == 'N-LIFT':
        r['track'] = 'DEMO'
    if s == 'LAB-AUT-1' and r['status'] == 'Done':
        r['status'] = 'In flight'; r['evidence'] += '; step B (required queue condition) pending per STATE A610'
    if s == 'QA-1060':
        r['status'] = 'Ready'; r['owner'] = 'runtime lane'; r['evidence'] = 'BACKLOG ready row; lane starts at the founder\'s typed turn (rolling-flow-plan v2)'
    if s == 'LAB-AUT-6' and r['status'] == 'Done':
        r['status'] = 'Founder step'; r['evidence'] += '; pilot row waits the founder\'s setup-token'
    if s == 'PL-6':
        r['track'] = 'DEMO'; r['depends'] = 'IR-1; PL-2'
    if s == 'PL-7':
        r['status'] = 'Dropped'; r['reason'] = 'French is after launch (P-960 (5); R1-RESORT founder rows); I18N-1 keeps the text translation-ready'
    if s == 'LAB-AUT-6':
        r['eta'] = '15–16 Dec (BACKLOG date)'
    if s in ('PL-14',):
        r['track'] = 'DEMO'

# ---------- 3. Cut list rows + P-967 re-sort ----------
R = list(csv.DictReader(open('design/r1-resort-2026-12-09/resort.csv')))
cut = list(csv.DictReader(open('design/cutlist-forecast-2026-12-10/rows.csv')))
mv = collections.defaultdict(collections.Counter)
for x in R:
    if x['source'] == 'cutlist':
        mv[x['cut_row']][x['new']] += 1
cite = [x for x in cut if x['proposal'] == 'Keep (R1)' and x['reason'].startswith('covered')]
add(src='CUTLIST-MUST (122 rows, %d ids)' % sum(len(x['ids'].split()) for x in cite), name='Cite the already-built requirement ids on their rows (tools/trace-requirements.py --cite)',
    track='REQ', owner='Lead', status='Not shaped', evidence='design/cutlist-forecast-2026-12-10/rows.csv: 122 "covered, cite only" rows',
    done_when='trace-requirements.py --gaps shows 0 of these 466 ids uncited', eta='est. 14 Dec 11:00 IST')
bl_ids = {r['src'].upper() for r in rows}
def lname(x):
    return short(x['reason'], 140)
for x in cut:
    if x in cite:
        continue
    cov = x['covered-by']
    inn = re.match(r'(?:in|parked in) ([A-Z][\w.-]+)', cov)
    base = dict(src=f"{x['row']} ({x['ids'][:60]}{'…' if len(x['ids'])>60 else ''})", name=lname(x), track='REQ', owner=f"{x['module']} → lane at shaping")
    if inn and (inn.group(1).upper() in bl_ids or inn.group(1).upper().rstrip('.') in bl_ids or inn.group(1).startswith(('AG17', 'CP9', 'RQ-', 'AG7109', 'CS-98', 'X-'))):
        add(**base, status='Dropped', reason=f'duplicate: the work is counted on the row(s) named here: {cov}', done_when='—', evidence='rows.csv covered-by')
        continue
    base['essential'] = 'yes (golden journey ' + x['journey'] + ')' if x['journey'].strip() else 'no: no golden journey (proposed after the demo; founder decides)'
    if x['proposal'] == 'Keep (R1)':
        add(**base, status='Not shaped', done_when=f"each id {x['ids'][:80]} cited on a Works row", evidence=f"rows.csv Keep (R1), size {x['size']}, {x['lane-days']} lane-days; {cov}",
            eta='est. 21 Dec 2026 – 5 Jan 2027 (cut list §1); freeze 15 Jan')
    else:
        m = mv[x['row']]
        if m['R1'] > 0:
            add(**base, status='Not shaped', done_when=f"each id cited on a Works row", evidence=f"rows.csv {x['proposal']} → P-967 re-sort: {m['R1']} ids into R1 ({x['size']}, {x['lane-days']} lane-days); {cov}",
                eta='decide at 14 Dec 11:00 IST re-forecast')
        else:
            why = ', '.join(f'{k} {v}' for k, v in m.items())
            add(**base, status='Dropped', reason=f'out of Release 1 by P-967 re-sort ({why}): AI layer, retired or a founder row', done_when='—', evidence='design/r1-resort-2026-12-09/resort.csv')

# triage Later/Won't ids moved into R1 by P-967 (no cut row): one row per module
tri = collections.Counter(x['module'] for x in R if x['source'] == 'triage' and x['new'] == 'R1')
for mod, n in sorted(tri.items(), key=lambda t: (t[0][:2], int(re.sub(r'\D', '', t[0]) or 0))):
    add(src=f'R1-RESORT {mod} ({n} ids)', name=f'{mod}: {n} triage Later/Won\'t ids moved into Release 1 by the founder\'s rule (P-967); not yet in rows', track='REQ',
        owner='Lead (shaping)', status='Not shaped', done_when=f'every {mod} id moved in is in a shaped row or cited on a Works row',
        evidence=f'design/r1-resort-2026-12-09/resort.csv (source triage, new R1, module {mod})', eta='decide at 14 Dec 11:00 IST re-forecast',
        essential='no: moved in by the P-967 rule, not by a journey (founder decides)')

# ---------- 4. Production inputs (P-938, P-957) ----------
for l in open('design/production-inputs-checklist-2026-12-08.md'):
    c = [x.strip() for x in l.strip().strip('|').split('|')]
    if len(c) == 5 and c[0].isdigit():
        who = c[3]
        st = 'Founder step' if who.lower().startswith('founder') else 'Ready'
        if c[0] == '0':
            st = 'Not shaped'; who = 'Lead'
        add(src=f'PROD-{c[0]} (P-938, P-957)', name=short(c[1], 140), track='PROD', owner='founder' if who.lower().startswith('founder') else 'Lead / deploy lane',
            status=st, done_when=short(re.sub(r'\*\*|`', '', c[1]), 110) + ': done, with its evidence recorded in the checklist', evidence='design/production-inputs-checklist-2026-12-08.md; why: ' + short(c[2], 120), eta=c[4] + ' IST' if 'Dec' in c[4] else c[4],
            depends='' if c[0] in '01' else ('PROD-1 yes' if c[0] != '1' else 'PROD-0'))

# ---------- 5. Founder asks ----------
for l in open(f'{S}/asks.tsv'):
    p = l.rstrip('\n').split('\t')
    if len(p) < 7:
        continue
    a, date, name, st, own, ev, dw = p[:7]
    dep = p[7] if len(p) > 7 else ''
    tr = 'LAB'
    if a in ('A602',):
        tr = 'PROD'
    if a in ('A395',):
        tr = 'DEMO'
    if a == 'A606-3':
        tr = 'PROD'
    add(src=a, name=name, track=tr, owner=own, status='Dropped' if st.startswith('Dropped') else ('Done' if st.startswith('Done') and 'owed' not in st else ('Not shaped' if 'owed' in st else st)),
        evidence=f'STATE.md founder asks ({date}); {ev}', done_when=dw if dw != '—' else '—', reason=ev if st.startswith('Dropped') else '', depends=dep,
        eta='' if st.startswith(('Done', 'Dropped')) else 'next founder typed turn' if st == 'Founder step' else 'est. 11 Dec 20:00 IST')

# ---------- 6. Decisions that promise work (from the agent sweep, verified lines only) ----------
try:
    for l in open(f'{S}/decisions.tsv'):
        p = l.rstrip('\n').split('\t')
        if len(p) >= 6:
            pid, name, tr, own, st, ev = p[:6]
            dw = p[6] if len(p) > 6 else ''
            add(src=pid, name=name, track=tr, owner=own, status=st, evidence=ev, done_when=dw or '—', reason=ev if st == 'Dropped' else '',
                eta='' if st in ('Done', 'Dropped') else 'est. 14 Dec 11:00 IST')
except FileNotFoundError:
    pass

# ---------- 6b. Extra hand-kept tracks: AI workers (ai.tsv), adopt from the partner team (adopt.tsv), Drive sync (drive.tsv) ----------
for fn in ('ai.tsv', 'adopt.tsv', 'drive.tsv'):
    try:
        lines = open(f'{S}/{fn}').read().splitlines()
    except FileNotFoundError:
        continue
    for l in lines:
        p = l.split('\t')
        if len(p) < 7 or l.startswith('#'):
            continue
        src, name, tr, own, st, ev, dw = p[:7]
        eta = p[7] if len(p) > 7 else ''
        dep = p[8] if len(p) > 8 else ''
        extra = {'essential': p[9]} if len(p) > 9 and p[9] else {}
        add(src=src, name=name, track=tr, owner=own, status=st, evidence=ev, done_when=dw, eta=eta, depends=dep, reason=ev if st == 'Dropped' else '', **extra)

# ---------- 7. Register-level rows (lab plans, investor demo, comparison) ----------
fp = open('design/full-power-plan-2026-11-17.md').read().splitlines()
open_n = 0
for l in fp[24:286]:
    if re.match(r'\| \d+[a-z]? \|', l):
        c = [x.strip() for x in l.split('|')]
        s = c[6].replace('**', '') if len(c) > 6 else ''
        if re.match(r'(Open|Doing|Unverified|Prepared|Requested)', s):
            open_n += 1
add(src='A164 full-power plan', name=f'Close or drop the {open_n} items still Open/Doing/Unverified in the 17 Nov full-power plan', track='LAB', owner='Lead', status='Not shaped',
    evidence=f'design/full-power-plan-2026-11-17.md §1 status column: {open_n} rows start Open/Doing/Unverified/Prepared/Requested (script count); lab moved to history by P-928 (#fddd2d8263)',
    done_when='every item shows Done, Superseded or Dropped with a reason (P-928 approval cited for lab items)', eta='est. 12 Dec 20:00 IST')
add(src='TRK-8D-01..119 work register', name='The 8 Dec work register is folded into this register', track='LAB', owner='Lead', status='Dropped',
    reason='duplicate: its items with owners became BACKLOG "Register follow-ups" rows, which this register carries', evidence='design/work-register-2026-12-08.md; BACKLOG.md "Register follow-ups"', done_when='—')
demo = [
    ('DEMO-DATE', 'Lead fixes the exact investor demo day inside the founder\'s window (Sun 13 or Mon 14 Dec; founder 10 Dec: in 3 to 4 days, no AI workers in the demo)', 'Lead', 'Not shaped', 'STATE.md and rolling-flow-plan name one demo day and this register\'s demo-ready count', 'est. 11 Dec 12:00 IST', ''),
    ('DEMO-SCRIPT', 'A 3-minute demo script on the finished story, every scene backed by a Works row', 'Lead', 'Not shaped', 'script lists 10 scenes, each with its R1/C row at Works on main; AI appears only as a concept (AI-Q1)', 'est. 11 Dec 20:00 IST', 'DEMO-DATE; PL-2'),
    ('DEMO-REHEARSAL', 'One full rehearsal on the golden demo copy, timed, no demo chrome, no errors', 'qa lane', 'Not shaped', 'qa report: the script walked end to end twice, 0 page errors, under 4 minutes', 'est. 12 Dec 20:00 IST', 'DEMO-SCRIPT; IR-1; IR-2b; PL-2'),
    ('DEMO-RECORD', 'The founder records the investor video from the rehearsed script', 'founder', 'Founder step', 'video file in the private home, scenes match the script', 'Sun 13 or Mon 14 Dec 2026 (founder 10 Dec)', 'DEMO-REHEARSAL; PL-6'),
    ('CMP-METHOD', 'Team-code comparison: method agreed (this register\'s section)', 'Lead', 'Done', 'method section on main, read-only, teams never people', '', ''),
    ('CMP-DATA', 'Team-code comparison: measure every number the method names, from the newest code/ capture and our main', 'evidence lane (Mac)', 'Not shaped', 'a dated table with each metric measured or marked "not measured: <why>", script and sample named', 'est. 14 Dec', 'CMP-METHOD; N-LIFT'),
    ('CMP-REPORT', 'Team-code comparison: private one-pager for the founder (share version only when the founder asks)', 'Lead', 'Not shaped', 'one page in the private home, every claim with its evidence; no people named', 'est. 15 Dec', 'CMP-DATA'),
]
for i, n, o, st, dw, eta, dep in demo:
    add(src=i, name=n, track='DEMO', owner=o, status=st, done_when=dw, eta=eta, depends=dep,
        evidence='product/design/completion-register.md (new row, A615 founder ask 10 Dec)' if st != 'Done' else 'product/design/completion-register.md § Team-code comparison: method')

for r in rows:
    if 'essential' in r:
        continue
    if r['status'] == 'Dropped':
        r['essential'] = ''
    elif r['track'] == 'LAB':
        r['essential'] = 'support (pipeline)'
    elif r.get('note', '').startswith('stale'):
        r['essential'] = 'no: stale row (Lead confirms or drops)'
    elif r['track'] == 'REQ' and r['src'].upper().startswith(('AG17', 'CP9', 'RQ-', 'AG7109', 'B170')):
        r['essential'] = 'yes (founder scope P-954/P-955/P-956)'
    elif r['track'] == 'REQ':
        r['essential'] = 'no: follow-up beyond the journeys (founder decides)'
    else:
        r['essential'] = 'yes'
# Founder 10 Dec ~05:5x IST (via Desk 22): rows an AI worker will cover are tagged "AI worker":
# not built from documents now, covered after the demo. Open rows only; built AI assists stay as they are.
AIW_SRC = ('X-6', 'X7', 'L3', 'L5', 'L-SA11', 'SA1B-AIREGION', 'ADOPT-20')
AW = 'AI worker: covered after the demo, not built from documents now (founder 10 Dec)'
for r in rows:
    if r['status'] in ('Done', 'Dropped'):
        continue
    if r['src'].split(' ')[0] in AIW_SRC:
        r['essential'] = AW
json.dump(rows, open(f'{S}/rows.json', 'w'), indent=0)
c = collections.Counter((r['track'], r['status']) for r in rows)
print(len(rows))
for t in TR:
    print(t, {s: c[(t, s)] for s in ('Done', 'In flight', 'Ready', 'Not shaped', 'Founder step', 'Dropped') if c[(t, s)]})
print(collections.Counter(r['status'] for r in rows))
