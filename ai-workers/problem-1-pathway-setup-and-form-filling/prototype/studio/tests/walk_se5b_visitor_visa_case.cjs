// SE-5b walk (Done when 2, on screen at 1440 px): a firm's signed-in staff member (sample-firm's Owner) opens a Visitor visa
// case for a family on screen, on a copy where the Visitor visa was loaded by the program step (Demo.loadProgramOnly).
// Run on a LOCAL isolated copy (tools/isolated.sh), because the sign-in page there is the local session: the staging-like
// test copy (PLATFORM_ENVIRONMENT=test, Cognito) has no browser sign-in without the real pools, so the same journey is
// proved there by its API calls in tests/check_se5b_staging_visitor_visa.ts line 8. Screenshots go to var/walk-se5b
// (git-ignored). The lead row and the service on the program are test setup (as j_62.ts); the rest is the screens' own.
//   BASE=http://127.0.0.1:<port> DBURL=postgresql://xr_studio@127.0.0.1:54329/<db> node tests/walk_se5b_visitor_visa_case.cjs
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const B = process.env.BASE || 'http://127.0.0.1:4611', DB = process.env.DBURL || 'postgresql://xr_studio@127.0.0.1:54329/xr_studio_se5b';
const OUT = process.env.OUT || require('node:path').join(__dirname, '..', 'var', 'walk-se5b');
require('node:fs').mkdirSync(OUT, { recursive: true });
const sql = (q) => execFileSync('psql', [DB, '-v', 'ON_ERROR_STOP=1', '-q', '-Atc', q], { encoding: 'utf8' }).trim();
const api = async (tok, m, path, body) => { const r = await fetch(`${B}/api${path}`, { method: m, headers: { 'content-type': 'application/json', ...(tok ? { authorization: `Bearer ${tok}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) }); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {} return { status: r.status, body: j, text: t }; };
const shot = (p, n) => p.screenshot({ path: `${OUT}/${n}.png`, fullPage: false });
(async () => {
  const tok = (await api(null, 'POST', '/platform/session/local', { firmKey: 'sample-firm', actorId: 'user-R', secondStep: true })).body.token;
  const A = sql(`select id from platform_firm where key = 'sample-firm'`);
  const VV = sql(`select id from combination where combination_key = 'vv.single'`);
  const R = sql(`select id from platform_staff where actor_id = 'user-R'`);
  const service = sql(`select id from fo_service where firm_id = '${A}' and combination_id = '${VV}'`) || sql(`insert into fo_service (firm_id, label, combination_id, sort_order, created_by) values ('${A}', 'Visitor visa (Sample service)', '${VV}', 900, 'seed:se5b-walk') returning id`);
  const run = Date.now().toString(36);
  const p0 = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Morgan', 'Sample', 'se5b.morgan.${run}@example.org', 'seed:se5b-walk', now()) returning id`);
  const lead = sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, interested_in_service_id, created_by, updated_at) values (gen_random_uuid(), '${A}', '${p0}', 'MANUAL', 'Phone call', '${R}', '${service}', 'seed:se5b-walk', now()) returning id`);
  const prospectId = (await api(tok, 'POST', `/front-office/leads/${lead}/engage`)).body?.id;
  const cc = await api(tok, 'POST', '/front-office/conflict-checks', { prospectId, requestId: crypto.randomUUID(), result: 'NO_CONFLICT' });
  const cv = await api(tok, 'POST', `/front-office/prospects/${prospectId}/convert`, {});
  console.log('setup', cc.status, cv.status);
  let client = ''; for (let i = 0; i < 40 && !client; i++) { client = sql(`select id from case_client where prospect_id = '${prospectId}'`); if (!client) await new Promise((r) => setTimeout(r, 500)); }
  console.log('client', client);
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript((t) => sessionStorage.setItem('xr-staff-session', JSON.stringify({ token: t, expiresAt: Date.now() + 3600000 })), tok);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`${B}/clients/${client}`); await p.locator('[data-client-page]').waitFor({ timeout: 60000 });
  await p.locator('[data-offer-card]').waitFor({ timeout: 30000 }); await p.waitForTimeout(800);
  await shot(p, '04-client-offer');
  console.log('OFFER:', (await p.locator('[data-offer-card]').innerText()).slice(0, 1200));
  await p.locator('[data-open-case]').click();
  let caseId = ''; for (let i = 0; i < 60 && !caseId; i++) { caseId = sql(`select id from runtime_case where client_id = '${client}'`); if (!caseId) await new Promise((r) => setTimeout(r, 500)); }
  await p.waitForURL(/\/cases\//, { timeout: 30000 }).catch(() => undefined); await p.waitForLoadState('networkidle'); await p.waitForTimeout(1500);
  console.log('case', caseId, p.url());
  await shot(p, '05-case-opened');
  await p.getByRole('button', { name: 'Add spouse or partner (travelling)' }).click(); await p.waitForTimeout(800);
  await shot(p, '06-add-spouse');
  await p.getByRole('dialog').getByLabel('Name').fill('Riley Sample'); await p.getByRole('dialog').getByRole('button', { name: 'Add' }).click();
  await p.getByRole('dialog').waitFor({ state: 'detached', timeout: 20000 }); await p.waitForTimeout(800);
  await p.getByRole('button', { name: 'Add child (travelling)' }).click(); await p.waitForTimeout(500);
  await p.getByRole('dialog').getByLabel('Name').fill('Jamie Sample'); await p.getByRole('dialog').getByRole('button', { name: 'Add' }).click();
  await p.getByRole('dialog').waitFor({ state: 'detached', timeout: 20000 }); await p.waitForTimeout(1200);
  await p.locator('text=People and filings').first().scrollIntoViewIfNeeded(); await shot(p, '07-family-added');
  const people = sql(`select string_agg(role, ',' order by role) from case_participant where case_id = '${caseId}'`);
  console.log('PARTICIPANTS:', people);
  const forms = p.locator('[data-case-section="forms"]'); await forms.scrollIntoViewIfNeeded(); await p.waitForTimeout(2500); await forms.scrollIntoViewIfNeeded();
  await shot(p, '08-forms');
  const formsText = await forms.innerText(); console.log('FORMS:', formsText.slice(0, 2000));
  await p.goto(`${B}/cases/${caseId}#agent-view`); await p.locator('[data-agent-view-h]').waitFor({ timeout: 30000 });
  const av = p.locator('#agent-view'); await av.scrollIntoViewIfNeeded(); await p.waitForTimeout(3000); await av.scrollIntoViewIfNeeded();
  await shot(p, '09-questions');
  const qText = await av.innerText(); console.log('QUESTIONS:', qText.slice(0, 1800));
  console.log('RESULT', JSON.stringify({ case: caseId, people, forms: (formsText.match(/IMM \d{4}( SCH1)?/g) || []).filter((v, i, x) => x.indexOf(v) === i), questionsShown: /\?/.test(qText) }));
  console.log('errors', errs);
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
