const { chromium } = require('playwright');
const base = 'http://localhost:4471';
const say = (...a) => console.log(...a);
(async () => {
  const b = await chromium.launch(require(require('path').join(__dirname, '../../../acceptance/lib/launch-options.cjs')).launchOptions({ headless: true })); const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage();
  await p.goto(base + '/home', { waitUntil: 'networkidle' });
  await p.locator('input').nth(2).fill('sample-firm'); await p.locator('input[type=email]').fill('representative@sample-firm.example.com');
  await p.getByRole('button', { name: 'Sign in', exact: true }).click(); await p.waitForTimeout(2500);
  // 1. first Tab stop
  await p.goto(base + '/clients', { waitUntil: 'networkidle' }); await p.keyboard.press('Tab');
  say('first tab:', await p.evaluate(() => { const e = document.activeElement; return e.tagName + ' ' + (e.innerText || e.getAttribute('aria-label') || e.getAttribute('placeholder') || '').slice(0, 40); }));
  // 2. error + retry: fail API for list pages
  for (const [u, pat] of [['/clients', '**/api/**client**'], ['/front-office/leads', '**/api/front-office/leads**'], ['/tasks', '**/api/platform/tasks**'], ['/cases', '**/api/**cases**'], ['/platform/team', '**/api/platform/staff**'], ['/money/invoices', '**/api/**invoices**'], ['/front-office/pipeline', '**/api/front-office/prospects**']]) {
    await p.route(pat, r => r.fulfill({ status: 500, contentType: 'application/problem+json', body: JSON.stringify({ title: 'boom', status: 500 }) }));
    await p.goto(base + u, { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
    const t = await p.evaluate(() => document.querySelector('main')?.innerText.replace(/\s+/g, ' ').slice(0, 260));
    const retry = await p.getByRole('button', { name: /try again|retry|reload/i }).count();
    say('ERR', u, 'retry:', retry, '::', t); await p.screenshot({ path: `shots/firm-error${u.replace(/\//g, '-')}-1440.png` }); await p.unroute(pat);
  }
  // 3. loading: delay
  await p.route('**/api/front-office/leads**', async r => { await new Promise(s => setTimeout(s, 4000)); r.continue().catch(() => {}); });
  await p.goto(base + '/front-office/leads'); await p.waitForTimeout(1200);
  say('LOADING leads ::', await p.evaluate(() => (document.querySelector('main')?.innerText || '').replace(/\s+/g, ' ').slice(0, 160)), 'skeleton:', await p.locator('[class*=skeleton i], [aria-busy=true], [data-skeleton]').count());
  await p.screenshot({ path: 'shots/firm-loading-leads-1440.png' }); await p.unroute('**/api/front-office/leads**');
  await b.close();
})();
