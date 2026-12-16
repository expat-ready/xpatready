#!/usr/bin/env python3
"""Write completion-register.md + .csv from rows.json. Usage: write.py <scratch> <out dir> <main sha> <read time IST>"""
import csv, json, sys, collections, datetime

S, OUT, SHA, WHEN = sys.argv[1:5]
rows = json.load(open(f'{S}/rows.json'))
ORDER = ['R1', 'PC', 'PL', 'REQ', 'AI', 'ADOPT', 'PROD', 'LAB', 'DEMO']
TR = {'R1': 'Release 1 capability', 'PC': 'Pathway Configurator studio', 'PL': 'Production look (PL)',
      'REQ': 'Additional requirements (triage, cut list, P-967 re-sort)', 'PROD': 'Production deploy & outside accounts',
      'LAB': 'Lab clean-up (build pipeline)', 'DEMO': 'Investor demo & team-code comparison',
      'AI': 'AI workers (guardrailed automation)', 'ADOPT': 'Best of the team: adopt from the partner build'}
STS = ['Done', 'In flight', 'Ready', 'Not shaped', 'Founder step', 'Dropped']
rows.sort(key=lambda r: ORDER.index(r['track']))
import os
prev = {}
if os.path.exists(f'{OUT}/completion-register.csv'):
    for x in csv.DictReader(open(f'{OUT}/completion-register.csv')):
        prev[x['Source IDs']] = x['ID']
nxt = max([int(v[3:]) for v in prev.values()] + [0]) + 1
# ids never change once committed; a row that vanished from the inputs keeps its id (re-add it as Dropped by hand)
for r in rows:
    if r['src'] in prev:
        r['id'] = prev[r['src']]
for r in rows:
    if 'id' not in r:
        r['id'] = f'CR-{nxt:03d}'; nxt += 1
rows.sort(key=lambda r: (ORDER.index(r['track']), int(r['id'][3:])))
gone = sorted(set(prev.values()) - {r['id'] for r in rows})
if gone:
    print('WARNING: ids missing from this build (record them as Dropped with a reason):', ' '.join(gone))
for r in rows:
    if r['status'] == 'Dropped' and not r.get('reason'):
        r['reason'] = r.get('evidence', '')
    r['demo'] = 'yes' if (r['track'] in ('DEMO', 'PL') or (r['track'] == 'R1' and r['src'].startswith('R1.') and r['src'][3:].replace('.', '').isdigit())) and r['status'] != 'Dropped' else ''

def cell(s):
    return (s or '').replace('|', '/').replace('\n', ' ')

# CSV
cols = ['id', 'name', 'src', 'track', 'owner', 'status', 'evidence', 'reason', 'done_when', 'eta', 'depends', 'demo', 'essential', 'note']
with open(f'{OUT}/completion-register.csv', 'w', newline='') as f:
    w = csv.writer(f)
    w.writerow(['ID', 'Business name', 'Source IDs', 'Track', 'Owner', 'Status', 'Evidence', 'Reason (Dropped)', 'Done when', 'ETA IST', 'Depends on', 'Demo-ready set', 'Essential', 'Note'])
    for r in rows:
        w.writerow([r.get(c, '') if c != 'track' else TR[r['track']] for c in cols])

c = collections.Counter((r['track'], r['status']) for r in rows)
tot = collections.Counter(r['status'] for r in rows)
live = [r for r in rows if r['status'] != 'Dropped']
openr = [r for r in live if r['status'] != 'Done']
demo = [r for r in rows if r['demo']]
demo_open = [r for r in demo if r['status'] != 'Done']
stale = [r for r in rows if r.get('note', '').startswith('stale')]
L = []
a = L.append
a('# Completion register: everything we said we will do, with IDs (CR-001 to CR-%03d)' % max(int(r['id'][3:]) for r in rows))
a('')
a(f'Asked by the founder, 10 Dec 2026 ~05:0x IST (typed, via Founder desk 22): "collate everything we said we will do and decided, give IDs, and start tracking; once these numbers are met I should not be worried about anything". Built by a records session for the current Lead; the Lead owns it from here.')
a('')
a(f'**Measured, not estimated:** every count below is produced by `completion-register-build/run.sh` (scripts and inputs in that folder) from `origin/main` **{SHA[:10]}** read at **{WHEN}**, plus the open pull requests read from the GitHub API at the same time. Sample: all of `qa/CAPABILITIES.md` (R1 and C rows), `BACKLOG.md` from the "Now" section (line 1137) to the end, `design/cutlist-forecast-2026-12-10/rows.csv` (345 rows), `design/r1-resort-2026-12-09/resort.csv` (1,187 ids), `design/production-inputs-checklist-2026-12-08.md`, `design/ag7109-build-rows-2026-12-09.md`, the founder asks in `STATE.md` and its history files, the DECISIONS P-rows from P-900, and `design/full-power-plan-2026-11-17.md`. Estimates (ETAs) say "est.".')
a('')
a(open(f'{S}/drive.md').read().rstrip())
a('')
a('## 1. Scoreboard (rows by track and status)')
a('')
a('| Track | ' + ' | '.join(STS) + ' | All | Open (not Done, not Dropped) |')
a('|---|' + '---|' * (len(STS) + 2))
for t in ORDER:
    n = sum(c[(t, s)] for s in STS)
    o = sum(c[(t, s)] for s in STS if s not in ('Done', 'Dropped'))
    a(f'| {TR[t]} | ' + ' | '.join(str(c[(t, s)]) for s in STS) + f' | {n} | **{o}** |')
a('| **All** | ' + ' | '.join(f'**{tot[s]}**' for s in STS) + f' | **{len(rows)}** | **{len(openr)}** |')
a('')
a(f'* **Release 1 Works: {sum(1 for r in rows if r["src"].startswith("R1.") and r["src"][3:].replace(".","").isdigit() and r["status"]=="Done")}/110** (qa/CAPABILITIES.md on main; R1.1 and R1.5 Partial).')
a(f'* **{len(stale)} of the Not shaped rows are stale**: BACKLOG rows from sections dated October–November with no pull request found. The Lead confirms or drops each at the Mon 14 Dec 11:00 IST re-forecast; they are listed, not silently dropped.')
a('* Status words: **Done** (evidence named) · **In flight** (open PR, or a part merged and later parts not seen) · **Ready** (shaped row, no PR yet) · **Not shaped** (no shaped row yet) · **Founder step** (only the founder can do it) · **Dropped** (duplicate, rework, parked or out of Release 1, with the reason).')
a('* "Done" for a BACKLOG row means a product PR whose title names the row merged to main; a row built in parts can show Done after an earlier part. A Release 1 capability is Done only at qa\'s Works.')
a('')
a('## 2. The finish line')
a('')
a(f'* **Investor demo ready when the {len(demo)} rows marked "Demo-ready set" are Done** ({len(demo)-len(demo_open)} Done today, **{len(demo_open)} open**): the 110 Release 1 capabilities, the production-look rows and the investor demo rows (demo script, rehearsal, recording, the team-code comparison).')
a(f'* **Release 1 complete (28 Feb 2027) when all {len(live)} live rows are Done** ({len(live)-len(openr)} Done today, **{len(openr)} open**). The {tot["Dropped"]} Dropped rows each carry their reason.')
a('* **Demo date: Sun 13 or Mon 14 Dec 2026** (founder, 10 Dec ~05:5x IST: "in 3 to 4 days"; the Lead fixes the day, row DEMO-DATE). The demo has **no AI workers**: the guardrail is shown live and AI only as a concept (AI-Q1). Script by 11 Dec, rehearsal 12 Dec. What it needs: 110/110 Works, the demo seed rows (IR-2b, IR-12, IR-14), PL-16, PL-2 (one-command golden reset) and PL-6 (the video). At the measured pace (approved → merged median 21 min, rolling-flow-plan v2) this is tight: any demo-ready row still open on 12 Dec 20:00 IST is cut from the script or the day moves; the Lead says which.')
a('* This page does not judge whether the founder will raise money; it counts the work the founder and the team agreed. Legal points stay "Unconfirmed: no counsel"; immigration values come only from official sources (AGENTS.md rule 4).')
a('')
ess = [r for r in live if str(r.get('essential', '')).startswith('yes')]
ess_open = [r for r in ess if r['status'] != 'Done']
a(f'* **Essential set (founder, 10 Dec: "keep only essential requirements"): {len(ess)} rows, {len(ess)-len(ess_open)} Done, {len(ess_open)} open.** Essential = the 110 capabilities, studio, production look, production deploy, the investor demo, the AI-worker track, the adopt rows, the founder-scoped requirement rows (P-954/P-955/P-956) and cut-list rows that serve a golden journey. Proposed NOT essential (the founder decides, question E1 in §7): {sum(1 for r in live if str(r.get("essential","")).startswith("no"))} rows, which are the P-967 move-ins, cut-list rows with no journey and stale rows. Pipeline rows are "support".')
aw = [r for r in rows if str(r.get('essential', '')).startswith('AI worker')]
a(f'* **AI worker (founder, 10 Dec): {len(aw)} rows** are covered by AI workers after the demo, not built from documents now. They are tagged "AI worker" in the Essential column and "AI" in the ID cell (§7 lists them). They are not in the demo-ready set.')
a('')
a('## 3. Burn-down target (open rows; est., linear between the dated points; the Mon 14 Dec 11:00 IST re-forecast replaces it)')
a('')
O = len(openr); D = len(demo_open)
pts = [('Thu 10 Dec (today)', O, D), ('Sat 12 Dec (rehearsal)', None, None), ('Sun 13 / Mon 14 Dec (demo, founder 10 Dec)', None, 0), ('Mon 21 Dec', None, 0), ('Mon 4 Jan 2027', None, 0), ('Fri 15 Jan 2027 (RC freeze)', 0, 0), ('Sun 28 Feb 2027 (Release 1)', 0, 0)]
start = datetime.date(2026, 12, 10); end = datetime.date(2027, 1, 15)
dates = {'Sat 12 Dec': datetime.date(2026, 12, 12), 'Sun 13 / Mon 14 Dec': datetime.date(2026, 12, 14), 'Mon 21 Dec': datetime.date(2026, 12, 21), 'Mon 4 Jan': datetime.date(2027, 1, 4)}
a('| Date (IST) | All open rows (target) | Demo-ready set open (target) |')
a('|---|---|---|')
for lab, o, d in pts:
    if o is None:
        k = next(v for kk, v in dates.items() if lab.startswith(kk))
        o = round(O * (end - k).days / (end - start).days)
    if d is None:
        d = round(D * 4 / 8)
    a(f'| {lab} | {o} | {d} |')
a('')
a('Release candidate freeze 15 Jan 2027 is the cut list\'s planning date (`design/cutlist-forecast-2026-12-10/README.md`); 28 Feb 2027 is the launch date (P-958). After the freeze only fixes found by qa are open.')
a('')
# founder steps
fs = [r for r in rows if r['status'] == 'Founder step']
a(f'## 4. Founder steps ({len(fs)} rows, soonest first)')
a('')
a('| ID | Step | Source | Done when | ETA |')
a('|---|---|---|---|---|')
def etakey(r):
    e = r.get('eta', '')
    order = ['today', '10 Dec', 'next founder', '11 Dec', '12 Dec', '13 Dec', '14 Dec', '15 Dec', '18 Dec', '20 Dec', '22 Dec']
    for i, k in enumerate(order):
        if k in e:
            return i
    return 99
fs.sort(key=etakey)
for r in fs:
    a(f"| {r['id']} | {cell(r['name'])} | {cell(r['src'])} | {cell(r['done_when'])} | {cell(r.get('eta',''))} |")
a('')
a(open(f'{S}/method.md').read().rstrip())
a('')
a(open(f'{S}/norow.md').read().rstrip())
a('')
a(open(f'{S}/ai.md').read().rstrip())
a('')
a(open(f'{S}/adopt.md').read().rstrip())
a('')
a('## 9. All rows, by track')
a('')
a('Columns as in `completion-register.csv` (same rows): ID · business name · source IDs · owner · status · evidence (or the reason it is Dropped) · Done when · ETA IST · depends on. "D" = in the demo-ready set; "E" = essential; "AI" = covered by an AI worker after the demo.')
for t in ORDER:
    rs = [r for r in rows if r['track'] == t]
    a('')
    a(f'### {TR[t]} ({len(rs)} rows)')
    a('')
    a('| ID | Business name | Source | Owner | Status | Evidence / reason | Done when | ETA IST | Depends on |')
    a('|---|---|---|---|---|---|---|---|---|')
    for r in rs:
        ev = r['reason'] if r['status'] == 'Dropped' else r.get('evidence', '')
        if r.get('note'):
            ev += ' · ' + r['note']
        a(f"| {r['id']}{' D' if r['demo'] else ''}{' E' if str(r.get('essential','')).startswith('yes') else ''}{' AI' if str(r.get('essential','')).startswith('AI worker') else ''} | {cell(r['name'])} | {cell(r['src'])} | {cell(r['owner'])} | {r['status']} | {cell(ev)} | {cell(r.get('done_when',''))} | {cell(r.get('eta',''))} | {cell(r.get('depends',''))} |")
a('')
a('## 10. How this page stays true')
a('')
a('* Re-run `zsh design/completion-register-build/run.sh` (its README names the inputs; update `asks.tsv` and `decisions.tsv` by hand from STATE and DECISIONS first) at each Lead hand-over and at the Monday re-forecast; a new piece of agreed work gets the next free CR id at the end, never a reused one. A row never leaves: it becomes Done or Dropped with its reason.')
a('* Status of a Release 1 or studio capability changes only through qa (P-314). A founder ask or decision that promises work gets a row the same day (P-74).')
open(f'{OUT}/completion-register.md', 'w').write('\n'.join(L) + '\n')
json.dump(rows, open(f'{S}/rows-final.json', 'w'))
print(len(rows), dict(tot), 'open', len(openr), 'demo', len(demo), 'demo open', len(demo_open), 'stale', len(stale), 'founder', len(fs))
