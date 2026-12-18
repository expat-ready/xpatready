// BASICS-AUDIT walker: signs in through the product's own screens (local stand-in), opens each address at 1440 and 390,
// screenshots it and records the basics a person can see. Usage: node walk.cjs <base> <outdir> <who> <addresses-file>
const { chromium } = require('playwright'); const fs = require('fs');
const [base, out, who, list] = process.argv.slice(2);
const addrs = fs.readFileSync(list, 'utf8').split('\n').map(s => s.trim()).filter(s => s && !s.startsWith('#'));
const slug = (u) => u.replace(/^\//, '').replace(/[^a-z0-9]+/gi, '-').replace(/-+$/, '') || 'root';
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(require(require('path').join(__dirname, '../../../acceptance/lib/launch-options.cjs')).launchOptions({ headless: true })); const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-CA', timezoneId: 'America/Toronto' });
  const p = await ctx.newPage(); const errs = []; p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  const bad = []; p.on('response', r => { if (r.status() >= 400 && r.url().includes('/api/')) bad.push(r.status() + ' ' + r.url().replace(base, '')); });
  if (who.startsWith('firm:')) {
    await p.goto(base + '/home', { waitUntil: 'networkidle' });
    await p.locator('input').nth(2).fill('sample-firm'); await p.locator('input[type=email]').fill(who.slice(5));
    await p.getByRole('button', { name: 'Sign in', exact: true }).click(); await p.waitForTimeout(2500);
  } else if (who.startsWith('system:')) {
    await p.goto(base + '/system', { waitUntil: 'networkidle' }); await p.waitForTimeout(800);
    const em = p.locator('input[type=email]'); if (await em.count()) { await em.first().fill(who.slice(7)); await p.getByRole('button', { name: /sign in/i }).last().click(); await p.waitForTimeout(2500); }
  }
  const rows = [];
  for (const u of addrs) {
    const r = { address: u };
    for (const w of [1440, 390]) {
      errs.length = 0; bad.length = 0;
      await p.setViewportSize({ width: w, height: w === 390 ? 844 : 900 });
      try { await p.goto(base + u, { waitUntil: 'networkidle', timeout: 30000 }); } catch (e) { r['err' + w] = e.message.slice(0, 80); }
      await p.waitForTimeout(1200);
      const shot = `${out}/${slug(who.split(':')[0])}-${slug(u)}-${w}.png`;
      await p.screenshot({ path: shot, fullPage: w === 1440 }).catch(() => {});
      const m = await p.evaluate(() => {
        const txt = (s) => [...document.querySelectorAll(s)].map(e => (e.innerText || e.getAttribute('aria-label') || e.placeholder || '').trim()).filter(Boolean);
        const all = document.body.innerText;
        const btns = txt('button, a, [role=button], [role=menuitem]');
        const has = (re) => btns.filter(t => re.test(t)).slice(0, 4);
        return {
          url: location.pathname + location.search, title: document.title, h1: txt('h1').slice(0, 2),
          crumb: txt('nav[aria-label*="readcrumb" i], [data-crumbs], nav[aria-label*="where" i]').slice(0, 1).join(' ').replace(/\s+/g, ' ').slice(0, 120),
          search: [...document.querySelectorAll('input')].filter(i => i.type === 'search' || /search|find|filter/i.test((i.placeholder || '') + (i.getAttribute('aria-label') || '') + (i.labels?.[0]?.innerText || ''))).length,
          sortable: document.querySelectorAll('th[aria-sort], th button').length, tables: document.querySelectorAll('table, [role=grid]').length,
          rows: document.querySelectorAll('tbody tr, [role=row]').length,
          selects: document.querySelectorAll('select').length, chips: has(/^(all|mine|open|active|closed|filter|status)\b/i),
          paging: has(/^(next|previous|load more|show more|more results|page \d|older|newer)/i),
          export: has(/export|download|csv/i), print: has(/print/i), copy: has(/^copy\b/i),
          del: has(/delete|remove|archive|deactivate|cancel\b|withdraw|discard/i), undo: /\bundo\b/i.test(all),
          inputs: document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), textarea, select').length,
          optionalMarks: (all.match(/\(optional\)/gi) || []).length, requiredMarks: (all.match(/\(required\)|\brequired\b/gi) || []).length + document.querySelectorAll('[aria-required=true], [required]').length,
          pwd: document.querySelectorAll('input[type=password]').length, pwdToggle: has(/show|hide/i).filter(t => /password|show$|hide$/i.test(t)),
          skip: !!document.querySelector('a[href^="#"][class*=sr-only], a[href="#main"], a[href="#content"]'),
          main: !!document.querySelector('main'), hscroll: document.documentElement.scrollWidth > window.innerWidth + 1,
          notFound: /page not found|not found/i.test(all.slice(0, 600)), errorPage: /something went wrong|error page|could not load/i.test(all.slice(0, 1500)),
          signedOutCard: /sign in to your firm|sign in to our console/i.test(all.slice(0, 800)),
          head: all.replace(/\s+/g, ' ').slice(0, 260),
        };
      }).catch(e => ({ evalErr: e.message.slice(0, 80) }));
      r[w] = { ...m, shot, consoleErrors: [...errs].slice(0, 3), apiFails: [...new Set(bad)].slice(0, 4) };
    }
    rows.push(r); process.stdout.write('.');
  }
  fs.writeFileSync(`${out}/${slug(who.split(':')[0])}-walk.json`, JSON.stringify(rows, null, 1));
  await b.close(); console.log('\n' + rows.length + ' addresses');
})();
