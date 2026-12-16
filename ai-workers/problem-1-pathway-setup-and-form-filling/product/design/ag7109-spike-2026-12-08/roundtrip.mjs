// AG7109-0 spike only (not app code): the round trip in headless Chromium. Opens <pdf>, edits 3 boxes, presses Check form,
// saves, re-opens the saved copy in a fresh page. Writes out/<tag>-*.png and out/<tag>-result.json; exit 0 when the 3 edits survive.
// Env: SPIKE_PORT (default 5199), PW_ROOT (the folder holding the playwright package).
import { createRequire } from 'node:module'; import { writeFileSync } from 'node:fs'; const { chromium } = createRequire((process.env.PW_ROOT ?? '/opt/node22/lib/node_modules') + '/')('playwright');
const pdf = process.argv[2] ?? 'form.pdf'; const tag = process.argv[3] ?? 'run';
const EDITS = [
  ['xfa[0].form[0].form1[0].Page1[0].PersonalDetails[0].PlaceBirthCity[0]', 'MUMBAI'],
  ['xfa[0].form[0].form1[0].Page2[0].MaritalStatus[0].SectionA[0].Passport[0].PassportNum[0].PassportNum[0]', 'Z7654322'],
  ['xfa[0].form[0].form1[0].Page1[0].MaritalStatus[0].SectionA[0].GivenName[0]', 'FATHERB'],
];
const b = await chromium.launch(); const ctx = await b.newContext({ acceptDownloads: true, viewport: { width: 1000, height: 900 } }); const p = await ctx.newPage();
const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
await p.goto('http://localhost:' + (process.env.SPIKE_PORT ?? 5199) + '/?pdf=' + pdf); await p.waitForFunction(() => window.spike?.ready, null, { timeout: 120000 });
const open = await p.evaluate(() => window.spike.open);
for (const [som, v] of EDITS) { const el = p.locator('[data-som="' + som + '"]'); await el.fill(v); await el.press('Tab'); await p.waitForFunction(() => /saved \(autosave/.test(document.getElementById('status').textContent) || /refused/.test(document.getElementById('status').textContent), null, { timeout: 60000 }); }
await p.locator('[data-som="' + EDITS[0][0] + '"]').scrollIntoViewIfNeeded(); await p.screenshot({ path: 'out/' + tag + '-1-edited.png' });
await p.click('#check'); await p.waitForFunction(() => /^Check form/.test(document.getElementById('status').textContent), null, { timeout: 60000 });
const check = await p.evaluate(() => ({ status: document.getElementById('status').textContent, validation: window.spike.check.validation, messages: window.spike.check.messages }));
await p.screenshot({ path: 'out/' + tag + '-2-checked.png' });
const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.click('#save')]);
await dl.saveAs('out/' + tag + '-edited.pdf');
const save = await p.evaluate(() => window.spike.download); const edits = await p.evaluate(() => window.spike.edits);
// re-open the saved copy in a fresh page through the engine
const p2 = await ctx.newPage(); await p2.goto('http://localhost:' + (process.env.SPIKE_PORT ?? 5199) + '/'); 
writeFileSync('public/' + tag + '-edited.pdf', (await import('node:fs')).readFileSync('out/' + tag + '-edited.pdf'));
await p2.goto('http://localhost:' + (process.env.SPIKE_PORT ?? 5199) + '/?pdf=' + tag + '-edited.pdf'); await p2.waitForFunction(() => window.spike?.ready, null, { timeout: 120000 });
const reopened = {}; for (const [som] of EDITS) reopened[som] = await p2.locator('[data-som="' + som + '"]').inputValue();
await p2.locator('[data-som="' + EDITS[0][0] + '"]').scrollIntoViewIfNeeded(); await p2.screenshot({ path: 'out/' + tag + '-3-reopened.png' });
const result = { pdf, open, edits, check, save, reopened, reopenedIntact: EDITS.every(([s, v]) => reopened[s] === v), errs };
writeFileSync('out/' + tag + '-result.json', JSON.stringify(result, null, 1)); console.log(JSON.stringify(result).slice(0, 2500));
await b.close(); process.exit(result.reopenedIntact && save.kind === 'downloaded' ? 0 : 1);
