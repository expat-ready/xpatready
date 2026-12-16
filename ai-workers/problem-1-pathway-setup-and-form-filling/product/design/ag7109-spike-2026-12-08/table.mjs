// AG7109-0 spike only (not app code): opens each Paper edition through the browser worker and records the engine's answer (out/table.json).
// Env: SPIKE_PORT (default 5199), PW_ROOT (the folder holding the playwright package).
import { createRequire } from 'node:module'; import { writeFileSync } from 'node:fs'; const { chromium } = createRequire((process.env.PW_ROOT ?? '/opt/node22/lib/node_modules') + '/')('playwright');
const files = process.argv.slice(2); const b = await chromium.launch(); const rows = [];
for (const f of files) { const p = await b.newPage(); const pack = (f === 'imm5257e.pdf' || f === 'imm1295e.pdf') ? '' : '&nopack';
  await p.goto('http://localhost:' + (process.env.SPIKE_PORT ?? 5199) + '/?pdf=' + f + pack); await p.waitForFunction(() => window.spike?.ready, null, { timeout: 150000 }).catch(() => {});
  const o = await p.evaluate(() => window.spike?.open ?? { kind: 'timeout' });
  const editable = o.kind === 'opened' ? await p.$$eval('[data-som]', (els) => els.filter((e) => !e.disabled).length) : 0;
  rows.push({ f, kind: o.kind, ms: o.ms, pages: o.pages, fields: o.fields, editable, code: o.code ?? o.reason?.code, message: (o.message ?? o.reason?.message ?? o.call?.text ?? '').slice(0, 300) }); console.log(JSON.stringify(rows.at(-1))); await p.close(); }
writeFileSync('out/table.json', JSON.stringify(rows, null, 1)); await b.close();
