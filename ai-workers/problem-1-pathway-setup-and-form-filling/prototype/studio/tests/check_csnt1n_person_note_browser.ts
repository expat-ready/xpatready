// CS-NT1n (map row 76 "staff add a note to a case or a person"; BACKLOG row CS-NT1n; QA-472 as narrowed on #4345): the
// note box on the client (person) page, walked like a person in a browser, with the data checked underneath. One named
// case per line of the row, each a pass and a fail:
//   PN1 by screens, an Owner adds a note on a person: it shows in the notes and at the top of that person's Timeline with
//       author and time, stored once on the case client (fail: no note on the person before; another person has none)
//   PN2 an empty note and one over 5,000 characters are refused in words (nothing stored); 5,000 exactly is taken
//   PN3 an edit keeps the earlier version (History shows both; two rows underneath); the edit box refuses an empty save
//   PN4 a Case Officer sees no Edit on another person's note and the API answers 403 NOT_NOTE_AUTHOR; an Admin sees
//       Edit and the API takes the edit (the Case Officer keeps Edit on their own note)
//   PN5 firm B's Owner opening firm A's person page sees "No such client" and no note; the notes route answers 404
//   PN6 keyboard only (Tab to the box, type, Ctrl+Enter adds; Pin by keyboard puts it first), axe-core (WCAG 2.2 AA)
//       clean at 1024 and 1440 px, no sideways scroll
//   PN7 (review r1 I1) a note marked for the client says what is true: "Marked for the client" and that client pages show
//       notes on a case only for now, never "Client can see this" (fail: the client's case read indeed does not carry it)
// Setup is by API (opening a case makes its case client). No model call, US$0, never :4400.
//   zsh studio/tools/isolated.sh csnt1n 4461 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SAMPLE_SEED=on && trap 'zsh studio/tools/isolated.sh csnt1n 4461 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_csnt1n_person_note_browser.ts 4461 xr_studio_csnt1n [shots-dir]
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium, type Browser, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4461), DB = process.argv[3] ?? "xr_studio_csnt1n", SHOTS = process.argv[4] ?? "", BASE = `http://localhost:${PORT}`;
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const PSQL = existsSync("/opt/homebrew/opt/postgresql@18/bin/psql") ? "/opt/homebrew/opt/postgresql@18/bin/psql" : "psql";
const sql = (q: string) => execFileSync(PSQL, [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", q], { encoding: "utf8" }).trim().split("\n")[0] ?? "";
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other API checks
type Res = { status: number; body: any };
const call = async (method: string, path: string, json?: unknown, o: { token?: string; actor?: string } = {}): Promise<Res> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(o.actor ? { "x-actor": o.actor } : {}), ...(o.token ? { authorization: `Bearer ${o.token}` } : {}) }, body: json === undefined ? undefined : JSON.stringify(json) });
  const text = await r.text();
  return { status: r.status, body: text ? (() => { try { return JSON.parse(text); } catch { return text; } })() : null };
};
const signIn = async (firmKey: string, email: string) => (await call("POST", "/platform/session/local", { firmKey, email, secondStep: true })).body?.token as string;
const emailOf = (firm: string, role: string) => sql(`select s.email from platform_staff s join platform_firm f on f.id = s.firm_id join platform_role_grant g on g.staff_id = s.id and g.ended_at is null where f.key = '${firm}' and g.role = '${role}' order by s.email limit 1`);
const run = Date.now().toString(36);
const q = (s: string) => s.replace(/'/g, "''");

/** A page signed in as firm staff (the staff session the client pages read), at the given width. */
const pageAs = async (browser: Browser, token: string, width: number): Promise<{ page: Page; errors: string[]; close: () => Promise<void> }> => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } });
  await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_000_000 })); }, token);
  const page = await ctx.newPage(); const errors: string[] = []; page.on("pageerror", (e) => errors.push(String(e)));
  return { page, errors, close: () => ctx.close() };
};
const panel = (p: Page) => p.locator("[data-client-notes]");
const openClient = async (p: Page, id: string) => { await p.goto(`${BASE}/clients/${id}`); await panel(p).locator("[data-note-text], [data-notes-read-only]").first().waitFor({ timeout: 60000 }); };
const noteCard = (p: Page, text: string) => panel(p).locator("[data-note]", { hasText: text });

try {
  if (sql("select count(*) from config_release r join combination c on c.id = r.combination_id where c.combination_key = 'vv.single' and r.status = 'RELEASED'") === "0") {
    const l = await call("POST", "/demo/load", { sample: "configured" }, { actor: "user-A" });
    ok("setup: the configured checkpoint loads", l.status < 300, l.status);
  }
  const vv = sql("select id from combination where combination_key = 'vv.single'");
  const ownerEmail = "representative@sample-firm.example.com", officerEmail = "user-o@sample-firm.example.com";
  // The sample firm seeds no Admin: one is added here (a Sample fixture, its role's keys as PF-3 seeds them).
  const adminEmail = `csnt1n-admin-${run}@sample.invalid`, soloOwner = emailOf("sample-solo", "OWNER");
  sql(`with s as (insert into platform_staff (id, firm_id, email, display_name, updated_at) select gen_random_uuid(), id, '${adminEmail}', 'Sample Admin ${run}', now() from platform_firm where key = 'sample-firm' returning id, firm_id)
       insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) select gen_random_uuid(), firm_id, id, 'ADMIN', 'seed:csnt1n' from s returning 1`);
  const [tOwner, tOfficer, tAdmin, tB] = await Promise.all([signIn("sample-firm", ownerEmail), signIn("sample-firm", officerEmail), adminEmail ? signIn("sample-firm", adminEmail) : Promise.resolve(""), signIn("sample-solo", soloOwner)]);
  const openCase = async (name: string) => (await call("POST", "/runtime/cases", { combinationId: vv, reference: `CSNT1N-${run}-${randomUUID().slice(0, 4)}`, clientActor: "user-P", principal: { displayName: name }, representative: "user-R", caseOfficers: ["user-O"] }, { actor: "user-O" })).body?.id as string;
  const A1 = await openCase(`Sample Person ${run} One`), A2 = await openCase(`Sample Person ${run} Two`);
  const P = sql(`select coalesce(client_id::text, '') from runtime_case where id = '${A1}'`), P2 = sql(`select coalesce(client_id::text, '') from runtime_case where id = '${A2}'`);
  ok("setup: firm A's Owner, Case Officer and Admin and firm B's Owner sign in; two of firm A's persons (case clients)", !!tOwner && !!tOfficer && !!tAdmin && !!tB && !!P && !!P2 && P !== P2, { tOwner: !!tOwner, tOfficer: !!tOfficer, tAdmin: !!tAdmin, tB: !!tB, P, P2 });
  const stored = (client: string, text: string) => Number(sql(`select count(*) from case_note where case_client_id = '${client}' and text = '${q(text)}'`));
  const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  try {
    // ---- PN1: an Owner adds a note on a person by screens ------------------------------------------------------------
    const note1 = `Person note ${run}: prefers email, not phone`;
    ok("PN1 fail (before): no note on the person, and their Timeline does not show it", stored(P, note1) === 0);
    const o = await pageAs(browser, tOwner, 1440);
    await openClient(o.page, P);
    ok("PN1: the client page shows a Notes panel with a note box beside the Timeline", (await panel(o.page).locator("[data-note-text]").count()) === 1 && (await o.page.locator("[data-client-timeline]").count()) === 1);
    ok("PN1 fail: a person has no Mention (no case team to pick from)", (await panel(o.page).locator("[data-note-mention]").count()) === 0);
    await panel(o.page).locator("[data-note-text]").fill(note1);
    await panel(o.page).locator("[data-note-add]").click();
    await noteCard(o.page, note1).waitFor({ timeout: 30000 });
    const by = await noteCard(o.page, note1).locator("[data-note-by]").innerText();
    const ownerName = sql(`select display_name from platform_staff where email = '${ownerEmail}'`);
    ok("PN1 pass: the note shows in the person's notes with who and when", by.includes(ownerName) && /\d{4}/.test(by), { by, ownerName });
    const tl = o.page.locator("[data-client-timeline]");
    await tl.locator("[data-timeline-note]", { hasText: note1 }).waitFor({ timeout: 30000 });
    const firstLine = tl.locator("[data-timeline-line]").first();
    ok("PN1 pass: it is at the top of the person's Timeline with author and time", (await firstLine.innerText()).includes(note1) && (await firstLine.innerText()).includes(ownerName), await firstLine.innerText());
    ok("PN1 pass: stored once on the case client, internal by default, by the Owner", stored(P, note1) === 1 && sql(`select visibility || '|' || author from case_note where case_client_id = '${P}' and text = '${q(note1)}'`) === `INTERNAL|staff:${sql(`select id from platform_staff where email = '${ownerEmail}'`)}`);
    ok("PN1 fail: another person of the firm has no such note", stored(P2, note1) === 0);
    if (SHOTS) await o.page.screenshot({ path: `${SHOTS}/csnt1n-added-1440.png`, fullPage: true });

    // ---- PN2: empty and too long are refused in words ---------------------------------------------------------------
    const before = Number(sql(`select count(*) from case_note where case_client_id = '${P}'`));
    await panel(o.page).locator("[data-note-text]").fill("   ");
    await panel(o.page).locator("[data-note-add]").click();
    const emptyWords = await panel(o.page).locator("[data-note-error]").innerText().catch(() => "");
    ok("PN2 fail: an empty note is refused in words, nothing stored", emptyWords.includes("Write the note first") && Number(sql(`select count(*) from case_note where case_client_id = '${P}'`)) === before, emptyWords);
    await panel(o.page).locator("[data-note-text]").fill("x".repeat(5001));
    const longWords = await panel(o.page).locator("[data-note-error]").innerText().catch(() => "");
    ok("PN2 fail: 5,001 characters are refused in words with the count, and Add note is off", longWords.includes("5,000 characters") && longWords.includes("5,001") && await panel(o.page).locator("[data-note-add]").isDisabled(), longWords);
    const apiLong = await call("POST", `/runtime/clients/${P}/notes`, { text: "y".repeat(5001) }, { token: tOwner });
    ok("PN2 fail: the API refuses 5,001 characters too (400), nothing stored", apiLong.status === 400 && Number(sql(`select count(*) from case_note where case_client_id = '${P}'`)) === before, apiLong.status);
    const exact = `${run}-`.padEnd(5000, "z");
    await panel(o.page).locator("[data-note-text]").fill(exact);
    await panel(o.page).locator("[data-note-add]").click();
    for (let i = 0; i < 150 && stored(P, exact) === 0; i++) await o.page.waitForTimeout(200);
    ok("PN2 pass: 5,000 characters exactly are taken", stored(P, exact) === 1);

    // ---- PN3: an edit keeps the earlier version ---------------------------------------------------------------------
    const note1b = `${note1} (corrected: email only)`;
    await noteCard(o.page, note1).first().locator("[data-note-edit]").click();
    const box = panel(o.page).locator("[data-note-edit-text]");
    await box.fill("");
    ok("PN3 fail: the edit box refuses an empty save (Save is off)", await panel(o.page).locator("[data-note-save]").isDisabled());
    await box.fill(note1b);
    await panel(o.page).locator("[data-note-save]").click();
    const card = noteCard(o.page, note1b);
    await card.locator("[data-note-edited]").waitFor({ timeout: 30000 });
    await card.locator("[data-note-history]").click();
    await card.locator("[data-note-version]").nth(1).waitFor({ timeout: 30000 });
    const hist = await card.locator("[data-note-versions]").innerText();
    const noteId = sql(`select note_key from case_note where case_client_id = '${P}' and text = '${q(note1b)}'`);
    ok("PN3 pass: after an edit the note reads 'Edited' and History shows both versions, the earlier words kept", hist.includes(note1) && hist.includes(note1b) && (await card.locator("[data-note-version]").count()) === 2, hist.slice(0, 300));
    ok("PN3 pass: underneath, the earlier version is a row of its own (add-only)", !!noteId && Number(sql(`select count(*) from case_note where note_key = '${noteId}'`)) === 2 && stored(P, note1) === 1, { noteId });
    if (SHOTS) await o.page.screenshot({ path: `${SHOTS}/csnt1n-history-1440.png`, fullPage: true });
    await o.close();

    // ---- PN4: a Case Officer cannot edit another person's note; an Admin can -----------------------------------------
    const mine = `Officer note ${run}`;
    const officerAdd = await call("POST", `/runtime/clients/${P}/notes`, { text: mine }, { token: tOfficer });
    const off = await pageAs(browser, tOfficer, 1440);
    await openClient(off.page, P);
    await noteCard(off.page, note1b).waitFor({ timeout: 30000 });
    ok("PN4 fail: the Case Officer sees no Edit on the Owner's note", (await noteCard(off.page, note1b).locator("[data-note-edit]").count()) === 0);
    ok("PN4 pass: the Case Officer keeps Edit on their own note", officerAdd.status === 201 && (await noteCard(off.page, mine).locator("[data-note-edit]").count()) === 1, officerAdd.status);
    await off.close();
    const ver = Number(sql(`select max(version) from case_note where note_key = '${noteId}'`));
    const offEdit = await call("PUT", `/runtime/clients/${P}/notes/${noteId}/text`, { text: `Officer overwrote ${run}`, version: ver }, { token: tOfficer });
    ok("PN4 fail: the API refuses the Case Officer's edit of the Owner's note (403 NOT_NOTE_AUTHOR), nothing written", offEdit.status === 403 && offEdit.body?.code === "NOT_NOTE_AUTHOR" && Number(sql(`select count(*) from case_note where note_key = '${noteId}'`)) === 2, { status: offEdit.status, code: offEdit.body?.code });
    const ad = await pageAs(browser, tAdmin, 1440);
    await openClient(ad.page, P);
    await noteCard(ad.page, note1b).waitFor({ timeout: 30000 });
    ok("PN4 pass: an Admin sees Edit on the Owner's note", (await noteCard(ad.page, note1b).locator("[data-note-edit]").count()) === 1);
    await ad.close();
    const adEdit = await call("PUT", `/runtime/clients/${P}/notes/${noteId}/text`, { text: `${note1b} (admin)`, version: ver }, { token: tAdmin });
    ok("PN4 pass: the API takes the Admin's edit as a third version", adEdit.status === 200 && Number(sql(`select count(*) from case_note where note_key = '${noteId}'`)) === 3, adEdit.status);

    // ---- PN5: firm B's person page answers not found -----------------------------------------------------------------
    const b = await pageAs(browser, tB, 1440);
    await b.page.goto(`${BASE}/clients/${P}`);
    await b.page.locator("[data-no-client]").waitFor({ timeout: 60000 }).catch(() => undefined);
    const bText = await b.page.locator("body").innerText();
    ok("PN5 fail: firm B's Owner on firm A's person page sees 'No such client', no note box and none of A's notes", (await b.page.locator("[data-no-client]").count()) === 1 && (await b.page.locator("[data-client-notes]").count()) === 0 && !bText.includes(run), bText.slice(0, 200));
    await b.close();
    const bApi = await call("GET", `/runtime/clients/${P}/notes`, undefined, { token: tB }), bAdd = await call("POST", `/runtime/clients/${P}/notes`, { text: `B wrote ${run}` }, { token: tB });
    ok("PN5 fail: the notes route answers firm B 404 on read and on add, nothing stored", bApi.status === 404 && bAdd.status === 404 && stored(P, `B wrote ${run}`) === 0, [bApi.status, bAdd.status]);
    const own = await call("GET", `/runtime/clients/${P}/notes`, undefined, { token: tOwner });
    ok("PN5 pass: firm A's Owner reads the person's notes (200)", own.status === 200 && JSON.stringify(own.body).includes(note1b), own.status);

    // ---- PN6: keyboard only, axe-core, at 1024 and 1440 --------------------------------------------------------------
    for (const width of [1024, 1440]) {
      const k = await pageAs(browser, tOwner, width);
      await openClient(k.page, P);
      let reached = false;
      for (let i = 0; i < 80 && !reached; i++) { await k.page.keyboard.press("Tab"); reached = await k.page.evaluate(() => document.activeElement?.hasAttribute("data-note-text") === true); }
      ok(`PN6 ${width}px: the note box is reached by Tab`, reached);
      const kbNote = `Keyboard note ${run} ${width}`;
      await k.page.keyboard.type(kbNote);
      await k.page.keyboard.press("Control+Enter");
      await noteCard(k.page, kbNote).waitFor({ timeout: 30000 }).catch(() => undefined);
      ok(`PN6 ${width}px: Ctrl+Enter adds the note, stored once`, stored(P, kbNote) === 1);
      // Pin it by keyboard (review r1 n3): Tab from where the focus is until its Pin button, then Enter; it moves first.
      let onPin = false;
      for (let i = 0; i < 60 && !onPin; i++) { await k.page.keyboard.press("Tab"); onPin = await noteCard(k.page, kbNote).locator("[data-note-pin]").evaluate((el) => el === document.activeElement).catch(() => false); }
      ok(`PN6 ${width}px: the note's Pin is reached by Tab`, onPin);
      await k.page.keyboard.press("Enter");
      await panel(k.page).locator("[data-note][data-note-pinned]", { hasText: kbNote }).waitFor({ timeout: 30000 }).catch(() => undefined);
      ok(`PN6 ${width}px: Pin by keyboard puts the note first`, ((await panel(k.page).locator("[data-note]").first().innerText()).includes(kbNote)) && sql(`select pinned from case_note where case_client_id = '${P}' and text = '${q(kbNote)}' order by version desc limit 1`) === "t");
      const axe = await new AxeBuilder({ page: k.page }).include("[data-client-notes]").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      ok(`PN6 ${width}px: axe-core finds no WCAG 2.2 AA violation in the Notes panel`, axe.violations.length === 0, axe.violations.map((v) => `${v.id}: ${v.nodes.length}`));
      const sideways = await k.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(`PN6 fail ${width}px: no sideways scroll and no page error`, sideways <= 1 && !k.errors.length, { sideways, errors: k.errors });
      if (SHOTS) await k.page.screenshot({ path: `${SHOTS}/csnt1n-keyboard-${width}.png`, fullPage: true });
      await k.close();
    }
    // ---- PN7: a note marked for the client says what is true --------------------------------------------------------
    const marked = `Marked note ${run}`;
    const m = await pageAs(browser, tOwner, 1440);
    await openClient(m.page, P);
    await panel(m.page).locator("[data-note-for-client]").check();
    const boxWords = await panel(m.page).locator("label:has([data-note-for-client])").innerText();
    const hint = await panel(m.page).locator("[data-note-for-client-hint]").innerText().catch(() => "");
    ok("PN7 pass: the box reads 'Mark for the client' and, once ticked, says the client does not see notes on a person yet", boxWords.includes("Mark for the client") && hint.includes("does not see notes on a person yet"), { boxWords, hint });
    await panel(m.page).locator("[data-note-text]").fill(marked);
    await panel(m.page).locator("[data-note-add]").click();
    await noteCard(m.page, marked).locator("[data-note-client-pill]").waitFor({ timeout: 30000 });
    const pill = await noteCard(m.page, marked).locator("[data-note-client-pill]").innerText();
    ok("PN7 pass: the note shows 'Marked for the client', stored CLIENT_VISIBLE", pill.includes("Marked for the client") && sql(`select visibility from case_note where case_client_id = '${P}' and text = '${q(marked)}'`) === "CLIENT_VISIBLE", pill);
    ok("PN7 fail: the panel never says the client can see a note on a person", !(await panel(m.page).innerText()).includes("Client can see this"));
    // Fresh review I1: marking an existing note, its History says "Marked for the client", never "Shown to the client".
    const later = `Marked later ${run}`;
    await panel(m.page).locator("[data-note-text]").fill(later);
    await panel(m.page).locator("[data-note-add]").click();
    await noteCard(m.page, later).waitFor({ timeout: 30000 });
    await noteCard(m.page, later).locator("[data-note-visibility]").click();
    await noteCard(m.page, later).locator("[data-note-client-pill]").waitFor({ timeout: 30000 });
    await noteCard(m.page, later).locator("[data-note-history]").click();
    await noteCard(m.page, later).locator("[data-note-version]").nth(1).waitFor({ timeout: 30000 });
    const laterHist = await noteCard(m.page, later).locator("[data-note-versions]").innerText();
    ok("PN7 pass: marking an existing person's note, its History reads 'Marked for the client'", laterHist.includes("Marked for the client"), laterHist.slice(0, 200));
    ok("PN7 fail: the History never says 'Shown to the client' on a person", !laterHist.includes("Shown to the client"), laterHist.slice(0, 200));
    ok("PN7: the hint is the checkbox's description (aria-describedby)", (await panel(m.page).locator("[data-note-for-client]").getAttribute("aria-describedby")) === "note-for-client-hint");
    const clientRead = await call("GET", `/runtime/cases/${A1}`, undefined, { actor: "user-P" });
    ok("PN7 fail: and indeed the client's case read does not carry the person's note (the words match the data)", clientRead.status === 200 && !JSON.stringify(clientRead.body).includes(marked), clientRead.status);
    await m.close();
  } finally { await browser.close(); }
} catch (e) { ok("no error during the check", false, String(e)); }
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
