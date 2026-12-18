const { chromium } = require('playwright');
const base = 'http://localhost:4471';
const say = (...a) => console.log(...a);
(async () => {
  const b = await chromium.launch(require(require('path').join(__dirname, '../../../acceptance/lib/launch-options.cjs')).launchOptions({ headless: true })); const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage();
  await p.goto(base + '/home', { waitUntil: 'networkidle' });
  await p.locator('input').nth(2).fill('sample-firm'); await p.locator('input[type=email]').fill('representative@sample-firm.example.com');
  await p.getByRole('button', { name: 'Sign in', exact: true }).click(); await p.waitForTimeout(2500);
  // 4. unsaved changes: Licence and Firm profile, type then click menu
  for (const u of ['/account/licence', '/platform/firm-profile', '/front-office/settings/web-form', '/platform/security', '/account/availability']) {
    await p.goto(base + u, { waitUntil: 'networkidle' }); await p.waitForTimeout(800);
    const ed = p.getByRole('button', { name: /^edit/i }).first(); if (await ed.count()) { await ed.click(); await p.waitForTimeout(600); }
    const inp = p.locator('main input[type=text]:not([readonly]):not([disabled]), main textarea, main input[type=email]:not([readonly]), [role=dialog] input[type=text]').first();
    if (!(await inp.count())) { say('UNSAVED', u, 'no text field'); continue; }
    await inp.fill('Basics audit change 123'); let dlg = null; p.once('dialog', d => { dlg = d.message() || d.type(); d.dismiss(); });
    await p.locator('header a').first().click(); await p.waitForTimeout(1200);
    const inPage = await p.locator('[role=dialog], [role=alertdialog]').count();
    say('UNSAVED', u, '-> now', p.url().replace(base, ''), 'browser dialog:', dlg, 'in-page dialog:', inPage);
    await p.screenshot({ path: `shots/firm-unsaved${u.replace(/\//g, '-')}-1440.png` });
    if (inPage) { await p.keyboard.press('Escape'); }
  }
    // 5. delete confirm and undo
  for (const [u, name] of [['/front-office/settings/booking-types', /^Delete/], ['/account/availability', /Remove hours/], ['/front-office/settings/web-form', /Remove site/]]) {
    await p.goto(base + u, { waitUntil: 'networkidle' }); await p.waitForTimeout(800);
    const btn = p.getByRole('button', { name }).first(); if (!(await btn.count())) { say('DEL', u, 'no button'); continue; }
    await btn.click(); await p.waitForTimeout(1000);
    const dlg = await p.locator('[role=dialog], [role=alertdialog]').count();
    say('DEL', u, 'confirm dialog:', dlg, 'undo:', await p.getByRole('button', { name: /undo/i }).count(), '::', (await p.evaluate(() => (document.querySelector('[role=dialog],[role=alertdialog]') || document.querySelector('main')).innerText.replace(/\s+/g, ' ').slice(0, 200))));
    await p.screenshot({ path: `shots/firm-delete${u.replace(/\//g, '-')}-1440.png` }); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  }
  await b.close();
})();
