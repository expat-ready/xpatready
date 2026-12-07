// qa capability R1.62 (client login portal): the journey walked by screens as staff (Representative) and Client A,
// replayed headless at 400, 1024 and 1440 px, twice each. 6 Dec (b3 missing) and 7 Dec (all four PF-4ps parts merged):
// clause 1 (Home: own cases only, "Updates from <firm>", "Last update" after a staff "Tell the client" through FO-14's API)
// and clause 2 (Client B's case by URL: "We can't find that case", nothing of B). QA-903 (unknown portal path → staff
// shell) passes since #5491; QA-904 (the 409 PORTAL_STATE answer's Problem Details "status" is the account state) fails
// while open. Sample clients A and B are made by SQL (FO-4's records are not under test, P-33). Never :4400. US$0, no
// model call, live AI off.
//   zsh tools/isolated.sh qa_r162 4475 start AI_LIVE=off PLATFORM_IDENTITY=local && trap 'zsh tools/isolated.sh qa_r162 4475 stop' EXIT \
//     && curl -s -X POST localhost:4475/api/demo/load -H 'content-type: application/json' -H 'x-actor: user-A' -d '{"sample":"configured"}' \
//     && SHOTS=/tmp/r162 node tests/qa/qa_r162_walk.cjs 4475 xr_studio_qa_r162 1440 t1
const { chromium } = require('playwright'); const { execFileSync } = require('node:child_process');
const { default: AxeBuilder } = require('@axe-core/playwright');
const [PORT, DB, WIDTH, TAG] = [process.argv[2], process.argv[3], Number(process.argv[4]), process.argv[5]];
if (PORT === '4400' || DB === 'xr_studio_demo') { console.log('refused: never the demo on :4400'); process.exit(2); }
const B = `http://localhost:${PORT}`, SH = (process.env.SHOTS || require('node:os').tmpdir()) + '/';
const sql = (q) => execFileSync('psql', [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, '-XAtq', '-v', 'ON_ERROR_STOP=1', '-c', q], { encoding: 'utf8' }).trim().split('\n').filter((l) => !/^(SET|INSERT)/.test(l)).pop();
let pass = 0, fail = 0; const notes = [];
const ok = (n, c, d) => { if (c) pass++; else fail++; console.log(`${c ? 'PASS' : 'FAIL'}  [${WIDTH}] ${n}${!c && d !== undefined ? ' — ' + JSON.stringify(d).slice(0, 400) : ''}`); };
const note = (s) => { notes.push(s); console.log(`NOTE  [${WIDTH}] ${s}`); };
const t0 = Date.now(); const ms = () => Date.now() - t0;

// Sample clients (FO-4's records are not under test here, P-33): A and B, each the client of one case.
const A = sql(`select id from platform_firm where key='sample-firm'`); const [CMB, WS] = sql(`select id||'|'||workspace_id from combination order by created_at limit 1`).split('|');
sql(`insert into msg_firm (firm_id) values ('${A}') on conflict do nothing`);
let n = 900000 + (Date.now() % 90000) * 10;
const mk = (who, given) => { const email = `qa-${who}-${TAG}@example.test`;
  const p = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', '${given}', 'Sample', '${email}', 'seed:qa-r162', now()) returning id`);
  const k = sql(`insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, created_by) values (gen_random_uuid(), '${WS}', 'sample-firm', '${A}', (select coalesce(max(client_number), 9000) + 1 from case_client where firm_key = 'sample-firm'), '${given} Sample', 'PERSON', '${p}', 'seed:qa-r162') returning id`);
  const c = sql(`set session_replication_role = replica; insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, client_id, firm_key, firm_id, created_at, status) values (gen_random_uuid(), '${WS}', '${CMB}', 'user-P', 'seed:qa-r162', 'C-2026-${String(++n)}', '${k}', 'sample-firm', '${A}', now(), 'OPEN') returning id`);
  return { person: p, client: k, case: c, email, given }; };
const CA = mk('a', `Clïent Ä ${TAG}`), CB = mk('b', `Client B ${TAG}`);
const PW = 'a quiet harbour at dawn 7';

(async () => {
  const b = await chromium.launch({ channel: 'chrome' }); const errors = [];
  const ctx = async () => { const c = await b.newContext({ viewport: { width: WIDTH, height: 900 }, reducedMotion: 'reduce' }); const p = await c.newPage(); p.on('pageerror', (e) => errors.push(String(e))); return p; };
  const shot = (p, name) => p.screenshot({ path: `${SH}${WIDTH}-${name}.png`, fullPage: true });
  const axe = async (p, where) => { const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    const bad = r.violations.filter((v) => ['serious', 'critical'].includes(v.impact)); ok(`axe clean (serious/critical) — ${where}`, bad.length === 0, bad.map((v) => v.id)); };
  const noSideScroll = async (p, where) => ok(`no sideways scroll — ${where}`, await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  try {
    // ---- staff: sign in, find Client A on Clients, open the record, Portal access panel
    const st = await ctx(); await st.goto(B + '/clients');
    await st.getByLabel('Firm key').fill('sample-firm'); await st.getByLabel('Work email').fill('representative@sample-firm.example.com');
    await st.getByRole('button', { name: 'Sign in', exact: true }).last().click();
    await st.getByRole('heading', { name: 'Clients' }).first().waitFor({ timeout: 30000 });
    const search = st.getByRole('searchbox').or(st.getByLabel(/Search clients/)).first(); await search.fill(CA.given);
    const row = st.getByText(`${CA.given} Sample`).first(); await row.waitFor({ timeout: 20000 }); await row.click();
    const panel = st.locator('[data-portal-access]'); await panel.waitFor({ timeout: 60000 });
    await st.waitForFunction(() => document.querySelector('[data-portal-access]')?.getAttribute('data-portal-access') !== 'loading', null, { timeout: 15000 });
    ok('staff: the client record shows the Portal access panel, "Not invited"', /Not invited/.test(await panel.innerText()));
    await shot(st, 'staff-panel-not-invited');
    const inv = panel.getByRole('button', { name: 'Invite', exact: true });
    await inv.dblclick();   // double click: one invitation only
    await panel.getByText('Invitation sent. It works once, for 7 days.').waitFor({ timeout: 15000 });
    ok('staff: Invite → "Invitation sent…"; state "Invited, waiting for the client"', /Invited, waiting for the client/.test(await panel.innerText()));
    const invs = Number(sql(`select count(*) from platform_client_invitation i join platform_client_account a on a.id = i.account_id where a.person_id = '${CA.person}'`) || 'NaN');
    ok('staff: a double click on Invite sends one invitation (database)', invs === 1, { invs });
    await shot(st, 'staff-panel-invited'); await axe(st, 'staff client record with panel'); await noSideScroll(st, 'staff client record');

    // ---- the demo inbox (the email the client gets)
    await st.goto(`${B}/inbox?address=${encodeURIComponent(CA.email)}`);
    const link = st.getByRole('link', { name: 'Open your link' }).first(); await link.waitFor({ timeout: 20000 });
    const href = await link.getAttribute('href'); await shot(st, 'inbox');
    ok('inbox: the invitation is listed with "Open your link" to /portal/sample-firm/activate/…', /\/portal\/sample-firm\/activate\//.test(href || ''), href);

    // ---- Client A: set up
    const cl = await ctx(); const t1 = Date.now(); await cl.goto(new URL(href, B).toString());
    await cl.getByRole('heading', { name: 'Set up your portal' }).waitFor({ timeout: 20000 }); const setupMs = Date.now() - t1;
    ok(`client: Set up page opens (${setupMs} ms, STANDARDS §9 page < 2 s)`, setupMs < 2000, setupMs);
    await shot(cl, 'client-setup'); await axe(cl, 'Set up'); await noSideScroll(cl, 'Set up');
    const pwd = cl.getByLabel('Create a password'); await pwd.fill('short pass!'); await cl.getByRole('button', { name: 'Set up my portal' }).click();
    ok('client: 11 characters → "Use at least 12 characters." on the field', await cl.getByText('Use at least 12 characters.').isVisible());
    await shot(cl, 'client-setup-too-short');
    await pwd.fill(PW); await cl.getByRole('button', { name: 'Set up my portal' }).click();
    await cl.getByRole('heading', { name: /Welcome/ }).waitFor({ timeout: 20000 });
    const land = await cl.locator('main, body').first().innerText();
    ok('client: after set up, lands signed in with their name (non-English letters kept)', land.includes(`Welcome, ${CA.given}`), land.slice(0, 200));
    ok('client: the activation token is not in the address bar', !/activate/.test(cl.url()), cl.url());
    await shot(cl, 'client-landing'); await axe(cl, 'signed-in landing'); await noSideScroll(cl, 'signed-in landing');
    // R1.62 clause 1, part 1: Home shows the client's own case (and not B's), and no "Last update" before any update
    const caseNo = (id) => sql(`select case_number from runtime_case where id = '${id}'`);
    const [noA, noB] = [caseNo(CA.case), caseNo(CB.case)];
    await cl.locator('[data-portal-cases]:not([data-portal-cases="loading"])').waitFor({ timeout: 20000 });
    ok('clause 1: Home lists the client\'s own case and not Client B\'s', (await cl.locator(`[data-portal-case="${noA}"]`).count()) === 1 && !land.includes(noB) && !(await cl.locator('body').innerText()).includes(noB));
    ok('clause 1: before any update, "No updates from <firm> yet." and no "Last update"', (await cl.locator('[data-portal-no-updates]').count()) === 1 && (await cl.locator('[data-portal-last-update]').count()) === 0);
    // back after set up: the used link must not draw a form
    await cl.goBack(); await cl.waitForTimeout(1500);
    const back = await cl.locator('body').innerText();
    ok('client: Back after set up does not draw a second Set up form', !/Set up my portal/.test(back) || /no longer works/.test(back), back.slice(0, 160));
    await cl.goto(`${B}/portal/sample-firm`); await cl.getByRole('heading', { name: /Welcome/ }).waitFor({ timeout: 20000 });
    await cl.reload(); await cl.getByRole('heading', { name: /Welcome/ }).waitFor({ timeout: 20000 });
    ok('client: reload keeps the session (landing again)', true);
    // the data underneath
    const acct = sql(`select status from platform_client_account where person_id = '${CA.person}'`);
    ok('data: the account is ACTIVE after set up', acct === 'ACTIVE', acct);
    const tok = await cl.evaluate(() => { for (const k of Object.keys(sessionStorage)) if (/portal/.test(k)) { try { return JSON.parse(sessionStorage.getItem(k)).token; } catch { /* */ } } return null; });
    const api = async (path, t) => { const r = await fetch(`${B}/api${path}`, { headers: t ? { authorization: `Bearer ${t}` } : {} }); let j = null; try { j = await r.json(); } catch { /* */ } return { status: r.status, body: j }; };
    const own = await api(`/portal/cases/${CA.case}`, tok), other = await api(`/portal/cases/${CB.case}`, tok), rnd = await api(`/portal/cases/00000000-0000-4000-8000-000000000000`, tok);
    ok('API: Client A reads their own case (200)', own.status === 200, own.status);
    ok('API (clause 2 underneath): Client B\'s case for Client A → the same 404 as a random id, nothing of B\'s', other.status === 404 && rnd.status === 404 && !JSON.stringify(other.body).includes(CB.given) && other.body?.title === rnd.body?.title, { o: other.status, r: rnd.status });
    const stream = await api('/portal/stream', tok);
    ok('API: GET /portal/stream for Client A answers 200 with lastUpdate field', stream.status === 200 && stream.body && 'lastUpdate' in stream.body, { s: stream.status, k: stream.body && Object.keys(stream.body) });
    // clause 1, part 2: staff "Tell the client" (FO-14's API; the staff box is not in this row) → Home's "Last update"
    const t2tok = (await (await fetch(`${B}/api/platform/session/local`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ firmKey: 'sample-firm', actorId: 'user-T', secondStep: true }) })).json()).token;
    const told = await fetch(`${B}/api/front-office/people/${CA.person}/updates`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${t2tok}`, 'idempotency-key': `qa-r162-${TAG}` }, body: JSON.stringify({ text: 'Ihr Brief ist angekommen — your letter arrived ✓' }) });
    const toldBody = await told.json().catch(() => null);
    for (let i = 0; i < 60 && sql(`select o.state from fo_client_update u join msg_outbox o on o.id = u.outbox_id where u.id = '${toldBody?.id}'`) !== 'DELIVERED'; i++) await new Promise((r) => setTimeout(r, 1000));
    await cl.goto(`${B}/portal/sample-firm`); await cl.locator('[data-portal-stream]:not([data-portal-stream="loading"])').waitFor({ timeout: 20000 });
    const last = await cl.locator('[data-portal-last-update]').innerText().catch(() => '');
    ok('clause 1: after "Tell the client", Home shows the update first (non-English kept) and "Last update: <today>"', told.status === 201 && (await cl.locator('[data-update-text]').first().innerText()) === 'Ihr Brief ist angekommen — your letter arrived ✓' && /^Last update: \d{1,2} [A-Z][a-z]{2} \d{4}$/.test(last), { s: told.status, last });
    await shot(cl, 'client-home-last-update'); await axe(cl, 'Home with an update'); await noSideScroll(cl, 'Home with an update');
    // own case opens from Home by a click
    await cl.locator(`[data-portal-case="${noA}"]`).click(); await cl.locator('[data-portal-case-page]').waitFor({ timeout: 20000 });
    ok('client: their own case opens from Home (Case page with its number)', (await cl.locator('[data-portal-case-page] [data-case-number]').innerText()) === noA);
    await shot(cl, 'client-case-page'); await axe(cl, 'Case page'); await noSideScroll(cl, 'Case page');
    // clause 2 as a person: Client B's case by URL
    await cl.goto(`${B}/portal/sample-firm/cases/${CB.case}`); await cl.getByRole('heading', { name: "We can't find that case" }).waitFor({ timeout: 20000 }).catch(() => {});
    const bPage = await cl.locator('body').innerText(); await shot(cl, 'client-b-case-by-url');
    ok('clause 2: Client B\'s case by URL → "We can\'t find that case", none of B\'s number, name or id, no staff shell', /We can't find that case/.test(bPage) && !bPage.includes(noB) && !bPage.includes(CB.given) && !bPage.includes(CB.case) && !/Acting as/.test(bPage), bPage.slice(0, 200));
    // QA-903: an unknown path under the portal draws the portal's own not-found, never the staff shell
    await cl.goto(`${B}/portal/sample-firm/no-such-page`); await cl.waitForTimeout(2500); const unk = await cl.locator('body').innerText(); await shot(cl, 'client-unknown-portal-path');
    ok('QA-903: an unknown /portal/<firm>/… path stays in the portal frame (no staff shell, no "Acting as", no configuration menu)', !/Acting as|Program structure|Review and release/.test(unk), unk.replace(/\s+/g, ' ').slice(0, 160));
    // ---- wrong plane by URL: the client on a staff page
    await cl.goto(`${B}/clients`); await cl.waitForTimeout(2500);
    const staffPage = await cl.locator('body').innerText();
    ok('client on a staff URL (/clients) sees the staff sign-in, no client list', /Sign in to your firm/.test(staffPage) && !staffPage.includes(CA.given), staffPage.slice(0, 120));
    // QA-904: a refused Invite (already invited) answers RFC 9457 Problem Details whose "status" is the HTTP status
    const stTok = (await (await fetch(`${B}/api/platform/session/local`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ firmKey: 'sample-firm', actorId: 'user-T', secondStep: true }) })).json()).token;   // another staff member: a second sign-in of user-R would end the walk's staff session
    const again = await fetch(`${B}/api/platform/clients/${CA.person}/portal/invite`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${stTok}` }, body: '{}' }); const aj = await again.json();
    ok('QA-904: Invite on an active client → 409 whose Problem Details "status" is 409 (the state in its own member)', again.status === 409 && aj.status === 409, { http: again.status, status: aj.status, code: aj.code });
    // ---- staff pauses access; the client's next page says so
    await st.goto(`${B}/clients/${CA.client}`); await panel.waitFor({ timeout: 60000 });
    await st.waitForFunction(() => document.querySelector('[data-portal-access]')?.getAttribute('data-portal-access') === 'ACTIVE' || /Active/.test(document.querySelector('[data-portal-access]')?.textContent || ''), null, { timeout: 15000 });
    await panel.getByRole('button', { name: 'Suspend' }).click(); const dlg = st.getByRole('dialog', { name: 'Suspend portal access' }); await dlg.waitFor();
    await dlg.getByRole('textbox').first().fill('Paused while we check a document — qa'); await dlg.getByRole('button', { name: /Suspend/ }).last().click();
    await panel.getByText('Access paused. The client\'s sessions have ended.').waitFor({ timeout: 15000 });
    ok('staff: Suspend with a reason → "Access paused…"', true); await shot(st, 'staff-panel-paused');
    await cl.goto(`${B}/portal/sample-firm`); await cl.waitForTimeout(2500); const paused = await cl.locator('body').innerText(); await shot(cl, 'client-paused');
    ok('client: after the pause the portal says access is paused / sign in again, nothing else', /paused|Please sign in again/i.test(paused) && !/Welcome,/.test(paused), paused.slice(0, 200));
    await cl.goto(`${B}/portal/sample-firm/sign-in`); await cl.waitForTimeout(2000);
    note(`client: opening Sign in while paused (session kept) draws: ${JSON.stringify((await cl.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 120))}`);
    if (await cl.getByRole('button', { name: 'Sign out' }).count()) { await cl.getByRole('button', { name: 'Sign out' }).click(); await cl.getByRole('heading', { name: 'Sign in to your portal' }).waitFor({ timeout: 20000 }); }
    ok('client: Sign out from the Paused page leads to Sign in', await cl.getByLabel('Email').isVisible());
    await cl.getByLabel('Email').fill(CA.email); await cl.getByLabel('Password', { exact: true }).fill(PW); await cl.getByRole('button', { name: 'Sign in', exact: true }).click(); await cl.waitForTimeout(2500);
    const pausedSignIn = await cl.locator('body').innerText(); await shot(cl, 'client-paused-sign-in');
    ok('client: signing in while paused → "Your access is paused" in plain words', /paused/i.test(pausedSignIn), pausedSignIn.slice(0, 200));
    // ---- restore; the client signs in with the password they set
    await panel.getByRole('button', { name: 'Restore' }).click(); await panel.getByText('Access restored. The client signs in again.').waitFor({ timeout: 15000 });
    await cl.goto(`${B}/portal/sample-firm/sign-in`); await cl.getByLabel('Email').fill(CA.email); await cl.getByLabel('Password', { exact: true }).fill('wrong password here');
    await cl.getByRole('button', { name: 'Sign in', exact: true }).click(); await cl.waitForTimeout(1500);
    const wrong = await cl.locator('body').innerText();
    ok('client: a wrong password is refused in plain words and the password field is cleared', !/Welcome,/.test(wrong) && (await cl.getByLabel('Password', { exact: true }).inputValue()) === '', wrong.slice(0, 200));
    await cl.getByLabel('Password', { exact: true }).fill(PW); const t2 = Date.now(); await cl.getByRole('button', { name: 'Sign in', exact: true }).click();
    await cl.getByRole('heading', { name: /Welcome/ }).waitFor({ timeout: 20000 }); const signMs = Date.now() - t2;
    ok(`client: after Restore, signs in with their password and lands (${signMs} ms)`, signMs < 2000, signMs);
    // keyboard only: sign out and sign in again
    const so = cl.getByRole('button', { name: 'Sign out' }); await so.focus(); await cl.keyboard.press('Enter');
    await cl.getByRole('heading', { name: 'Sign in to your portal' }).waitFor({ timeout: 20000 });
    await cl.getByLabel('Email').focus(); await cl.keyboard.type(CA.email); await cl.keyboard.press('Tab'); await cl.keyboard.type(PW); await cl.keyboard.press('Enter');
    await cl.getByRole('heading', { name: /Welcome/ }).waitFor({ timeout: 20000 });
    ok('client: keyboard only — Sign out, then Email, Tab, password, Enter signs in', true);
    // the next step: what can the client do from here? (b3: Home links to the pages other modules own)
    const links = await cl.getByRole('main').getByRole('link').count().catch(() => 0);
    note(`client: the landing offers ${links} link(s) in the main area — the next step (questionnaire, documents, case) is not reachable from it`);
    ok('no page error in any walk', errors.length === 0, errors.slice(0, 3));
  } catch (e) { ok('walk completed without a stuck step', false, String(e).slice(0, 400)); }
  console.log(`\n${pass} passed, ${fail} failed (${ms()} ms)`); await b.close(); process.exit(0);
})();
