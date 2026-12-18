const { chromium } = require('playwright');
const base = 'http://localhost:4471', link = process.argv[2], out = 'shots';
const dump = async (p, name) => { for (const w of [1440, 390]) { await p.setViewportSize({ width: w, height: w === 390 ? 844 : 900 }); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/portal-${name}-${w}.png`, fullPage: true }); }
  await p.setViewportSize({ width: 1440, height: 900 });
  const t = await p.evaluate(() => ({ url: location.pathname, title: document.title, h1: [...document.querySelectorAll('h1')].map(h => h.innerText), text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 900), btn: [...document.querySelectorAll('button,a')].map(b => b.innerText.trim()).filter(Boolean).slice(0, 40), pwd: document.querySelectorAll('input[type=password]').length, hs: document.documentElement.scrollWidth > innerWidth }));
  console.log('=== ' + name, JSON.stringify(t)); };
(async () => {
  const b = await chromium.launch(require(require('path').join(__dirname, '../../../acceptance/lib/launch-options.cjs')).launchOptions({ headless: true })); const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto(link, { waitUntil: 'networkidle' }); await p.waitForTimeout(1200); await dump(p, 'activate');
  // too-short password first, to see rules and the error
  const pw = p.locator('input[type=password]'); await pw.first().fill('short'); if (await pw.count() > 1) await pw.nth(1).fill('short');
  await p.getByRole('button', { name: /create|activate|save|set|continue/i }).first().click(); await p.waitForTimeout(1200); await dump(p, 'activate-short');
  await pw.first().fill('Sample client pass 2026'); if (await pw.count() > 1) await pw.nth(1).fill('Sample client pass 2026');
  await p.getByRole('button', { name: /create|activate|save|set|continue/i }).first().click(); await p.waitForTimeout(2500); await dump(p, 'after-activate');
  for (const u of ['/portal/sample-firm', '/portal/sample-firm/account']) { await p.goto(base + u, { waitUntil: 'networkidle' }); await p.waitForTimeout(1200); await dump(p, u.split('/').pop()); }
  const c = await p.$$eval('a[href*="/cases/"]', as => as.map(a => a.getAttribute('href'))); console.log('cases', c);
  if (c[0]) { await p.goto(base + c[0], { waitUntil: 'networkidle' }); await p.waitForTimeout(1200); await dump(p, 'case');
    await p.goto(base + c[0] + '/questions', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500); await dump(p, 'questions'); }
  await p.goto(base + '/portal/sample-firm/nope-basics', { waitUntil: 'networkidle' }); await p.waitForTimeout(800); await dump(p, 'notfound');
  await b.close();
})();
