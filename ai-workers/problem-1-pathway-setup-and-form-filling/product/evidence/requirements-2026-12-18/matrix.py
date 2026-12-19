"""SNAPSHOT-1218 matrix: every requirement id of the new set, scripted; links to our rows; status. Reads files only."""
import sys, re, csv, pathlib, importlib.util, collections, json
P1 = pathlib.Path(sys.argv[1]); OUT = pathlib.Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
PROD = P1/'product'; NEW = P1/'domain/requirements-2026-12-18'; OLD = P1/'domain/requirements-2026-12-08'
spec = importlib.util.spec_from_file_location('tr', PROD/'tools/trace-requirements.py'); tr = importlib.util.module_from_spec(spec); spec.loader.exec_module(tr)
# widen the id grammar to the client portal (CP-1-n); everything else is the tool's own parser
tr.ID = r"(?:AG|SA|CP)-\d{1,2}[A-Z]?-\d{1,3}[a-z]?"; tr.ID_RE = re.compile(r"\b(" + tr.ID + r")\b")
tr.MODULE_FILE = re.compile(r"^(AG|SA|CP)-(\d{2})([A-Z]?)-.+_v\d+(?:\.\d+)*_(\d{4}-\d{2}-\d{2})\.md$")
tr.TEAM_ITEM = re.compile(r"^(" + tr.ID + r")(?:@([0-9a-f]{8}))?$")
def key(i):
    m = re.match(r"(AG|SA|CP)-(\d+)([A-Z]?)-(\d+)([a-z]?)", i); return (m.group(1), int(m.group(2)), m.group(3), int(m.group(4)), m.group(5))
new, newfiles = tr.load_snapshot(NEW); old, oldfiles = tr.load_snapshot(OLD)
added, removed, renum, changed = tr.diff_snapshots(old, new)
# ids mentioned anywhere in the new set (all .md incl. mini-epics, root docs) but defined nowhere: listed, not dropped
mention = collections.Counter()
for p in NEW.rglob('*.md'):
    for i in tr.ID_RE.findall(p.read_text(encoding='utf-8')): mention[i] += 1
undefined = sorted((i for i in mention if i not in new), key=key)
def withdrawn(r):
    t = r.text[:600]
    return bool(re.search(r"withdrawn|retired|~~", t, re.I))
with open(OUT/'ids.csv', 'w', newline='') as f:
    w = csv.writer(f); w.writerow(['id','module','file','line','kind','hash8','since_19_nov','marked_withdrawn_or_retired'])
    for i in sorted(new, key=key):
        r = new[i]; st = 'added' if i in added else 'changed' if i in changed else 'unchanged'
        if any(n == i for _, n in renum): st = 'renumbered'
        w.writerow([i, tr.module_of(i), r.path.relative_to(NEW), r.line, r.kind, r.hash, st, 'yes' if withdrawn(r) else ''])
with open(OUT/'ids-mentioned-not-defined.csv', 'w', newline='') as f:
    w = csv.writer(f); w.writerow(['id','mentions_in_new_set','defined_in_19_nov_set'])
    for i in undefined: w.writerow([i, mention[i], 'yes' if i in old else ''])
with open(OUT/'diff-vs-19-nov.csv', 'w', newline='') as f:
    w = csv.writer(f); w.writerow(['id','change','old_hash8','new_hash8'])
    for i in sorted(added, key=key): w.writerow([i,'added','',new[i].hash])
    for i in sorted(removed, key=key): w.writerow([i,'removed',old[i].hash,''])
    for o, n in renum: w.writerow([f'{o}->{n}','renumbered',old[o].hash,new[n].hash])
    for i in sorted(changed, key=key): w.writerow([i,'changed',old[i].hash,new[i].hash])
# ---- our side
backlog_text = (PROD/'BACKLOG.md').read_text(encoding='utf-8') + ''.join('\n'+q.read_text(encoding='utf-8') for q in sorted((PROD/'history').glob('BACKLOG-done-*.md')))
rows = tr.parse_backlog(backlog_text); cites = tr.rows_citing(rows)          # id -> backlog rows whose Source cites it
caps = {}                                                                    # R1.n / Cn.n -> status
for l in (PROD/'qa/CAPABILITIES.md').read_text(encoding='utf-8').split('\n'):
    m = re.match(r"^\|\s*((?:R1|C\d+)\.\d+[a-z]?)\s*\|", l)
    if m:
        c = tr.split_cells(l)
        st = next((x for x in c[2:5] if re.match(r"(Works|Partial|Not built|Not started|Broken)", x.strip())), '')
        caps.setdefault(m.group(1), st.strip().split(' ')[0] if st else '?')
row2cap = collections.defaultdict(set)                                       # backlog row -> R1.n via the checklist map
for m_, cap, cell, st in tr.checklist_rows((PROD/'MVP-CHECKLIST.md').read_text(encoding='utf-8')):
    for rid in re.findall(r"\b((?:PF|FO|CS|AUD|BK|SEC|AS|J|PL|IR)-[0-9][0-9A-Za-z.]*)", cell): row2cap[rid.rstrip('.')].add(f'R1.{m_.strip()}')
reg = list(csv.DictReader(open(PROD/'design/completion-register.csv', encoding='utf-8')))
row2reg = collections.defaultdict(list)
for r in reg:
    for s in re.split(r"[ ,;()]+", r['Source IDs']):
        if s: row2reg[s].append((r['ID'], r['Status']))
cut = collections.defaultdict(list)                                          # id -> cut-list rows
for r in csv.DictReader(open(PROD/'design/cutlist-forecast-2026-12-10/rows.csv', encoding='utf-8')):
    for i in r['ids'].split(): cut[i].append((r['row'], r['proposal'], r['covered-by']))
resort = {r['id']: r for r in csv.DictReader(open(PROD/'design/r1-resort-2026-12-09/resort.csv', encoding='utf-8'))}
import subprocess
# a backlog row counts as merged when: a commit on origin/main since 20 Oct starts its subject with the row id, the row sits in history/BACKLOG-done-*.md, or a register row naming it is Done
subj = subprocess.run(['git', '-C', str(P1), 'log', 'origin/main', '--since=2026-10-20', '--format=%h %s'], capture_output=True, text=True, check=True).stdout.split('\n')
first_commit = {}
for l in subj:
    if not l: continue
    h, _, t = l.partition(' ')
    m = re.match(r"([A-Z][A-Za-z0-9]*-[0-9][0-9A-Za-z.]*?)(?=[^0-9A-Za-z.]|\.\s|$)", t)
    if m: first_commit.setdefault(m.group(1), h)
done_hist = set()
for q in sorted((PROD/'history').glob('BACKLOG-done-*.md')):
    for l in q.read_text(encoding='utf-8').split('\n'):
        m = re.match(r"^\|\s*([A-Z][A-Za-z0-9]*-[0-9][0-9A-Za-z.]*)\s*\|", l)
        if m: done_hist.add(m.group(1))
def merged(b):
    if b in first_commit: return f'commit {first_commit[b]} on main'
    if b in done_hist: return 'history/BACKLOG-done'
    d = [a for a, st in row2reg.get(b, []) if st == 'Done']
    if d: return 'register ' + d[0] + ' Done'
    return ''
CAP_RE = re.compile(r"\b(?:R1|C\d+)\.\d+[a-z]?\b")
reg_by = {r['ID']: r for r in reg}
def status(i):
    brows = cites.get(i, []); crows = cut.get(i, []); rs = resort.get(i)
    # register rows: those whose Source IDs name the id itself, or name a backlog / cut-list row linked to it
    regids = {a for a, _ in row2reg.get(i, [])} | {a for b in brows for a, _ in row2reg.get(b, [])} | {a for c, _, _ in crows for a, _ in row2reg.get(c, [])}
    regs = [(a, reg_by[a]['Status']) for a in sorted(regids)]
    capset = set()
    for b in brows: capset |= row2cap.get(b, set())
    for _, p, cov in crows:
        if p.startswith('Keep'): capset |= set(CAP_RE.findall(cov))
    for a in regids: capset |= set(CAP_RE.findall(reg_by[a]['Source IDs']))
    capst = {c: caps.get(c, '?') for c in sorted(capset)}
    later_cov = sorted({c for _, p, cov in crows if not p.startswith('Keep') for c in CAP_RE.findall(cov)})
    links = ';'.join(brows + [f'cut:{c}({p})' for c, p, _ in crows] + ([f"resort:{rs['new']}"] if rs else []))
    capstr = ';'.join(f'{c}={s}' for c, s in capst.items()); regstr = ';'.join(f'{a}={b}' for a, b in regs)
    works = [c for c, s in capst.items() if s == 'Works']
    keep = any(p.startswith('Keep') for _, p, _ in crows)
    cut_by_list = crows and not keep and any(p.startswith(("Won't", 'Later')) for _, p, _ in crows)
    cut_by_resort = not crows and rs and rs['new'].startswith('Out')
    direct = [b for a, b in regs if a in {x for x, _ in row2reg.get(i, [])}]
    cut_by_reg = bool(direct) and all(b == 'Dropped' for b in direct) and not keep
    if cut_by_list or cut_by_resort or cut_by_reg:
        src = ('design/cutlist-forecast-2026-12-10/rows.csv ' + ' '.join(f'{c}={p}' for c, p, _ in crows)) if cut_by_list else \
              (f"design/r1-resort-2026-12-09/resort.csv {rs['new']}: {rs['reason'][:80]}" if cut_by_resort else 'design/completion-register.csv Dropped')
        if later_cov: src += ' (R1 part covered by ' + ' '.join(later_cov) + ')'
        return 'cut', links, capstr, regstr, src
    if works:
        return 'proven', links, capstr, regstr, 'qa/CAPABILITIES.md ' + ' '.join(works) + ' = Works (capability-level, not per rule)'
    mg = {b: merged(b) for b in brows}
    yes = [b for b in brows if mg[b]]
    if any(s.startswith('Partial') for s in capst.values()) or any(b == 'In flight' for _, b in regs) or (yes and len(yes) < len(brows)):
        ev = '; '.join(f'{b}: {mg[b] or "not merged"}' for b in brows) or 'qa/CAPABILITIES.md Partial or design/completion-register.csv In flight'
        return 'partly built', links, capstr, regstr, ev
    if (brows and len(yes) == len(brows)) or any(b == 'Done' for _, b in regs):
        ev = '; '.join(f'{b}: {mg[b]}' for b in brows) or ('design/completion-register.csv ' + ' '.join(a for a, b in regs if b == 'Done') + ' Done')
        return 'built, not proven', links, capstr, regstr, ev + '; no linked capability scored Works'
    if brows or crows or rs or regs:
        return 'not built', links, capstr, regstr, ('no linked backlog row merged (' + ', '.join(brows) + ')') if brows else 'linked only by cut-list Keep / re-sort R1 / register rows with no Done or In flight'
    return 'unmatched', links, capstr, regstr, 'no backlog Source, cut-list, re-sort or register row names it'
summ = collections.defaultdict(collections.Counter)
with open(OUT/'traceability-matrix.csv', 'w', newline='') as f:
    w = csv.writer(f); w.writerow(['id','module','since_19_nov','our_rows','capabilities','register_rows','status','evidence'])
    for i in sorted(new, key=key):
        st, links, capstr, regstr, ev = status(i)
        sn = 'added' if i in added else 'changed' if i in changed else 'unchanged'
        w.writerow([i, tr.module_of(i), sn, links, capstr, regstr, st, ev]); summ[tr.module_of(i)][st] += 1
order = ['proven','built, not proven','partly built','not built','cut','unmatched']
mods = sorted(summ, key=lambda m: key(m + '-0'))
with open(OUT/'coverage-by-module.md', 'w') as f:
    f.write('| Module | ids | ' + ' | '.join(order) + ' |\n|' + '---|' * (len(order) + 2) + '\n')
    tot = collections.Counter()
    for m in mods:
        tot.update(summ[m]); f.write(f"| {m} | {sum(summ[m].values())} | " + ' | '.join(str(summ[m][o]) for o in order) + ' |\n')
    f.write(f"| **All** | **{sum(tot.values())}** | " + ' | '.join(f'**{tot[o]}**' for o in order) + ' |\n')
print(json.dumps({'ids_new': len(new), 'ids_old': len(old), 'added': len(added), 'removed': len(removed), 'renumbered': len(renum), 'changed': len(changed),
  'mentioned_not_defined': len(undefined), 'modules': {m: sum(summ[m].values()) for m in mods}, 'files_new': {m: str(p.name) for m, p in newfiles.items()}, 'caps': len(caps)}, indent=1))
