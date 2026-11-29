#!/usr/bin/env python3
"""P-868 (1): re-prove the lab register's Proven rows by machine, every night, instead of trusting a one-off self-check.

Usage:
  lab-proofs.py check [--tsv F] [--register F] [--strict]
                                                 design/lab-proofs.tsv lists no row twice, and each command part (split on
                                                 &&) appears word for word in that row's Status evidence (whole, or without
                                                 its leading "bash <folder>/" where the evidence names the script bare);
                                                 never invented. exit 1 with one FAIL line per break. A Proven row missing
                                                 from the list, or a listed row no longer Proven, is a WARN line
                                                 (lab-progress.py counts only register Proven rows); a FAIL with --strict
  lab-proofs.py run [--tsv F] [--out F] [--summary F] [--only LR-n,...] [--timeout S]
                                                 runs every non-manual command (identical commands once), writes the
                                                 results TSV (default lab-proof-results.tsv) and a Markdown summary;
                                                 exit 1 when any command failed, else 0
  lab-proofs.py report [--results F] [--register F] [--rules-file F] [--body F] [--failed-dir D]
                                                 P-869: the pinned issue's Markdown (Proven by machine / manual / failed /
                                                 not re-run, the rules split from lab-progress.py --rules, last night's
                                                 failures with run and issue links) into --body, and one file per failed
                                                 Proven row into D (<id>.md: first line the issue title "lab re-proof
                                                 failed: <id> · <item>", the workflow's deduplication key); exit 0
Results file: a first line "# lab-proof results · <sha> · <UTC time> · <run url>", then
  id <tab> result (pass | fail | manual) <tab> exit <tab> seconds <tab> command <tab> last output line
lab-progress.py reads it from the branch lab/proof-results (the nightly pushes it there) to count "Proven by machine".
No network of its own, no model call, US$0.
"""
import os, re, subprocess, sys, time
from datetime import datetime, timezone
from urllib.parse import quote

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.normpath(os.path.join(HERE, '..', '..'))          # ai-workers/problem-1-pathway-setup-and-form-filling
ROOT = os.path.normpath(os.path.join(WORK, '..', '..'))          # the repository
DIRS = {'root': ROOT, 'work': WORK, 'prototype': os.path.join(WORK, 'prototype'),
        'studio': os.path.join(WORK, 'prototype', 'studio')}
TSV = os.path.join(HERE, '..', 'design', 'lab-proofs.tsv')
REGISTER = os.path.join(HERE, '..', 'design', 'lab-register-2026-11-27.md')


def arg(name, default=None):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default


def read_tsv(path):
    """[(id, dir, pass, command, note)] in file order; the header line and # comments skipped."""
    out = []
    for n, line in enumerate(open(path, encoding='utf-8'), 1):
        line = line.rstrip('\n')
        if not line or line.startswith('#') or line.startswith('id\t'):
            continue
        c = line.split('\t')
        while len(c) < 5:
            c.append('')
        out.append((c[0].strip(), c[1].strip(), c[2].strip(), c[3].strip(), c[4].strip(), n))
    return out


def proven_rows(text):
    """{id: Status cell} for live Proven rows, split on "|" exactly as lab-progress.py does."""
    rows = {}
    for line in text.split('\n'):
        if not re.match(r'^\| LR-\d+', line):
            continue
        c = [x.strip() for x in line.split('|')]
        if len(c) < 11 or c[4].startswith(('DROP', 'MERGED-INTO', 'DEFERRED')):
            continue
        if c[8].startswith('Proven'):
            rows[c[1]] = c[8]
    return rows


BUILTINS = {'exit', 'true', 'false', ':', 'cd', 'echo', 'printf', 'test', '[', '[[', 'return', 'set', 'export', 'unset',
            'eval', 'exec', 'source', '.', 'shift', 'trap', 'wait', 'builtin', 'command', 'type'}


def in_evidence(part, evidence):
    """One command part is in the evidence word for word: the whole part, or (the evidence often names a script bare,
    e.g. `check-x.sh`) the part without its leading "bash" and folder, standing alone (no other word joined to either
    end). Anything added to the copied words (`|| true`, `; exit 0`, another argument) therefore fails. A part that is
    only a shell builtin (`exit 0`, `true`, `cd x`) fails too (round 2 on #4350): such words turn up in any evidence
    ("exit 0"), so `exit 0 && <real command>` would pass and run nothing."""
    part = ' '.join(part.split())
    if not part or part.split()[0] in BUILTINS:
        return False
    bare = re.sub(r'^(?:bash|zsh|sh|python3(?: -I)?|node)\s+(?:\S*/)?', '', part)
    for want in dict.fromkeys((part, bare)):
        if re.search(r'(?<![\w./-])' + re.escape(want) + r'(?![\w./-])', evidence):
            return True
    return False


def check():
    tsv, reg = arg('--tsv', TSV), arg('--register', REGISTER)
    rows, proven, fails, warns, seen = read_tsv(tsv), proven_rows(open(reg, encoding='utf-8').read()), [], [], {}
    for rid, d, p, cmd, note, n in rows:
        if rid in seen:
            fails.append(f'{rid}: listed twice (lines {seen[rid]} and {n})')
        seen[rid] = n
        if rid not in proven:   # a records PR moved it back from Proven: not run, and lab-progress does not count it
            (fails if '--strict' in sys.argv else warns).append(f'{rid}: listed but not a live Proven row of the register (line {n})')
            continue
        if p == 'manual':
            if not note:
                fails.append(f'{rid}: manual with no reason')
            continue
        if p != 'exit 0' and not p.startswith('out='):
            fails.append(f'{rid}: pass test "{p}" is not "exit 0", "out=<text>" or "manual"')
        if d not in DIRS:
            fails.append(f'{rid}: dir "{d}" is not one of {", ".join(DIRS)}')
        if not cmd or cmd == '-':
            fails.append(f'{rid}: no command (write manual and its reason instead)')
            continue
        for part in cmd.split('&&'):
            if not in_evidence(part, proven[rid]):
                fails.append(f'{rid}: "{part.strip()}" is not word for word in the row\'s Status evidence (a command is copied, never invented)')
    missing = [rid for rid in proven if rid not in seen]
    for rid in missing:   # lab-progress.py counts these "not re-run"; --strict (and the tests) make them fail
        (fails if '--strict' in sys.argv else warns).append(f'{rid}: Proven in the register but not in lab-proofs.tsv')
    for w in warns:
        print('WARN  ' + w)
    for f in fails:
        print('FAIL  ' + f)
    if fails:
        return 1
    live = [r for r in rows if r[0] in proven]
    m = sum(1 for r in live if r[2] == 'manual')
    print(f'lab-proofs.tsv: {len(live)} Proven rows, {len(live) - m} by command, {m} manual; every command is in its evidence'
          + (f'; {len(missing)} Proven row(s) not listed (not re-run)' if missing else '')
          + (f'; {len(rows) - len(live)} listed row(s) no longer Proven' if len(rows) > len(live) else ''))
    return 0


def run():
    rows = read_tsv(arg('--tsv', TSV))
    only = set(x for x in (arg('--only', '') or '').split(',') if x)
    timeout = int(arg('--timeout', '1200'))
    out_path, sum_path = arg('--out', 'lab-proof-results.tsv'), arg('--summary')
    env = dict(os.environ)
    env['PATH'] = os.path.join(DIRS['studio'], 'node_modules', '.bin') + os.pathsep + env.get('PATH', '')
    cache, results = {}, []
    for rid, d, p, cmd, note, _ in rows:
        if only and rid not in only:
            continue
        if p == 'manual':
            results.append((rid, 'manual', '', '', '', note))
            continue
        key = (d, cmd)
        if key not in cache:
            t0 = time.time()
            try:
                r = subprocess.run(['bash', '-c', cmd], cwd=DIRS.get(d, WORK), env=env, capture_output=True,
                                   text=True, timeout=timeout, stdin=subprocess.DEVNULL)
                code, so, se = r.returncode, r.stdout, r.stderr
            except subprocess.TimeoutExpired as e:
                code, so, se = 124, (e.stdout or b'').decode() if isinstance(e.stdout, bytes) else (e.stdout or ''), f'timed out after {timeout} s'
            cache[key] = (code, so, se, time.time() - t0)
            print(f'{rid}: exit {code} in {cache[key][3]:.0f} s: {cmd}', flush=True)
            if code:
                print('\n'.join((so + se).strip().split('\n')[-15:]), flush=True)
        code, so, se, secs = cache[key]
        ok = code == 0 and (not p.startswith('out=') or so.strip() == p[4:])
        tail = ((so + se).strip().split('\n') or [''])[-1].replace('\t', ' ')[:200]
        results.append((rid, 'pass' if ok else 'fail', str(code), f'{secs:.0f}', cmd, tail))
    sha = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip() or 'unknown'
    url = ''
    if os.environ.get('GITHUB_RUN_ID'):
        url = f"{os.environ.get('GITHUB_SERVER_URL', 'https://github.com')}/{os.environ.get('GITHUB_REPOSITORY', '')}/actions/runs/{os.environ['GITHUB_RUN_ID']}"
    when = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    with open(out_path, 'w', encoding='utf-8') as f:
        f.write(f'# lab-proof results · {sha} · {when} · {url or "by hand"}\n')
        f.write('id\tresult\texit\tseconds\tcommand\tlast\n')
        for r in results:
            f.write('\t'.join(r) + '\n')
    n = {k: sum(1 for r in results if r[1] == k) for k in ('pass', 'fail', 'manual')}
    line = f"lab re-proof on {sha[:9]}: {n['pass']} passed, {n['fail']} failed, {n['manual']} manual (of {len(results)} Proven rows)"
    print(line)
    if sum_path:
        with open(sum_path, 'a', encoding='utf-8') as f:
            f.write(f'### {line}\n\n')
            failed = [r for r in results if r[1] == 'fail']
            if failed:
                f.write('| Row | Exit | Command | Last line |\n|---|---|---|---|\n')
                for r in failed:
                    f.write(f'| {r[0]} | {r[2]} | `{r[4]}` | {r[5].replace("|", "/")} |\n')
                f.write('\n')
            f.write('Manual rows (no runnable command in their evidence): ' +
                    ', '.join(r[0] for r in results if r[1] == 'manual') + '\n')
    return 1 if n['fail'] else 0


def items(text):
    """{id: Item cell} for every register row (the failure issue's title)."""
    return {c[1]: c[2] for c in ([x.strip() for x in l.split('|')] for l in text.split('\n') if re.match(r'^\| LR-\d+', l))
            if len(c) > 2}


def safe(text):
    """A command's output line inside an issue: in a code span, no "|", "`" or line break, "@" broken (no mention)."""
    t = text.replace('|', '/').replace('`', "'").replace('\n', ' ').replace('@', '@\u200b')
    return f'`{t}`' if t else ''


def report():
    """P-869: the pinned issue's body and one issue file per failed proof, from a results file and the register."""
    res_path, reg = arg('--results', 'lab-proof-results.tsv'), arg('--register', REGISTER)
    rules = arg('--rules-file', os.path.join(HERE, '..', 'RULES.md'))
    body_path, fail_dir = arg('--body', 'lab-proofs-status.md'), arg('--failed-dir')
    try:
        res_text = open(res_path, encoding='utf-8').read()
    except OSError:
        res_text = ''
    text = open(reg, encoding='utf-8').read()
    proven, names = proven_rows(text), items(text)
    head, res = '', {}
    for line in res_text.split('\n'):
        if line.startswith('# lab-proof results'):
            head = line
            continue
        c = line.split('\t')
        if len(c) >= 6 and re.match(r'^LR-\d+$', c[0]) and c[1] in ('pass', 'fail', 'manual'):
            res[c[0]] = c
    m = re.match(r'# lab-proof results · (\S+) · (\S+) · (.*)$', head)
    sha, when, url = (m.group(1), m.group(2), m.group(3).strip()) if m else ('', '', '')
    link = url if url.startswith('http') else ''
    age = ''
    if re.match(r'^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$', when):
        h = (datetime.now(timezone.utc) - datetime.strptime(when, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc)).total_seconds() / 3600
        age = f'{h:.0f} h ago' + (' (over 36 h: stale, the nightly did not run or push)' if h > 36 else '')
    by = {'pass': [], 'manual': [], 'fail': [], 'none': []}
    for rid in proven:
        by[res[rid][1] if rid in res else 'none'].append(rid)
    n = len(proven)
    rl = subprocess.run([sys.executable, '-I', os.path.join(HERE, 'lab-progress.py'), '--rules', '--rules-file', rules],
                        capture_output=True, text=True).stdout.strip()
    g = lambda pat: (re.search(pat, rl) or [None, '?'])[1]
    r_all, r_mach, r_part = g(r'rules: (\d+)'), g(r'machine-enforced (\d+)'), g(r'partial (\d+)')
    r_owed, r_hand, r_prose = g(r'(\d+) of them owed'), g(r'by hand (\d+)'), g(r'prose only (\d+)')
    server, repo = os.environ.get('GITHUB_SERVER_URL', 'https://github.com'), os.environ.get('GITHUB_REPOSITORY', '')
    reg_rel = os.path.relpath(os.path.abspath(reg), ROOT)
    reg_link = f'{server}/{repo}/blob/main/{reg_rel}' if repo else reg_rel
    out = ['<!-- lab-proofs status: rewritten every morning (02:00 UTC, 07:30 IST) by .github/workflows/lab-proofs.yml '
           'from lab-proofs.py report; edits here are overwritten -->',
           f'## Lab re-proof status · {datetime.now(timezone.utc).strftime("%d %b %Y %H:%M UTC")}', '']
    if head:
        out.append(f'Last nightly re-proof: main `{sha[:9]}` at {when} ({age or "time unknown"})'
                   + (f' · [run]({link})' if link else ' · run by hand') + '.')
    else:
        out.append('**No nightly re-proof results read** (the branch lab/proof-results has no results file yet): '
                   'nothing below counts as proven by machine.')
    out += ['', f'**Proven by machine {len(by["pass"])} of {n}** Proven register rows · manual {len(by["manual"])} · '
            f'failed {len(by["fail"])} · not re-run {len(by["none"])} ([register]({reg_link}))', '',
            f'**Rules** ({r_all} in RULES.md, "Enforced by"): machine {r_mach} · partial {r_part} ({r_owed} owed: '
            f'not built) · script run by hand {r_hand} · prose only {r_prose}', '',
            f"### Last night's failures ({len(by['fail'])})", '']
    if by['fail']:
        out += ['| Row | Item | Exit | Command | Last line | Issue |', '|---|---|---|---|---|---|']
        for rid in by['fail']:
            c = res[rid]
            q = f'{server}/{repo}/issues?q=' + quote(f'is:issue in:title "lab re-proof failed: {rid}"') if repo else ''
            out.append(f'| {rid} | {names.get(rid, "").replace("|", "/")[:80]} | {c[2]} | `{c[4].replace("|", "/")}` | '
                       f'{safe(c[5][:160])} | ' + (f'[issue]({q})' if q else '') + ' |')
        out += ['', 'Each failure has its own issue, titled "lab re-proof failed: LR-n" (one per row, kept open until fixed).']
    else:
        out.append('None: every command row passed.' if head else 'Not known (no results).')
    if by['none']:
        out += ['', f'Not re-run ({len(by["none"])}): ' + ', '.join(by['none'])]
    out += ['', f'Manual ({len(by["manual"])}, no runnable command in their evidence): ' + (', '.join(by['manual']) or 'none')]
    with open(body_path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(out) + '\n')
    if fail_dir:
        os.makedirs(fail_dir, exist_ok=True)
        for rid in by['fail']:
            c = res[rid]
            with open(os.path.join(fail_dir, f'{rid}.md'), 'w', encoding='utf-8') as f:
                f.write(f'lab re-proof failed: {rid} · {names.get(rid, "")[:80]}\n')
                f.write(f"The nightly lab re-proof (P-868, P-869) re-ran {rid}'s command, copied from its Status evidence in the "
                        f'[lab register]({reg_link}), and it failed on main `{sha[:9]}` at {when}'
                        + (f' ([run]({link}))' if link else '') + '.\n\n'
                        f'- Command (as listed in product/design/lab-proofs.tsv): `{c[4]}`\n- Exit: {c[2]}\n- Last line: {safe(c[5])}\n\n'
                        'Until it passes again the row is not counted as Proven by machine. Fix the cause, or move the row '
                        'back from Proven in the register with the reason. One issue per row: the nightly does not open a '
                        'second one while this is open.\n')
    print(f'report: Proven by machine {len(by["pass"])}/{n}, manual {len(by["manual"])}, failed {len(by["fail"])}, '
          f'not re-run {len(by["none"])} → {body_path}' + (f'; {len(by["fail"])} failure file(s) in {fail_dir}' if fail_dir else ''))
    return 0


if __name__ == '__main__':
    mode = sys.argv[1] if len(sys.argv) > 1 else ''
    if mode == 'check':
        sys.exit(check())
    if mode == 'run':
        sys.exit(run())
    if mode == 'report':
        sys.exit(report())
    print(__doc__)
    sys.exit(2)
