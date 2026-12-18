const { chromium } = require('playwright');
const base = 'http://localhost:4471';
const dump = async (p, name) => { for (const w of [1440, 390]) { await p.setViewportSize({ width: w, height: w === 390 ? 844 : 900 }); await p.waitForTimeout(400); await p.screenshot({ path: `shots/portal-${name}-${w}.png`, fullPage: true }); }
  await p.setViewportSize({ width: 1440, height: 900 }); console.log('=== ' + name, p.url().replace(base, ''), await p.title(), '::', (await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '))).slice(140, 900)); };
(async () => {
  const b = await chromium.launch(require(require('path').join(__dirname, '../../../acceptance/lib/launch-options.cjs')).launchOptions({ headless: true })); const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto(base + '/portal/sample-firm/sign-in', { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Sign in' }).click(); await p.waitForTimeout(800); await dump(p, 'signin-empty');
  await p.locator('input').first().fill('priya.raman@example.com'); await p.locator('input[type=password]').fill('wrong password here');
  await p.getByRole('button', { name: 'Sign in' }).click(); await p.waitForTimeout(2500); await dump(p, 'signin-wrong');
  await p.locator('input[type=password]').fill('Sample client pass 2026'); await p.getByRole('button', { name: 'Sign in' }).click(); await p.waitForTimeout(2500);
  await p.getByRole('button', { name: /Visitor visa/ }).first().click().catch(() => p.getByText('Visitor visa').first().click()); await p.waitForTimeout(2500); await dump(p, 'case');
  const q = p.getByRole('link', { name: /question|answer/i }).first(); if (await q.count()) { await q.click(); await p.waitForTimeout(2500); await dump(p, 'questions'); }
  await p.getByRole('button', { name: 'Sign out' }).first().click(); await p.waitForTimeout(1500); console.log('after sign out', p.url());
  await p.goto(base + '/portal/sample-firm/forgot-password', { waitUntil: 'networkidle' });
  await p.locator('input').first().fill('priya.raman@example.com'); await p.getByRole('button').last().click(); await p.waitForTimeout(2000); await dump(p, 'forgot-sent');
  await p.goto(base + '/inbox', { waitUntil: 'networkidle' }); await p.locator('input').first().fill('priya.raman@example.com'); await p.getByRole('button', { name: 'Open' }).click(); await p.waitForTimeout(2000);
  const r = await p.$$eval('a[href]', as => as.map(a => a.href).filter(h => /\/reset\//.test(h))); console.log('reset links', r.length);
  if (r[0]) { await p.goto(r[0], { waitUntil: 'networkidle' }); await p.waitForTimeout(1200); await dump(p, 'reset'); }
  await b.close();
})();
