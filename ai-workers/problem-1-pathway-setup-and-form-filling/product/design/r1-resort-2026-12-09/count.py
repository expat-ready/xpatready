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
