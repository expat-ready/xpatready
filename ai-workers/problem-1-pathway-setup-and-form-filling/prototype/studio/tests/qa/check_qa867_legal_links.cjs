// QA-867 retest (qa, 13 Dec): sign-up's Terms of Service, Privacy Notice and Data Processing links each open their page
// (IR-13 routes), never "Page not found". Browser only, Sample data, US$0, live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh qa_867 4479 start --ttl 15 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa_867 4479 stop' EXIT && node studio/tests/qa/check_qa867_legal_links.cjs 4479
// Passes when fixed (3 passed); on a main before IR-13 each link lands on "Page not found".
const { chromium } = require('playwright');
(async () => { const port = process.argv[2]; const b = await chromium.launch(require("../../acceptance/lib/launch-options.cjs").chromiumOptions({ headless: true })); const ctx = await b.newContext({ viewport: { width: 1024, height: 800 } }); const p = await ctx.newPage(); let fail = 0, n = 0;
  await p.goto(`http://localhost:${port}/sign-up`, { waitUntil: 'networkidle' });
  for (const name of [/terms of service/i, /privacy/i, /data processing/i]) { n++;
    const link = p.getByRole('link', { name }).first();
    const href = await link.getAttribute('href').catch(() => null);
    if (!href) { fail++; console.log(`FAIL  sign-up has no link named ${name}`); continue; }
    const [pg] = await Promise.all([ctx.waitForEvent('page', { timeout: 3000 }).catch(() => null), link.click()]);
    const tgt = pg || p; await tgt.waitForLoadState('networkidle');
    const txt = (await tgt.locator('body').innerText()).replace(/\s+/g, ' '); const h1 = await tgt.locator('h1').first().innerText().catch(() => '');
    const ok = !/page not found/i.test(txt) && h1.length > 0; if (!ok) fail++;
    console.log(`${ok ? 'PASS' : 'FAIL'}  sign-up link ${name} href=${href} opens h1 "${h1}"`);
    if (pg) await pg.close(); else await p.goBack({ waitUntil: 'networkidle' });
  }
  await b.close(); console.log(`${n - fail} passed, ${fail} failed`); process.exit(fail ? 1 : 0); })();
