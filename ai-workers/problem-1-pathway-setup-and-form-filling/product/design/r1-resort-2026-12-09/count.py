"""R1-RESORT (P-967, P-969): re-count every number in summary.md from resort.csv and the two inputs.

Run from anywhere: python3 -I count.py          -> exit 0 when summary.md carries every line below
                   python3 -I count.py --print  -> print the lines (tables and figures) summary.md must carry
"""
import csv, os, re, sys, math
from collections import Counter, defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
DESIGN = os.path.dirname(HERE)
TRI = os.path.join(DESIGN, 'requirements-triage-2026-12-08', 'triage.csv')
CUT = os.path.join(DESIGN, 'cutlist-forecast-2026-12-10', 'rows.csv')
RES = os.path.join(HERE, 'resort.csv')
SUM = os.path.join(HERE, 'summary.md')

# Figures taken from the cut-list README (section 2, measured on 1-7 Dec), not re-measured here
LANES, ROW_SHARE, WORKS_LD = 15.4, 0.77, 2.84
DAYS_TO_FREEZE, DAYS_TO_LAUNCH = 36, 80          # 10 Dec 00:00 IST -> 15 Jan; -> 28 Feb
SIZE_LD = {'S': 0.5, 'M': 1.5, 'L': 3.0}
KIND_SIZE = {'easy': 'S', 'core': 'M', 'complex': 'L'}
OUTS = ['Out-AI', 'Out-retired', 'Out-founder-row']

tri = list(csv.DictReader(open(TRI)))
cut = list(csv.DictReader(open(CUT)))
res = list(csv.DictReader(open(RES)))
errors = []

def f1(x):
    return f'{x:,.1f}'

# ---------- 1. inputs and coverage ----------
t_later = [x['id'] for x in tri if x['bin'] == 'Later']
t_wont = [x['id'] for x in tri if x['bin'] == "Won't"]
c_later = [i for r in cut if r['proposal'].startswith('Later') for i in r['ids'].split()]
c_wont = [i for r in cut if r['proposal'] == "Won't" for i in r['ids'].split()]
want = [('triage', i) for i in t_later + t_wont] + [('cutlist', i) for i in c_later + c_wont]
have = Counter((x['source'], x['id']) for x in res)
if len(res) != len(want) or set(have) != set(want) or max(have.values()) != 1:
    errors.append('resort.csv does not hold every Later/Won\'t id exactly once')
for x in res:
    if x['new'] not in ['R1'] + OUTS:
        errors.append('bad new value ' + x['id'])
    if x['decided_by'] not in ('founder', 'Lead on his behalf', 'AI proposal'):
        errors.append('bad decided_by ' + x['id'])
    if x['kind'] not in ('-', 'core', 'complex', 'easy', 'formality'):
        errors.append('bad kind ' + x['id'])
    if x['ai_overlap'] not in ('-', 'AI worker handles it', 'build in R1, AI worker reuses it', 'no AI angle'):
        errors.append('bad ai_overlap ' + x['id'])

lines = []
lines.append(f'| Triage, Later | {len(t_later)} |')
lines.append(f"| Triage, Won't | {len(t_wont)} |")
lines.append(f'| Cut list, Later | {len(c_later)} ids in {sum(1 for r in cut if r["proposal"].startswith("Later"))} rows |')
lines.append(f"| Cut list, Won't | {len(c_wont)} ids in {sum(1 for r in cut if r['proposal'] == chr(87) + 'on' + chr(39) + 't')} rows |")
lines.append(f'| **All re-checked** | **{len(res)}** |')

# ---------- 2. headline ----------
def cnt(src=None, new=None, pred=None):
    return sum(1 for x in res if (src is None or x['source'] == src) and (new is None or x['new'] == new) and (pred is None or pred(x)))
lines.append('| Result | Triage | Cut list | All |')
for n in ['R1'] + OUTS:
    lines.append(f'| {n} | {cnt("triage", n)} | {cnt("cutlist", n)} | {cnt(None, n)} |')
lines.append(f'| **All** | **{cnt("triage")}** | **{cnt("cutlist")}** | **{len(res)}** |')

ag8 = cnt('triage', 'Out-retired', lambda x: x['module'] == 'AG-8')
lines.append(f'AG-8 retired ids: {ag8}')

# decided by
db = Counter(x['decided_by'] for x in res)
lines.append(f'| Decided by | founder {db["founder"]} | Lead on his behalf {db["Lead on his behalf"]} | AI proposal {db["AI proposal"]} |')

# ---------- 3. per module ----------
mods = defaultdict(Counter)
for x in res:
    mods[x['module']][x['new']] += 1
def modkey(m):
    a, b = m.split('-', 1)
    n = re.match(r'(\d+)(.*)', b)
    return (a, int(n.group(1)), n.group(2))
lines.append('| Module | Re-checked | Into R1 | Out: AI layer | Out: retired | Out: founder row |')
for m in sorted(mods, key=modkey):
    c = mods[m]
    lines.append(f'| {m} | {sum(c.values())} | {c["R1"]} | {c["Out-AI"]} | {c["Out-retired"]} | {c["Out-founder-row"]} |')

# ---------- 4. sizing ----------
# cut-list baseline: the README's Keep list
keep = [r for r in cut if r['proposal'] == 'Keep (R1)']
keep_size = sum(float(r['lane-days']) for r in keep)
keep_given = sum(float(r['lane-days']) for r in keep if r['size'] == 'G')
keep_rows = sum(1 for r in keep if r['size'] in SIZE_LD)
keep_works = keep_rows * WORKS_LD + keep_given
# ids per row, by size, over every to-build row of the cut list (its own grouping)
per = defaultdict(lambda: [0, 0])
for r in cut:
    if r['size'] in SIZE_LD:
        per[r['size']][0] += len(r['ids'].split()); per[r['size']][1] += 1
IPR = {s: per[s][0] / per[s][1] for s in SIZE_LD}
for s in ('S', 'M', 'L'):
    lines.append(f'| {s} | {SIZE_LD[s]} | {per[s][1]} | {per[s][0]} | {IPR[s]:.2f} |')

# moved-in work: R1 rows outside the 110 R1 rows and not built (kind != '-')
moved = [x for x in res if x['new'] == 'R1' and x['kind'] != '-']
inside = [x for x in res if x['new'] == 'R1' and x['kind'] == '-']
kind_size = Counter(); kind_works = Counter(); kind_ids = Counter()
# cut-list moves: the row's own lane-days, shared by id; one Works per row with a moved id
rowids = {r['row']: r['ids'].split() for r in cut}
rowld = {r['row']: float(r['lane-days']) for r in cut}
seen_rows = set()
for x in moved:
    kind_ids[x['kind']] += 1
    if x['source'] == 'cutlist':
        kind_size[x['kind']] += rowld[x['cut_row']] / len(rowids[x['cut_row']])
        if x['cut_row'] not in seen_rows and x['size'] in SIZE_LD:
            seen_rows.add(x['cut_row']); kind_works[x['kind']] += WORKS_LD
    else:
        if x['kind'] in KIND_SIZE:
            s = KIND_SIZE[x['kind']]
            kind_size[x['kind']] += SIZE_LD[s] / IPR[s]
            kind_works[x['kind']] += WORKS_LD / IPR[s]
lines.append('| Kind | Ids | Size model (lane-days) | Works model (lane-days) |')
for k in ('core', 'complex', 'easy', 'formality'):
    lines.append(f'| {k} | {kind_ids[k]} | {f1(kind_size[k])} | {f1(kind_works[k])} |')
mv_size, mv_works = sum(kind_size.values()), sum(kind_works.values())
lines.append(f'| **Moved in, all** | **{sum(kind_ids.values())}** | **{f1(mv_size)}** | **{f1(mv_works)}** |')
lines.append(f'Moved into R1 but already built or cited by an R1 row (cite only, 0 lane-days): {len(inside)}')

# sensitivity: the cut list found 466 of 1,106 "No" ids already built (42%)
cite = [r for r in cut if r['size'] == '0' and r['proposal'] == 'Keep (R1)']
cite_ids = sum(len(r['ids'].split()) for r in cite)
tot_ids = sum(len(r['ids'].split()) for r in cut)
share = cite_ids / tot_ids
lines.append(f'Cut list cite-only share: {cite_ids} of {tot_ids:,} = {share*100:.0f}%')
tri_no = sum(1 for x in moved if x['source'] == 'triage' and x['team_status'] == 'No' and x['kind'] in KIND_SIZE)
tri_moved = sum(1 for x in moved if x['source'] == 'triage' and x['kind'] in KIND_SIZE)
tri_size = sum(SIZE_LD[KIND_SIZE[x['kind']]] / IPR[KIND_SIZE[x['kind']]] for x in moved if x['source'] == 'triage' and x['kind'] in KIND_SIZE)
tri_size_no = sum(SIZE_LD[KIND_SIZE[x['kind']]] / IPR[KIND_SIZE[x['kind']]] for x in moved if x['source'] == 'triage' and x['team_status'] == 'No' and x['kind'] in KIND_SIZE)
saving = tri_size_no * share
lines.append(f'Sensitivity: if {share*100:.0f}% of the {tri_no} triage "No" ids moved in prove already built, the size model falls by {f1(saving)} lane-days')

pace = LANES * ROW_SHARE
cap_freeze = pace * DAYS_TO_FREEZE
cap_launch = pace * DAYS_TO_LAUNCH
lines.append(f'Pace A: {LANES} lanes x {int(ROW_SHARE*100)}% = {pace:.2f} lane-days of row work a day, 7 days a week, holidays included')
lines.append('| Plan | Size model | Works model |')
lines.append(f'| Cut-list Keep (already R1) | {f1(keep_size)} | {f1(keep_works)} |')
lines.append(f'| Moved in by this re-sort | {f1(mv_size)} | {f1(mv_works)} |')
tot_size, tot_works = keep_size + mv_size, keep_works + mv_works
lines.append(f'| **Wider R1, all** | **{f1(tot_size)}** | **{f1(tot_works)}** |')
lines.append(f'| Capacity to 15 Jan freeze, pace A every day ({DAYS_TO_FREEZE} days) | {f1(cap_freeze)} | {f1(cap_freeze)} |')
lines.append(f'| Margin at 15 Jan | {f1(cap_freeze - tot_size)} | {f1(cap_freeze - tot_works)} |')
lines.append(f'| Capacity to 28 Feb, no freeze ({DAYS_TO_LAUNCH} days) | {f1(cap_launch)} | {f1(cap_launch)} |')
lines.append(f'| Margin at 28 Feb | {f1(cap_launch - tot_size)} | {f1(cap_launch - tot_works)} |')
fin_works = tot_works / pace
lines.append(f'Days of pace A the wider R1 needs: size model {tot_size / pace:.1f}, Works model {fin_works:.1f}')
lines.append(f'Old capacity range in the cut list: 285 to 427 lane-days (scenarios C to A)')

# ---------- 5. overlap ----------
ov = Counter(x['ai_overlap'] for x in res if x['kind'] != '-')
lines.append(f'| AI worker handles it | {ov["AI worker handles it"]} |')
lines.append(f'| build in R1, AI worker reuses it | {ov["build in R1, AI worker reuses it"]} |')
lines.append(f'| no AI angle | {ov["no AI angle"]} |')
ovr1 = Counter(x['ai_overlap'] for x in moved)
lines.append(f'Of the {len(moved)} moved-in ids to build: AI worker reuses {ovr1["build in R1, AI worker reuses it"]}, no AI angle {ovr1["no AI angle"]}')

# ---------- 6. stay-out list (founder rows and AI judgement calls, not retired) ----------
groups = defaultdict(list)
for x in res:
    if x['new'] in ('Out-AI', 'Out-founder-row'):
        groups[(x['module'], x['new'], x['reason'].split(': ', 1)[-1] if x['source'] == 'cutlist' else x['reason'])].append(x['id'])
lines.append(f'Stay-out groups for a yes/no: {len(groups)}; ids {sum(len(v) for v in groups.values())}')

# ---------- 7. build order (P-971): core first, by golden journey, 7-day waves at pace A ----------
import datetime as _dt
JMOD = {'SA-1': 1, 'SA-1B': 1, 'SA-5': 1, 'SA-2': 2, 'SA-3': 2, 'SA-4': 2, 'SA-9': 2, 'SA-12': 2,
        'AG-1': 3, 'AG-16': 3, 'AG-18': 3, 'SA-6': 3, 'SA-7': 3, 'SA-8': 3, 'SA-10': 3, 'AG-20': 3,
        'AG-2': 4, 'AG-3': 4, 'AG-4': 4, 'AG-5': 4, 'AG-12': 4,
        'AG-7': 5, 'AG-9': 5, 'AG-10': 5, 'AG-13': 5, 'AG-15': 5, 'CP-1': 5, 'AG-19': 5,
        'AG-6': 6, 'AG-17': 7, 'SA-11': 8, 'AG-11': 9, 'AG-14': 10}
SIZEKIND = {'S': 'easy', 'M': 'core', 'L': 'complex', 'G': 'complex'}
KRANK = {'core': 0, 'complex': 1, 'easy': 2}
def jof(tag, module):
    return int(tag.split()[0]) if tag.strip() else JMOD.get(module, 10)
items = []   # (kind, journey, label, n_ids, size_ld, works_ld, triage_id_or_None)
for r in keep:
    if r['size'] in SIZEKIND:
        works = float(r['lane-days']) if r['size'] == 'G' else WORKS_LD
        items.append((SIZEKIND[r['size']], jof(r['journey'], r['module']), r['row'], len(r['ids'].split()), float(r['lane-days']), works, None))
crow = {r['row']: r for r in cut}
mv_rows = defaultdict(list)
for x in moved:
    if x['source'] == 'cutlist':
        mv_rows[x['cut_row']].append(x['id'])
for code, ids in mv_rows.items():
    r = crow[code]
    if r['size'] in SIZEKIND:
        items.append((SIZEKIND[r['size']], jof(r['journey'], r['module']), code, len(ids),
                      float(r['lane-days']) * len(ids) / len(r['ids'].split()), WORKS_LD, None))
for x in moved:
    if x['source'] == 'triage' and x['kind'] in KIND_SIZE:
        s = KIND_SIZE[x['kind']]
        items.append((x['kind'], JMOD.get(x['module'], 10), x['id'], 1, SIZE_LD[s] / IPR[s], WORKS_LD / IPR[s], x['id']))
items.sort(key=lambda it: (KRANK[it[0]], it[1], modkey(it[2]) if re.match(r'^(AG|SA|CP)-', it[2]) else ('~', 0, it[2])))
START = _dt.date(2026, 12, 10)
def d(x):
    return x.strftime('%d %b %Y')
def day(n):
    return START + _dt.timedelta(days=max(math.ceil(n) - 1, 0))
ph = {k: [i for i in items if i[0] == k] for k in ('core', 'complex', 'easy')}
tot = {k: (sum(i[4] for i in v), sum(i[5] for i in v), sum(i[3] for i in v), sum(1 for i in v if i[6] is None), sum(1 for i in v if i[6] is not None)) for k, v in ph.items()}
# phases 1 and 2 run side by side from day one; complex lanes are sized so both end together; easy then fills every lane
t12 = {m: (tot['core'][m] + tot['complex'][m]) / pace for m in (0, 1)}
t3 = {m: t12[m] + tot['easy'][m] / pace for m in (0, 1)}
lanes_cx = {m: LANES * tot['complex'][m] / (tot['core'][m] + tot['complex'][m]) for m in (0, 1)}
lines.append('| Phase | What | Ids | Rows + triage ids | Size model | Works model | Lanes (size / Works) | Dates, size model (IST) | Dates, Works model (IST) |')
lines.append(f'| 1 | core, by golden journey | {tot["core"][2]} | {tot["core"][3]} + {tot["core"][4]} | {f1(tot["core"][0])} | {f1(tot["core"][1])} | {LANES - lanes_cx[0]:.1f} / {LANES - lanes_cx[1]:.1f} | {d(day(1))} to {d(day(t12[0]))} | {d(day(1))} to {d(day(t12[1]))} |')
lines.append(f'| 2 | complex blocks, own lanes from day one | {tot["complex"][2]} | {tot["complex"][3]} + {tot["complex"][4]} | {f1(tot["complex"][0])} | {f1(tot["complex"][1])} | {lanes_cx[0]:.1f} / {lanes_cx[1]:.1f} | {d(day(1))} to {d(day(t12[0]))} | {d(day(1))} to {d(day(t12[1]))} |')
lines.append(f'| 3 | easy rows, fill idle lanes | {tot["easy"][2]} | {tot["easy"][3]} + {tot["easy"][4]} | {f1(tot["easy"][0])} | {f1(tot["easy"][1])} | {LANES:.1f} / {LANES:.1f} | {d(day(t12[0] + 1))} to {d(day(t3[0]))} | {d(day(t12[1] + 1))} to {d(day(t3[1]))} |')
lines.append(f'Build order total: {sum(i[3] for i in items)} ids, size model {f1(sum(tot[k][0] for k in tot))}, Works model {f1(sum(tot[k][1] for k in tot))}')
# phase 1 detail: journey by journey at the core lanes' share of pace
cl = {m: pace * (1 - lanes_cx[m] / LANES) for m in (0, 1)}
lines.append('| Core step | Golden journey | Ids | Size model | Works model | Ends, size model | Ends, Works model |')
JN = {1: 'Launch Canada', 2: 'Sell and bill a firm', 3: 'Firm ready to work', 4: 'Enquiry to paid engagement', 5: 'Family case to decision', 6: 'Money and trust', 7: 'Employer and LMIA', 8: 'Privacy and rights', 9: 'Change and recovery', 10: 'No golden journey (reports)'}
c0 = c1 = 0.0
for j in sorted({i[1] for i in ph['core']}):
    its = [i for i in ph['core'] if i[1] == j]
    s0 = sum(i[4] for i in its); s1 = sum(i[5] for i in its); c0 += s0; c1 += s1
    lines.append(f'| 1.{j} | J{j} {JN[j]} | {sum(i[3] for i in its)} | {f1(s0)} | {f1(s1)} | {d(day(c0 / cl[0]))} | {d(day(c1 / cl[1]))} |')
for k, lab in (('core', '1'), ('complex', '2'), ('easy', '3')):
    for j in sorted({i[1] for i in ph[k]}):
        its = [i for i in ph[k] if i[1] == j]
        lines.append(f'- **Phase {lab}, J{j}:** ' + ' '.join(i[2] for i in its))
if '--print' in sys.argv:
    print('\n'.join(lines))
    for k, v in sorted(groups.items(), key=lambda kv: (modkey(kv[0][0]), kv[0][1])):
        print(k, len(v), ' '.join(v))
    sys.exit(0)

text = open(SUM).read()
missing = [l for l in lines if l not in text]
for m in missing:
    errors.append('summary.md lacks: ' + m)
if errors:
    print('\n'.join(errors))
    sys.exit(1)
print(f'OK: {len(res)} ids, {len(lines)} lines of summary.md re-counted and matched')
