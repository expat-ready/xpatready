# PF-113 part 1: the mutation runner (copy for the next session)

Run from the repository root: `MUT_TIMEOUT=300 python3 <this script saved as run.py> [index ...]`. Each entry applies one change, runs tests/check_pf113_maintenance.ts, prints the failing checks, and restores the file. Never commit while it runs (the tree holds a mutated file). Runs: indexes 0-12 at ed7774bd2 (index 3, "the French message optional", now passes by design and is replaced by index 17, the guard's schema); 13-21 at 69dfb492b, each exit 1; 22-24 (the round-2 fixes' own) at 3975794a0, each exit 1 (review round 3 re-ran 22-24 at 47d9ee7f3, each exit 1).

```python
import subprocess, shutil, re, sys, os
S='/home/user/xpatready/ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio'
G=S+'/api/src/platform/maintenance/guard.ts'; ST=S+'/api/src/platform/maintenance/state.ts'
MG=S+'/prisma/migrations/20261202233700_shared__pf113_maintenance/migration.sql'; RB=MG.replace('migration.sql','rollback.sql')
muts=[
 ("MM1","guard.ts: closedDuringMaintenance always false",G,'return API_PATH.test(p) && !OPEN_DURING_MAINTENANCE.test(p);','return false && API_PATH.test(p);'),
 ("MM1","guard.ts: no Retry-After header",G,'if (a.retryAfter) res.setHeader("Retry-After", a.retryAfter);',''),
 ("MM2","guard.ts: /api/health not left open",G,'/^\\/api\\/(system|health)(\\/|$)/i','/^\\/api\\/(system)(\\/|$)/i'),
 ("MM3","state.ts: the French message optional",ST,'messageFr: message("French")','messageFr: z.string().optional()'),
 ("MM3","state.ts: no check of an end in the past",ST,'if (end && end.getTime() <= this.clock.now())','if (false && end)'),
 ("MM4","state.ts: REFUSED line not written on a refusal",ST,'if (line) await this.identity.audit({ ...line, outcome: "REFUSED", code: codeOf(e) });',''),
 ("MM5","state.ts: owners query without the ACTIVE filter",ST,"WHERE s.status = 'ACTIVE' AND EXISTS","WHERE EXISTS"),
 ("MM5","state.ts: ALLOWED line without before",ST,'maintenance: { before: r.prior, after: plain(left) }','maintenance: { after: plain(left) }'),
 ("MM6","state.ts: the cache never reads again",ST,'if (this.now() - this.readAt < REFRESH_MS ||','if (this.readAt > Number.NEGATIVE_INFINITY ||'),
 ("MM6","state.ts: a failed read answers off",ST,'return this.last ?? UNKNOWN;\n    }).finally','return OFF;\n    }).finally'),
 ("MM7","migration: the key also on the Admin role",MG,"VALUES ('platform-owner', 'system/maintenance-mode:toggle');","VALUES ('platform-owner', 'system/maintenance-mode:toggle'), ('platform-admin', 'system/maintenance-mode:toggle');"),
 ("MM8","rollback.sql: the tables not dropped",RB,'DROP TABLE IF EXISTS "plat_maintenance_event", "plat_maintenance";',''),
 ("MM6","state.ts: no time limit on a read",ST,'    return Promise.race([read, late]).finally','    void late.catch(() => undefined); return read;\n    return Promise.race([read, late]).finally'),
 ("MM6","state.ts: a new read starts while a hung one is still out",ST,' || (this.out && this.now() - this.outAt < OUT_FORGET_MS)) return',') return'),
 ("MM6","state.ts: a read that started before a change may undo it",ST,'if (asked === this.version && n > this.answered)','if (n > this.answered)'),
 ("MM6","migration: plat_maintenance_current without lock_timeout",MG," SET lock_timeout = '900ms' AS $fn$"," AS $fn$"),
 ("MM1","guard.ts: OPTIONS passes",G,'    if (!closedDuringMaintenance(path)) return next();','    if (String(req.method ?? "GET").toUpperCase() === "OPTIONS" || !closedDuringMaintenance(path)) return next();'),
 ("MM3","state.ts: the guard's schema does not name the messages",ST,'  if (b.on) for (const [k, lang] of MESSAGES)','  if (b.on && false) for (const [k, lang] of MESSAGES)'),
 ("MM3","state.ts: no latest estimated end",ST,'else if (end && end.getTime() > this.clock.now() + END_MAX_DAYS * 86_400_000)','else if (false && end)'),
 ("MM1","guard.ts: no Retry-After ceiling",G,'String(Math.min(RETRY_CEIL_S, Math.max(','String((Math.max('),
 ("MM5","state.ts: the before's end in the database's spelling",ST,'before: { ...r.prior, estimatedEnd: isoText(r.prior.estimatedEnd) }','before: r.prior'),
 ("MM8","rollback.sql: no refusal while maintenance is on",RB,"RAISE EXCEPTION 'PF-113 rollback: maintenance mode is on;","RAISE NOTICE 'PF-113 rollback: maintenance mode is on;"),
 ("MM6","state.ts: callers do not wait for the read in flight (R2-I1)",ST,'    if (this.reading) return this.reading;\n',''),
 ("MM6","state.ts: a timed-out read stays out for ever (R2-N2)",ST,'(this.out && this.now() - this.outAt < OUT_FORGET_MS)','this.out'),
 ("MM8","rollback.sql: the refusal's check in one AND again (R2-N1)",RB,"IS NOT NULL THEN\n    IF EXISTS (SELECT 1 FROM plat_maintenance_current() c WHERE c.is_on) THEN","IS NOT NULL AND EXISTS (SELECT 1 FROM plat_maintenance_current() c WHERE c.is_on) THEN\n    IF true THEN"),
 ("MM5","state.ts: a notice that cannot be written fails the change's call (f-ba551dab)",ST,'if (tries === 2) logPort.warn("maintenance_notice_failed"','if (tries === 2) throw e; if (tries === 2) logPort.warn("maintenance_notice_failed"'),
 ("MM6","state.ts: a read's late answer is thrown away (f-22eafd59)",ST,'{ this.answered = n; this.last = v; this.readAt = this.now(); }','{ this.answered = n; }'),
 ("MM6","state.ts: a failed first read serves off for REFRESH_MS (f-22eafd59)",ST,'      if (this.last) this.readAt = this.now();','      this.readAt = this.now();'),
 ("MM6","state.ts: the first read has no time limit (option C undone, Lead 5)",ST,'    return Promise.race([read, late]).finally','    if (this.last === null) { clearTimeout(timer); void late.catch(() => undefined); return read; }\n    return Promise.race([read, late]).finally'),
 ("MM6","state.ts: an older late answer overwrites a newer one (round 5 Nit 2)",ST,'&& n > this.answered)','&& true)'),
 ("MM6","state.ts: an unread state answers off after a failed first read (option C)",ST,'      return this.last ?? UNKNOWN;\n    }).finally','      return this.last ?? OFF;\n    }).finally'),
 ("MM6","state.ts: an unread state answers off while the first read is out (option C)",ST,'OUT_FORGET_MS)) return this.last ?? UNKNOWN;','OUT_FORGET_MS)) return this.last ?? OFF;'),
 ("MM6","guard.ts: an unknown state gets the end's Retry-After, not 5 (option C)",G,'retryAfter: v.unknown ? String(UNKNOWN_RETRY_S) : end','retryAfter: end'),
 ("MM6","state.ts: a failed first read is not asked again on the next request (option C)",ST,'      if (this.last) this.readAt = this.now();','      this.readAt = this.now();'),
]
only=sys.argv[1:]
for i,(rule,name,f,a,b) in enumerate(muts):
    if only and str(i) not in only: continue
    orig=open(f).read()
    if a not in orig: print(f"SKIP {rule} {name}: text not found", flush=True); continue
    shutil.copy(f,f+'.bak'); open(f,'w').write(orig.replace(a,b,1))
    try:
        r=subprocess.run(['npx','--prefix','studio','tsx','--tsconfig','studio/api/tsconfig.json','studio/tests/check_pf113_maintenance.ts'],cwd=os.path.dirname(S),capture_output=True,text=True,timeout=int(os.environ.get('MUT_TIMEOUT','900')))
        pass
    except subprocess.TimeoutExpired:
        print(f"Mutation: {name} -> the suite never finished (hung at the hanging read; killed after {os.environ.get('MUT_TIMEOUT')} s)", flush=True); continue
    finally:
        shutil.move(f+'.bak',f)
    if True:
        fails=[l[6:90] for l in r.stdout.splitlines() if l.startswith('FAIL')]
        print(f"Mutation: {name} -> exit {r.returncode}; fails: {fails}", flush=True)
```
