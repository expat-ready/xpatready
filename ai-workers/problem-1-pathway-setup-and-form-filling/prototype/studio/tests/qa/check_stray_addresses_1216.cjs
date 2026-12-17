// QA-1340 to QA-1349 (qa explore stray addresses, 16 Dec 2026; report product/qa/reports/2026-12-16-explore-stray-addresses.md):
// every address the web app knows, and the strays around each, typed straight into the address bar of a real browser.
// The route list is read from the code as the nightly sweep reads it (every <Route path> of web/src/App.tsx, every
// `path:` of web/src/modules/**/routes.tsx but the "_" fixtures, the nested routes of runtime/cases.tsx and
// runtime/clients.tsx). From it: each route as written; a made-up id or firm; the route cut before its id; the last word
// made plural or singular; a trailing slash; a capital first letter; an unknown child; a real case id read from the
// screens; and a list of old, guessed and wholly unknown addresses. Each address is opened as a new page three ways:
//   out    a new browser with nothing stored (a new one per address)
//   pick   /sign-in > "Sign in as Case officer" (the demo picker), by the click
//   staff  the Sample firm's Owner through the firm sign-in's local stand-in (the session the firm's card stores)
// A pass is the right screen, the app's own "Page not found" (IR-12, components/not-found-page.tsx) with a way back, or
// that area's sign-in when signed out. The verdict rules below name the open row each failing address belongs to.
// FAILS TODAY: on main 38e482cbeb it printed 407 PASS, 252 FAIL of 659 (QA-1340 29, QA-1341 30, QA-1342 114, QA-1343 16,
// QA-1344 14, QA-1345 53, QA-1346 7, QA-1347 16, QA-1348 1, QA-1349 2). On main 74ef5a2c38 (17 Dec, after #7410) a trial on
// 12 addresses showed /cases/client as Page not found (QA-1343's part) and 9 of the 12 still failing. Exit 0 only when no address fails. A row that is
// fixed stops being printed; a fail under no rule here is a new stray: add its rule and log a row.
// Usage, from prototype/studio (an isolated golden copy with the demo's sign-in settings; never :4400; about 25 minutes
// with the reset; live AI off, no model call, US$0):
//   zsh tools/isolated.sh qa_stray 4471 start --ttl 75 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local PLATFORM_SAMPLE_SEED=on PLATFORM_ENVIRONMENT=local \
//     && trap 'zsh tools/isolated.sh qa_stray 4471 stop' EXIT && bash tools/demo-golden.sh 4471 && node tests/qa/check_stray_addresses_1216.cjs 4471
//   ONLY="/cases /case /settings/team"   limits the addresses (a quick look)
//   SWEEP_OUT=<folder>                   writes sweep.json (every observation), table.md (the report's table) and one
//                                        screenshot per address and state
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { launchOptions } = require('../../acceptance/lib/launch-options.cjs');
const PORT = +process.argv[2], OUT = process.env.SWEEP_OUT || null, B = `http://localhost:${PORT}`;
if (!PORT) { console.log('usage: node tests/qa/check_stray_addresses_1216.cjs <port of an isolated copy, never 4400>'); process.exit(2); }
if (OUT) fs.mkdirSync(OUT, { recursive: true });
if (PORT === 4400) { console.log('refused: never :4400'); process.exit(2); }
const WEB = path.join(__dirname, '..', '..', 'web', 'src');
const rd = (f) => fs.readFileSync(path.join(WEB, f), 'utf8');
// 1. the router's list
const app = [...rd('App.tsx').matchAll(/<Route path="([^"]+)"/g)].map((m) => m[1]).filter((p) => p !== '*');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : e.name === 'routes.tsx' ? [path.join(d, e.name)] : []);
const mods = walk(path.join(WEB, 'modules')).filter((f) => !/modules\/_/.test(f)).flatMap((f) => [...fs.readFileSync(f, 'utf8').matchAll(/\bpath: "([^"]+)"/g)].map((m) => m[1]));
const nest = (f, base) => [...rd(f).matchAll(/<Route path="([^"]+)"/g)].map((m) => m[1]).filter((x) => x !== '*').map((x) => `${base}/${x}`);
const routes = [...new Set([...app.map((p) => p.replace(/\/\*$/, '')), ...mods, ...nest('runtime/cases.tsx', '/cases'), ...nest('runtime/clients.tsx', '/clients')])].filter((p) => !p.endsWith('/*'));
const fill = (p, firm = 'sample-firm') => p.replace(/:firmKey/g, firm).replace(/:kind/g, 'client').replace(/:tab/g, 'forms').replace(/:round/g, '1').replace(/:[A-Za-z]+/g, 'zz-not-real-1');
const list = new Map();   // address -> {kind, of}
const add = (a, kind, of) => { if (!list.has(a)) list.set(a, { kind, of }); };
const statics = routes.filter((p) => !p.includes(':'));
for (const p of statics) add(p, 'route', p);
for (const p of routes.filter((p) => p.includes(':'))) {
  add(fill(p), 'made-up id', p);
  if (p.includes(':firmKey')) add(fill(p, 'no-such-firm'), 'made-up firm', p);
  const parent = p.replace(/\/:[A-Za-z]+(\/[^:]*)?$/, '');
  if (parent && !routes.includes(parent) && !parent.includes(':')) add(parent, 'missing id', p);
}
const flip = (s) => s.endsWith('ies') ? s.slice(0, -3) + 'y' : s.endsWith('s') ? s.slice(0, -1) : s.endsWith('y') ? s.slice(0, -1) + 'ies' : s + 's';
for (const p of statics) {
  if (p === '/') continue;
  add(p + '/', 'trailing slash', p);
  const seg = p.split('/'); const last = seg.pop();
  add([...seg, flip(last)].join('/'), 'near-miss', p);
  add(p + '/zz-unknown', 'unknown child', p);
}
for (const t of new Set(routes.map((p) => '/' + p.split('/')[1]).filter((t) => !t.includes(':') && t !== '/'))) {
  add(flip(t.slice(1)).replace(/^/, '/'), 'near-miss', t);
  add('/' + t[1].toUpperCase() + t.slice(2), 'capital letter', t);
  add(t + '/zz-unknown/deeper/still', 'unknown child', t);
}
for (const [a, of] of [['/settings/team', 'old link in web/src/modules/platform/saas/plan-change-panel.tsx:124'], ['/settings', 'area with no index'], ['/platform', 'area with no index'], ['/money', 'area with no index'], ['/front-office', 'area with no index'], ['/library', 'area with no index'], ['/legal', 'area with no index'], ['/portal', 'area with no index'], ['/sign', 'area with no index'], ['/money/pay', 'area with no index'], ['/front-office/web-form', 'area with no index'], ['/c', 'area with no index'], ['/review/change', 'area with no index'], ['/money/settings', 'area with no index'], ['/front-office/settings', 'area with no index'], ['/system/privacy', 'area with no index'], ['/account/settings', 'guess'], ['/cases/zz-not-real-1/forms', 'unknown under a case'], ['/cases/zz-not-real-1/documents', 'unknown under a case'], ['/cases/new', 'guess'], ['/clients/new', 'guess'], ['/cases/clients/', 'nested'], ['/c/zz-not-real-1/zz-tab', 'made-up tab'], ['/c/zz-not-real-1/forms/extra', 'unknown under a combination']]) add(a, 'old or guessed name', of);
for (const a of ['/case', '/client', '/login', '/signin', '/signup', '/logout', '/sign-out', '/dashboard', '/admin', '/studio', '/programs', '/pathways', '/forms', '/documents', '/configurator', '/workspace', '/profile', '/users', '/team', '/billing', '/reports', '/calendar', '/bookings', '/invoices', '/leads', '/pipeline', '/demo', '/app', '/index.html', '/cases.html', '/zz-wholly-unknown', '/zz/wholly/unknown/deep', '//cases', '/cases//', '/cases?x=1', '/cases#zz', '/cases/%20', '/cases/..%2Fclients', '/%E2%9C%93', '/cases/' + 'a'.repeat(300), '/_throw', '/_example/pf-1', '/.well-known/security.txt', '/api', '/api/zz-unknown', '/assets/zz.js', '/favicon.ico', '/robots.txt'])
  add(a, 'wholly unknown or guessed', '-');
const only = process.env.ONLY ? process.env.ONLY.split(' ') : null;

const see = async (page, addr) => {
  const errs = [], bad = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  page.on('pageerror', (e) => errs.push('PAGEERROR ' + String(e).slice(0, 160)));
  page.on('response', (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url().replace(B, '').slice(0, 90)}`); });
  let doc = 0;
  try { const r = await page.goto(B + addr, { waitUntil: 'domcontentloaded', timeout: 20000 }); doc = r ? r.status() : 0; } catch (e) { return { addr, fail: String(e).slice(0, 120) }; }
  let prev = '', same = 0;
  for (let i = 0; i < 40 && same < 4; i++) { await page.waitForTimeout(250); const t = await page.evaluate(() => document.body ? document.body.innerText.length + '|' + location.href + '|' + !!document.querySelector('[aria-busy="true"], .animate-pulse, .animate-spin') : '').catch(() => ''); same = t === prev && !t.endsWith('true') ? same + 1 : 0; prev = t; }
  const o = await page.evaluate(() => {
    const txt = (document.body?.innerText ?? '').replace(/Sample data · The people, firms, cases and prices here are made up, and nothing is a real application\. Official values show their source\./, '').replace(/\s+/g, ' ').trim();
    const ct = document.contentType;
    return { url: location.pathname + location.search + location.hash, title: document.title, ct,
      h: [...document.querySelectorAll('h1, h2')].slice(0, 3).map((e) => e.textContent.trim().slice(0, 60)),
      nf: !!document.querySelector('[data-not-found]'), nfBack: document.querySelector('[data-not-found] a')?.textContent ?? null,
      err: /This page could not be shown/.test(txt), staffCard: /Sign in to your firm/.test(txt), picker: /Who are you today\?/.test(txt),
      sim: /Acting as/.test(txt), firm: /Sign out/.test(txt), now: (txt.match(/Now: ([^.]{0,60})/) ?? [])[1] ?? null, len: txt.length, text: txt.slice(0, 260),
      store: Object.keys(localStorage).join(',') };
  }).catch((e) => ({ evalFail: String(e).slice(0, 100) }));
  return { addr, doc, ...o, errs: [...new Set(errs)].slice(0, 3), bad: [...new Set(bad)].slice(0, 4) };
};

// ------------------------------------------------------------------ the verdict: which open row a failing address belongs to
const REAL = /^\/cases\/[0-9a-f-]{36}/;
const area = (a) => { const p = a.toLowerCase().replace(/^\/+/, '/');
  if (/^\/cases(\/|$|\?|#|\.)/.test(p) && !/^\/cases\.html/.test(p)) return '1. Cases (/cases)';
  if (/^\/clients(\/|$)/.test(p)) return '2. Clients (/clients)';
  if (/^\/(content|start|review|structure|c|library|release|releases|ai|activity)(\/|$)/.test(p)) return '3. Content, the Pathway Configurator (/content, /c, /library, /review, /release, /releases, /ai, /activity, /start, /structure)';
  if (/^\/(money\/pay|front-office\/web-form|book|sign|portal)(\/|$)/.test(p)) return '5. A firm\'s public and client pages (/book, /sign, /money/pay, /front-office/web-form, /portal)';
  if (/^\/(home|tasks|platform|front-office|money|account|settings)(\/|$)/.test(p)) return '4. Firm staff pages (/home, /tasks, /platform, /front-office, /money, /account, /settings)';
  if (/^\/system(\/|$)/.test(p)) return '6. Our own console (/system)';
  if (/^\/(sign-in|sign-up|invitation)(\/|$)/.test(p)) return '7. Sign-in and sign-up (/sign-in, /sign-up, /invitation)';
  if (/^\/(|pricing|trust|status|accessibility|legal|terms|privacy|help|coverage|link|inbox)(\/|$)/.test(p)) return '8. Public site and stand-ins (/, /pricing, /trust, /status, /accessibility, /legal, /terms, /privacy, /help, /coverage, /link, /inbox)';
  return '9. Addresses no area knows'; };
const card = (x) => (x.h ?? []).includes('Sign in to your firm');
const d = (x, a, kind) => { if (!x || x.fail || x.evalFail) return 'did not load';
  const mv = x.url && x.url !== a && x.url !== a.replace(/#.*/, '') ? ` (moved to ${x.url.slice(0, 60)})` : '';
  if (x.ct && !/html/.test(x.ct)) return `a file, not a page (${x.ct}, ${x.doc})`;
  if (x.nf) return `Page not found → "${x.nfBack}"`;
  if (x.err) return 'Error page "This page could not be shown"';
  if (x.picker) return 'Demo picker page "Who are you today?"';
  if (card(x)) return (/Not signed in/.test(x.text) ? '"Not signed in" + firm sign-in card' : 'Firm sign-in card') + mv;
  if (x.len === 0) return 'blank page';
  if (/^(route|trailing slash|capital letter|real id)$/.test(kind) && x.h[0] && !/not available|no longer valid|does not work|cannot be used|Link not working/.test(x.text)) return (x.sim ? 'Old demo frame (simulated person): ' : x.firm ? 'Firm frame: ' : '') + 'its own page' + mv;
  const h = x.h[0] ? `"${x.h[0].replace(/Open$/, '').slice(0, 48)}"` : 'a notice only, no heading';
  return (x.sim ? 'Old demo frame (simulated person): ' : x.firm ? 'Firm frame: ' : '') + h + mv; };
const verdict = (a, r) => { const f = new Set(), ar = area(a)[0], o = r.out, p = r.pick, s = r.staff, k = r.kind;
  const listy = /^\/cases(\/|\/\/)?([?#].*)?$/i.test(a) || /^\/cases\/clients\/?$/.test(a), realOk = REAL.test(a) && /^\/cases\/[0-9a-f-]{36}(\/|\/questionnaire|\/eligibility|\/review)?$/.test(a);
  if (ar === '1') { if (o.sim && !o.nf) f.add('QA-1340'); if (!listy && !realOk) for (const x of [o, p, s]) if (!x.nf) f.add('QA-1343'); }
  if (ar === '2') { if (card(p) && /route|trailing|capital/.test(k)) f.add('QA-1342'); }
  if (ar === '3') { const route = /route|trailing|capital/.test(k);
    if (route && o.sim && !o.nf) f.add('QA-1341'); if (route && s.sim && !s.nf) f.add('QA-1341');
    if (!route && !p.nf) f.add('QA-1345'); if (!route && (!o.nf || !s.nf)) { f.add('QA-1344'); } }
  if (ar === '4') { if (card(p) && /route|trailing|capital/.test(k)) f.add('QA-1342');
    if (/^\/platform\/(offices|templates)\/zz|^\/front-office\/(conflict-checks|bookings)\/zz/.test(a)) f.add('QA-1346'); if (a === '/settings/team') f.add('QA-1348'); }
  if (ar === '5') { if (/^\/book(\/|$)/i.test(a) && o.len < 40 && !o.nf) f.add('QA-1347'); if (/^\/portal\/(no-such-firm|zz-unknown)/.test(a)) f.add('QA-1347'); }
  if (/^\/_throw\/?$/.test(a)) f.add('QA-1349');
  return f.size ? 'FAIL ' + [...f].sort().join(', ') : 'PASS'; };
function judge(res) {
  const groups = {}, count = { PASS: 0, FAIL: 0 }, per = {};
  for (const [a, r] of Object.entries(res).sort((x, y) => x[0].localeCompare(y[0]))) {
    const v = verdict(a, r), key = [area(a), r.kind, d(r.out, a, r.kind).replace(/\(moved to [^)]*\)/, '(moved)'), d(r.pick, a, r.kind).replace(/\(moved to [^)]*\)/, '(moved)'), d(r.staff, a, r.kind).replace(/\(moved to [^)]*\)/, '(moved)'), v].join('\t');
    (groups[key] ??= []).push(a.length > 80 ? a.slice(0, 40) + '…(300 letters)' : a); count[v.slice(0, 4)]++; for (const q of v.match(/QA-\d+/g) ?? []) per[q] = (per[q] ?? 0) + 1; }
  let cur = '', out = [];
  for (const key of Object.keys(groups).sort()) { const [ar, kind, o, p, s, v] = key.split('\t');
    if (ar !== cur) { cur = ar; out.push(`\n### ${ar}\n\n| Address (typed) | Kind | Signed out | Signed in: Case officer (demo picker) | Signed in: firm Owner (firm sign-in) | Verdict |\n|---|---|---|---|---|---|`); }
    out.push(`| ${groups[key].map((a) => '`' + a.replace(/\|/g, '\\|') + '`').join(' ')} | ${kind} | ${o} | ${p} | ${s} | ${v.startsWith('FAIL') ? '**' + v + '**' : v} |`); }
  if (OUT) fs.writeFileSync(path.join(OUT, 'table.md'), out.join('\n') + '\n');
    for (const key of Object.keys(groups).sort()) if (/\tFAIL/.test(key)) console.log(`FAIL  ${key.split('\t').pop().slice(5)}  [${key.split('\t')[1]}]  ${groups[key].slice(0, 4).join(' ')}${groups[key].length > 4 ? ` (+${groups[key].length - 4})` : ''}`);
    console.log(`${count.PASS} PASS, ${count.FAIL} FAIL of ${Object.keys(res).length} addresses${count.FAIL ? ' · by row: ' + Object.entries(per).sort().map(([q, n]) => `${q} ${n}`).join(', ') : ''}`);
    return count.FAIL ? 1 : 0;
}

(async () => {
  const b = await chromium.launch(launchOptions());
  const vp = { viewport: { width: 1280, height: 800 } };
  // state "picker": the real sign-in page, click "Sign in as Case officer"
  const cPick = await b.newContext(vp); const p0 = await cPick.newPage();
  await p0.goto(B + '/sign-in'); await p0.getByRole('button', { name: /Case officer/ }).first().click(); await p0.waitForTimeout(2500);
  console.log('picker sign-in landed on', p0.url(), '| localStorage', JSON.stringify(await p0.evaluate(() => ({ ...localStorage }))), '| session', JSON.stringify(await p0.evaluate(() => Object.keys(sessionStorage))));
  // real ids, read from the screens
  const ids = {};
  const hrefs = async (at, re) => { await p0.goto(B + at); await p0.waitForTimeout(5000); return [...new Set(await p0.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'))))].filter((h) => re.test(h)); };
  ids.cases = (await hrefs('/cases', /^\/cases\/[^/]+$/)).filter((h) => !/clients/.test(h)).slice(0, 1);
  ids.clients = (await hrefs('/clients', /^\/clients\/[^/]+$/)).slice(0, 1);
  ids.content = (await hrefs('/content', /^\/c\/[^/]+/)).slice(0, 1);
  if (!ids.clients.length) { await p0.goto(B + '/clients'); await p0.waitForTimeout(4000); await p0.locator('tbody tr, [role=row]').nth(1).click().catch(() => {}); await p0.waitForTimeout(2500); const u = new URL(p0.url()).pathname; if (/^\/clients\/[^/]+$/.test(u)) ids.clients = [u]; }
  if (!ids.content.length) { await p0.goto(B + '/content'); await p0.waitForTimeout(4000); console.log('content hrefs', JSON.stringify((await p0.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')))).slice(0, 40))); }
  console.log('real ids', JSON.stringify(ids));
  for (const c of ids.cases) { for (const s of ['', '/questionnaire', '/eligibility', '/review', '/zz-unknown', '/', 's']) add(c + s, s === '' || /^\/[qer]/.test(s) ? 'real id' : 'stray on a real id', '/cases/:id' + s); }
  for (const c of ids.clients) { add(c, 'real id', '/clients/:id'); add(c + '/zz-unknown', 'stray on a real id', '/clients/:id'); add(c + '/', 'stray on a real id', '/clients/:id'); }
  for (const c of ids.content) { add(c, 'real id', '/c/:id'); add(c + '/zz-tab', 'stray on a real id', '/c/:id/:tab'); }
  // state "staff": the firm Owner (Sample), the local stand-in the /home card uses
  const tok = (await (await fetch(`${B}/api/platform/session/local`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ firmKey: 'sample-firm', actorId: 'user-R', secondStep: true }) })).json().catch(() => null))?.token;
  console.log('staff token', !!tok);
  const cStaff = await b.newContext(vp);
  if (tok) await cStaff.addInitScript(([k, v]) => { if (!sessionStorage.getItem(k)) sessionStorage.setItem(k, v); }, ['xr-staff-session', JSON.stringify({ token: tok, expiresAt: Date.now() + 3600000 })]);
  const addrs = [...list.keys()].filter((a) => !only || only.includes(a));
  console.log('addresses', addrs.length);
  const res = {}; let n = 0;
  const one = async (addr, i) => {
    const r = { ...list.get(addr) };
    for (const st of ['out', 'pick', 'staff']) {
      const ctx = st === 'out' ? await b.newContext(vp) : st === 'pick' ? cPick : cStaff;
      const page = await ctx.newPage();
      r[st] = await see(page, addr);
      if (OUT) await page.screenshot({ path: path.join(OUT, `${String(i).padStart(4, '0')}-${st}.jpg`), type: 'jpeg', quality: 45 }).catch(() => {});
      await page.close(); if (st === 'out') await ctx.close();
    }
    res[addr] = { i, ...r }; if (++n % 50 === 0) console.log(n, 'done');
  };
  let k = 0; await Promise.all(Array.from({ length: 5 }, async () => { while (k < addrs.length) { const i = k++; await one(addrs[i], i); } }));
  await b.close();
  if (OUT) fs.writeFileSync(path.join(OUT, 'sweep.json'), JSON.stringify({ routes, res }, null, 1));
  process.exit(judge(res));
})();
