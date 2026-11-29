#!/usr/bin/env python3
"""P-868 (1): re-prove the lab register's Proven rows by machine, every night, instead of trusting a one-off self-check.

Usage:
  lab-proofs.py check [--tsv F] [--register F] [--strict]
                                                 design/lab-proofs.tsv lists no row twice and no row that is not Proven,
                                                 and each command's script (or the whole command) appears in that row's
                                                 Status evidence (never invented); exit 1 with one FAIL line per break.
                                                 A Proven row missing from the list is a WARN line (lab-progress.py
                                                 counts it "not re-run"), a FAIL with --strict
  lab-proofs.py run [--tsv F] [--out F] [--summary F] [--only LR-n,...] [--timeout S]
                                                 runs every non-manual command (identical commands once), writes the
                                                 results TSV (default lab-proof-results.tsv) and a Markdown summary;
                                                 exit 1 when any command failed, else 0
Results file: a first line "# lab-proof results · <sha> · <UTC time> · <run url>", then
  id <tab> result (pass | fail | manual) <tab> exit <tab> seconds <tab> command <tab> last output line
lab-progress.py reads it from the branch lab/proof-results (the nightly pushes it there) to count "Proven by machine".
No network of its own, no model call, US$0.
"""
import os, re, subprocess, sys, time
from datetime import datetime, timezone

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


def key_of(part):
    """The piece of one command part that must appear in the evidence: its first script file's name, else the part."""
    for tok in part.split():
        if re.search(r'\.(sh|py|ts|mjs|js)$', tok):
            return os.path.basename(tok)
    return part.strip()


def check():
    tsv, reg = arg('--tsv', TSV), arg('--register', REGISTER)
    rows, proven, fails, warns, seen = read_tsv(tsv), proven_rows(open(reg, encoding='utf-8').read()), [], [], {}
    for rid, d, p, cmd, note, n in rows:
        if rid in seen:
            fails.append(f'{rid}: listed twice (lines {seen[rid]} and {n})')
        seen[rid] = n
        if rid not in proven:
            fails.append(f'{rid}: not a live Proven row of the register (line {n})')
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
            k = key_of(part)
            if k not in proven[rid]:
                fails.append(f'{rid}: "{k}" is not in the row\'s Status evidence (a command is copied, never invented)')
    missing = [rid for rid in proven if rid not in seen]
    for rid in missing:   # lab-progress.py counts these "not re-run"; --strict (and the tests) make them fail
        (fails if '--strict' in sys.argv else warns).append(f'{rid}: Proven in the register but not in lab-proofs.tsv')
    for w in warns:
        print('WARN  ' + w)
    for f in fails:
        print('FAIL  ' + f)
    if fails:
        return 1
    m = sum(1 for r in rows if r[2] == 'manual')
    print(f'lab-proofs.tsv: {len(rows)} Proven rows, {len(rows) - m} by command, {m} manual; every command is in its evidence'
          + (f'; {len(missing)} Proven row(s) not listed (not re-run)' if missing else ''))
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


if __name__ == '__main__':
    mode = sys.argv[1] if len(sys.argv) > 1 else ''
    if mode == 'check':
        sys.exit(check())
    if mode == 'run':
        sys.exit(run())
    print(__doc__)
    sys.exit(2)
