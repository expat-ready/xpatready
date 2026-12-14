// PF-26s (R1.34; product/screens/PF-26s/concept-addendum.md §6 and §8; AG-2-93; SA-11-36, SA-11-40; journey j_34 steps 2-5):
// "More › Export personal data" on the lead, prospect and client headers, walked in a browser on an isolated copy (its own database
// and port, never :4400), with the API read underneath. Each rule has a pass and a fail:
//   R0  the screen's rules in Node (rules.ts): offer by the server's answer, the line by state (stale QUEUED included),
//       polling, the trimmed required Why, Send refusals by code, Download outcomes, the possible-match words;
//   T1  STUBBED (no route registers fake exporters on a running server, §8.2): allowed 200 → "More › Export personal data";
//       an empty or blank Why → "This is required." and no request; an API field message shows on the field; 503
//       NOT_STARTED → "Export failed" + "Try again"; Send → "Preparing export…" in the dialog and on the line;
//   T2  "Not available yet": allowed 503 NOT_AVAILABLE_YET (the real answer while a module has no exporter; stubbed once
//       every exporter is on main, as since the exporters merged) opens it with the API's words and no Why field; on the
//       prospect page too; Send's 503 lands there (stubbed);
//   T3  seeded platform_person_export rows (a fresh person each, rows cannot be deleted): QUEUED → "Preparing export…",
//       QUEUED past 30 min → "Export failed" + "Try again", READY → "Download (expires …)" (no stored file: the click answers
//       FILE_MISMATCH and the line says "Could not download…"; a 410, stubbed, turns it into "This download has expired"),
//       FAILED → "Export failed", EXPIRED → "This download has expired" + "Request again"; fail: another user's export of
//       the person is not shown;
//   T4  the no-key user (Case Officer, the API's 403) sees no "More"; fail: the Owner on the same lead does;
//   T6  real, end to end (the gate open on main): the Owner asks with a reason, the line says "Preparing export…", polling
//       turns it into "Download (expires …)", the click saves the real file (its name and JSON), one audit line each;
//       fail: before asking, the person's export list is empty and no file is offered;
//   T7  break round 1: M1 a QUEUED export crossing 30 min while the page is open turns into "Export failed" (fail: before
//       the limit it is still Preparing); m1 Cancel while Send is waiting keeps the dialog closed when the answer comes
//       (fail: without Cancel it opens on Preparing); m3 a 401 on Download ends the session (fail: a 500 does not);
//   T8  PF-26s part 2: the client record (/clients/:id) carries the same More › Export personal data for the client's
//       person: the Owner asks (empty Why refused), downloads the real file holding this client's case-side part; fail: the
//       Case Officer sees no "More" there;
//   T5  keyboard only (Enter opens, arrows move, Enter picks, Esc closes, focus back on "More"), axe-core (WCAG 2.2 A/AA)
//       0 serious with the menu, the dialog and the line, 375/1024/1440 px with no sideways scroll; no page error.
// Sample firms only. US$0, no model call; live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh pf26s 4501 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SAMPLE_SEED=on && tsx studio/tests/check_pf26s_export_browser.ts 4501 xr_studio_pf26s
// (the form run-suites.sh reads; by hand, stop it after: isolated.sh pf26s 4501 stop)
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { chromium, type Page, type Route } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import { downloadOutcomeOf, DOWNLOAD_FAILED, fileNameOf, lineOf, offerOf, polls, possibleMatchWords, reasonProblem, refusalOf, STALE_MS } from "../web/src/modules/front-office/person-export/rules.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4501), DBNAME = process.argv[3] ?? "xr_studio_pf26s";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown): Promise<{ status: number; body: any }> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const x = await r.text(); let b: unknown = x; try { b = JSON.parse(x); } catch { /* text */ } return { status: r.status, body: b };
};
const run = Date.now().toString(36);

// ------------------------------------------------------------------------------------------------ R0: rules (Node)
{
  const now = Date.parse("2026-12-05T10:00:00Z"), v = (state: string, ageMin = 1, id = "e1") => ({ id, personId: "p", state, createdAt: new Date(now - ageMin * 60_000).toISOString(), expiresAt: state === "READY" ? "2026-12-12T10:00:00Z" : null });
  ok("R0 §3 pass: 200 offers the action; 503 NOT_AVAILABLE_YET shows it too (its dialog says Not available yet)", offerOf({ status: 200 }) === "offered" && offerOf({ status: 503, code: "NOT_AVAILABLE_YET" }) === "unavailable");
  ok("R0 §3 fail: 403, 404, another 503, a 500, loading or a network error hide it", ["hidden"].includes(offerOf({ status: 403 })) && offerOf({ status: 404 }) === "hidden" && offerOf({ status: 503, code: "X" }) === "hidden" && offerOf({ status: 500 }) === "hidden" && offerOf(null) === "hidden");
  ok("R0 §4 pass: QUEUED → Preparing; READY → Download with its expiry; FAILED → Export failed; EXPIRED → expired",
    lineOf(v("QUEUED"), now)?.kind === "preparing" && JSON.stringify(lineOf(v("READY"), now)) === JSON.stringify({ kind: "ready", id: "e1", expiresAt: "2026-12-12T10:00:00Z" }) && lineOf(v("FAILED"), now)?.kind === "failed" && lineOf(v("EXPIRED"), now)?.kind === "expired" && lineOf(undefined, now) === null);
  ok("R0 §8.9 fail: a QUEUED export older than 30 min reads Export failed (one minute under still Preparing); a READY one whose download answered 410 reads expired",
    lineOf(v("QUEUED", STALE_MS / 60_000 + 1), now)?.kind === "failed" && lineOf(v("QUEUED", STALE_MS / 60_000 - 1), now)?.kind === "preparing" && lineOf(v("READY"), now, new Set(["e1"]))?.kind === "expired" && lineOf(v("READY"), now, new Set(["e2"]))?.kind === "ready");
  ok("R0 §8.9 polling pass: only while Preparing and the tab shows; fail: a hidden tab or a finished export does not poll",
    polls({ kind: "preparing" }, true) && !polls({ kind: "preparing" }, false) && !polls({ kind: "ready", id: "e", expiresAt: null }, true) && !polls(null, true));
  ok("R0 §8.10 pass: a Why with words is sent; fail: empty or only spaces → \"This is required.\"", reasonProblem(" the person asked ") === null && reasonProblem("") === "This is required." && reasonProblem("   ") === "This is required.");
  ok("R0 §8.3 pass: 503 NOT_AVAILABLE_YET → Not available yet; NOT_STARTED → Export failed; another 503 → its title; fields.reason → on the field",
    refusalOf(503, { code: "NOT_AVAILABLE_YET" }).to === "unavailable" && refusalOf(503, { code: "NOT_STARTED" }).to === "failed" && JSON.stringify(refusalOf(503, { title: "Busy" })) === JSON.stringify({ to: "notice", text: "Busy" })
      && JSON.stringify(refusalOf(400, { title: "Check the form", fields: { reason: "Say why in words." } })) === JSON.stringify({ to: "field", text: "Say why in words." }));
  ok("R0 §8.3 fail: a refusal with no field message is never put on the field (its words show in the dialog)", refusalOf(409, { title: "Too many merged records", detail: "Ask us for help." }).to === "notice" && refusalOf(400, {}).to === "notice");
  ok("R0 §8.1 pass: 200 saves the file (its own name), 410 → expired, 409 → the API's title",
    downloadOutcomeOf(200).to === "save" && downloadOutcomeOf(410).to === "expired" && JSON.stringify(downloadOutcomeOf(409, { title: "Not ready yet" })) === JSON.stringify({ to: "error", text: "Not ready yet" }) && fileNameOf('attachment; filename="person-export-x.json"') === "person-export-x.json");
  ok("R0 §8.1 fail: FILE_MISMATCH 500, a 404 or no answer → one plain sentence, never a file", [downloadOutcomeOf(500, { title: "Not available" }), downloadOutcomeOf(404), downloadOutcomeOf(null)].every((o) => o.to === "error" && o.text === DOWNLOAD_FAILED) && fileNameOf(null) === "person-export.json");
  ok("R0 §8.11: the possible-match line then where that record is exported from", possibleMatchWords("Possible match: Ana Sample (L-0003)") === "Possible match: Ana Sample (L-0003). That record is exported from its own lead.");
}

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
try {
  const staff = (actor: string) => { const [id, email] = sql(`select id || '|' || email from platform_staff where actor_id = '${actor}'`).split("|"); return { id, email }; };
  const R = staff("user-R"), T = staff("user-T"), O = staff("user-O");
  const signIn = async (email: string) => (await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", email, secondStep: true })).body?.token as string;
  const [tR, tO] = [await signIn(R.email), await signIn(O.email)];
  const firm = sql(`select firm_id from platform_staff where actor_id = 'user-R'`);
  const newLead = async (given: string) => {
    const l = await api(tR, "POST", "/front-office/leads", { requestId: randomUUID(), source: "Phone call", givenNames: `${given}${run}`, familyName: "Sample", email: `${given.toLowerCase()}.${run}@example.org`, confirmedNew: true });
    return { id: l.body?.id as string, person: sql(`select person_id from fo_lead where id = '${l.body?.id}'`), name: `${given}${run} Sample` };
  };
  const seed = (person: string, by: string, state: string, ageMin: number) => {
    const id = randomUUID(), done = state !== "QUEUED";
    sql(`insert into platform_person_export (id, firm_id, person_id, requested_by, reason, state, records, file_key, sha256, size_bytes, expires_at, failed_module, created_at, finished_at) values ('${id}', '${firm}', '${person}', '${by}', 'Sample: the person asked for their data', '${state}',
      ${state === "READY" || state === "EXPIRED" ? `array['${person}']::uuid[]` : "null"}, ${state === "READY" || state === "EXPIRED" ? `'person-export/${id}/${randomUUID()}.json'` : "null"}, ${state === "READY" || state === "EXPIRED" ? `'${"a".repeat(64)}'` : "null"}, ${state === "READY" || state === "EXPIRED" ? "10" : "null"},
      ${state === "READY" ? "now() + interval '7 days'" : state === "EXPIRED" ? "now() - interval '1 day'" : "null"}, ${state === "FAILED" ? "'(build)'" : "null"}, now() - interval '${ageMin} minutes', ${done ? "now()" : "null"})`);
    return id;
  };
  const Lx = await newLead("Xan");
  const L1 = await newLead("Mira"), Lq = await newLead("Quin"), Ls = await newLead("Sten"), Lr = await newLead("Rey"), Lf = await newLead("Fay"), Le = await newLead("Eli"), Lo = await newLead("Oto");
  seed(Lq.person, R.id, "QUEUED", 1); seed(Ls.person, R.id, "QUEUED", 31); seed(Lr.person, R.id, "READY", 5); seed(Lf.person, R.id, "FAILED", 5); seed(Le.person, R.id, "EXPIRED", 60 * 24 * 8);
  seed(Lo.person, T.id, "READY", 5);   // another user's export: never shown to R
  const engaged = await api(tR, "POST", `/front-office/leads/${L1.id}/engage`);
  const prospect = sql(`select coalesce(max(id::text), '') from fo_prospect where lead_id = '${L1.id}'`);
  const real = await api(tR, "GET", `/front-office/people/${L1.person}/exports/allowed`), realO = await api(tO, "GET", `/front-office/people/${L1.person}/exports/allowed`);
  const gateOpen = real.status === 200;
  ok("setup: seven fresh leads, one engaged to a prospect; the real API answers the Owner 200 (every exporter on main) or 503 NOT_AVAILABLE_YET, and the Case Officer 403",
    !!L1.person && !!Lo.person && engaged.status < 300 && !!prospect && (gateOpen || (real.status === 503 && real.body?.code === "NOT_AVAILABLE_YET")) && realO.status === 403, { real: real.status, realO: realO.status, engaged: engaged.status });
  const closeGate = async (p: Page, person: string) => { if (gateOpen) await p.route(`**/api/front-office/people/${person}/exports/allowed`, (r: Route) => r.fulfill({ status: 503, contentType: "application/problem+json", body: JSON.stringify({ title: "Not available yet", status: 503, detail: "One person's data export opens once every part of the product adds its data to it.", code: "NOT_AVAILABLE_YET" }) })); };

  const page = async (width: number, token: string) => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, acceptDownloads: true });
    const p = await ctx.newPage(); const errors: string[] = []; p.on("pageerror", (e) => errors.push(String(e)));
    await p.goto(BASE); await p.evaluate((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_000_000 })), token);
    return { p, ctx, errors };
  };
  const openLead = async (p: Page, id: string) => { await p.goto(`${BASE}/front-office/leads/${id}`); await p.getByRole("heading", { level: 1 }).first().waitFor({ timeout: 60_000 }); await p.waitForLoadState("networkidle").catch(() => undefined); };
  const more = (p: Page) => p.locator("[data-record-more]");
  const line = (p: Page) => p.locator("[data-export-line]");
  const pick = async (p: Page) => { await more(p).click(); await p.locator("[data-export-item]").click(); await p.locator("[data-export-dialog]").waitFor({ timeout: 10_000 }); };
  const dialogMode = (p: Page) => p.locator("[data-export-dialog]").getAttribute("data-export-dialog");

  // ---- T2: Not available yet (real 503, or stubbed once the gate is open) ------------------------------------------
  {
    const { p, ctx, errors } = await page(1440, tR);
    await closeGate(p, L1.person);
    await openLead(p, L1.id);
    await more(p).waitFor({ timeout: 15_000 });
    ok("T2 pass: the Owner sees \"More\" named for the person and the number", (await more(p).getAttribute("aria-label"))?.startsWith(`More actions: ${L1.name}, `) === true);
    await pick(p);
    const text = await p.getByRole("dialog").innerText();
    ok(`T2 pass${gateOpen ? " (stubbed 503)" : ""}: the item opens "Not available yet" with the API's own words and no Why field`,
      (await dialogMode(p)) === "unavailable" && text.includes("Not available yet") && text.includes("One person's data export opens once every part of the product adds its data to it.") && (await p.locator("[data-export-reason]").count()) === 0 && (await p.locator("[data-export-send]").count()) === 0);
    await p.keyboard.press("Escape");
    await p.getByRole("dialog").waitFor({ state: "detached", timeout: 5_000 }).catch(() => undefined);
    await p.waitForFunction(() => document.activeElement?.hasAttribute("data-record-more"), null, { timeout: 2_000 }).catch(() => undefined);   // the focus moves back a tick after the close (review r1 I1)
    ok("T2/§8.5: Esc closes the dialog and the focus is back on \"More\"", (await p.getByRole("dialog").count()) === 0 && (await p.evaluate(() => document.activeElement?.hasAttribute("data-record-more"))) === true);
    await p.goto(`${BASE}/front-office/prospects/${prospect}`); await p.getByRole("heading", { level: 1 }).first().waitFor({ timeout: 60_000 });
    await more(p).waitFor({ timeout: 15_000 });
    await pick(p);
    ok("T2 pass: the prospect's header carries the same \"More\" and the same Not available yet", (await dialogMode(p)) === "unavailable");
    await p.keyboard.press("Escape");
    ok("T2: no page error", errors.length === 0, errors.slice(0, 3));
    await ctx.close();
  }

  // ---- T1: stubbed allowed 200 and the POST -------------------------------------------------------------------------
  {
    const { p, ctx, errors } = await page(1440, tR);
    const posts: string[] = []; let queued: unknown = null, next: "field" | "notStarted" | "unavailable" | "ok" = "field";
    await p.route(`**/api/front-office/people/${L1.person}/exports/allowed`, (r: Route) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ allowed: true }) }));
    await p.route(`**/api/front-office/people/${L1.person}/exports`, async (r: Route) => {
      if (r.request().method() === "GET") return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ items: queued ? [queued] : [] }) });
      posts.push(r.request().postData() ?? "");
      if (next === "field") return r.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ title: "Check the form", status: 400, fields: { reason: "Say why in words." } }) });
      if (next === "notStarted") return r.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ title: "Export failed", status: 503, detail: "The export could not be started. Try again.", code: "NOT_STARTED" }) });
      if (next === "unavailable") return r.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ title: "Not available yet", status: 503, detail: "One person's data export opens once every part of the product adds its data to it.", code: "NOT_AVAILABLE_YET" }) });
      queued = { id: randomUUID(), personId: L1.person, state: "QUEUED", reason: "x", createdAt: new Date().toISOString(), finishedAt: null, expiresAt: null, sizeBytes: null, sha256: null, failed: false };
      return r.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify(queued) });
    });
    await openLead(p, L1.id);
    await more(p).waitFor({ timeout: 15_000 });
    await pick(p);
    ok("T1 (stubbed) pass: allowed 200 → the item opens Ask: the logged-sentence, a Why field, Send and Cancel",
      (await dialogMode(p)) === "ask" && (await p.getByRole("dialog").innerText()).includes("Asking for it is logged.") && (await p.locator("[data-export-reason]").getAttribute("maxlength")) === "300");
    await p.locator("[data-export-send]").click();
    await p.locator("[data-export-reason]").fill("   ");
    await p.locator("[data-export-send]").click();
    ok("T1 (stubbed) fail: an empty Why, then one of only spaces, says \"This is required.\" on the field and sends nothing", posts.length === 0 && (await p.getByRole("dialog").innerText()).includes("This is required."));
    await p.locator("[data-export-reason]").fill("?!");
    await p.locator("[data-export-send]").click();
    await p.getByText("Say why in words.").waitFor({ timeout: 5_000 }).catch(() => undefined);
    ok("T1 (stubbed) fail: the API's field message shows on the Why field, the dialog stays on Ask", posts.length === 1 && (await p.locator("[data-export-reason]").getAttribute("aria-invalid")) === "true" && (await p.getByRole("dialog").innerText()).includes("Say why in words.") && (await dialogMode(p)) === "ask");
    next = "notStarted";
    await p.locator("[data-export-reason]").fill("The person asked for their data");
    await p.locator("[data-export-send]").click();
    await p.locator('[data-export-dialog="failed"]').waitFor({ timeout: 5_000 }).catch(() => undefined);
    ok("T1 (stubbed) fail: 503 NOT_STARTED → \"Export failed\" with Try again", (await dialogMode(p)) === "failed" && (await p.getByRole("button", { name: "Try again" }).count()) === 1);
    await p.getByRole("button", { name: "Try again" }).click();
    next = "ok";
    await p.locator("[data-export-reason]").fill("  The person asked for their data  ");
    await p.locator("[data-export-send]").click();
    await p.locator('[data-export-dialog="sent"]').waitFor({ timeout: 5_000 }).catch(() => undefined);
    await line(p).filter({ hasText: "Preparing export…" }).waitFor({ timeout: 10_000 }).catch(() => undefined);
    ok("T1 (stubbed) pass: Send (the Why trimmed) → \"Preparing export…\" in the dialog and on the line under the header (role=status)",
      (await dialogMode(p)) === "sent" && JSON.parse(posts.at(-1) ?? "{}").reason === "The person asked for their data" && (await line(p).innerText()).includes("Preparing export…") && (await line(p).getAttribute("role")) === "status");
    await p.getByRole("button", { name: "Close" }).first().click();
    queued = null; next = "unavailable";
    await pick(p);
    await p.locator("[data-export-reason]").fill("The person asked again");
    await p.locator("[data-export-send]").click();
    await p.locator('[data-export-dialog="unavailable"]').waitFor({ timeout: 5_000 }).catch(() => undefined);
    ok("T2 (stubbed Send): a 503 NOT_AVAILABLE_YET on Send (the gate closed after the page loaded) lands on Not available yet", (await dialogMode(p)) === "unavailable");
    await p.keyboard.press("Escape");
    ok("T1: no page error", errors.length === 0, errors.slice(0, 3));
    await ctx.close();
  }

  // ---- T3: seeded rows ----------------------------------------------------------------------------------------------
  {
    const { p, ctx, errors } = await page(1440, tR);
    const lineOn = async (l: { id: string }) => { await openLead(p, l.id); await more(p).waitFor({ timeout: 15_000 }); await line(p).locator("*").first().waitFor({ timeout: 10_000 }).catch(() => undefined); return { kind: await line(p).getAttribute("data-export-line"), text: await line(p).innerText() }; };
    const q = await lineOn(Lq);
    ok("T3 pass: a QUEUED export → \"Preparing export…\"", q.kind === "preparing" && q.text.includes("Preparing export…"), q);
    const s = await lineOn(Ls);
    ok("T3 §8.9 fail: a QUEUED export past 30 min → \"Export failed\" + Try again, not Preparing", s.kind === "failed" && s.text.includes("Export failed") && s.text.includes("Try again"), s);
    const f = await lineOn(Lf);
    ok("T3 pass: a FAILED export → \"Export failed\" + Try again (no file offered)", f.kind === "failed" && !f.text.includes("Download"), f);
    const e = await lineOn(Le);
    ok("T3 pass: an EXPIRED export → \"This download has expired\" + Request again", e.kind === "expired" && e.text.includes("This download has expired") && e.text.includes("Request again"), e);
    await p.getByRole("button", { name: "Request again" }).click();
    await p.locator("[data-export-dialog]").waitFor({ timeout: 5_000 }).catch(() => undefined);
    ok("T3: Request again opens the dialog on Ask (gate open) or Not available yet (gate closed)", (await dialogMode(p)) === (gateOpen ? "ask" : "unavailable"));
    await p.keyboard.press("Escape");
    const r = await lineOn(Lr);
    ok("T3 pass: a READY export → \"Download (expires <date>)\" in the sales module's date words", r.kind === "ready" && /^Download \(expires \d{1,2} [A-Z][a-z]{2} \d{4}, \d{2}:\d{2}\)/   /* ONE-FORMATTER: the firm's zone, "2 Dec 2026, 06:46" */.test(r.text.trim()), r);
    await p.locator("[data-export-download]").click();
    await line(p).getByRole("alert").waitFor({ timeout: 10_000 }).catch(() => undefined);
    ok("T3 §8.1 fail: the READY row's file is not stored here (the API answers FILE_MISMATCH 500): the line says \"Could not download the export. Please try again.\", no file", (await line(p).innerText()).includes(DOWNLOAD_FAILED));
    await p.route(`**/api/front-office/people/${Lr.person}/exports/*/download`, (rt: Route) => rt.fulfill({ status: 410, contentType: "application/json", body: JSON.stringify({ title: "This download has expired", status: 410, code: "EXPIRED" }) }));
    await p.locator("[data-export-download]").click();
    await line(p).filter({ hasText: "This download has expired" }).waitFor({ timeout: 10_000 }).catch(() => undefined);
    ok("T3 §8.1 (stubbed 410, e.g. past its days under a legal hold) → the line turns to \"This download has expired\" + Request again", (await line(p).getAttribute("data-export-line")) === "expired");
    const o = await lineOn(Lo);
    ok("T3 fail: another user's READY export of the person is not shown (the API lists only the requester's)", o.kind === "none" && !o.text.includes("Download"), o);
    ok("T3: no page error", errors.length === 0, errors.slice(0, 3));
    await ctx.close();
  }

  // ---- T4: who sees it ----------------------------------------------------------------------------------------------
  {
    const { p, ctx, errors } = await page(1440, tO);
    await openLead(p, L1.id);
    await p.waitForTimeout(1_500);
    ok("T4 fail: the Case Officer (no agent/data-export:request; the API's 403) sees no \"More\" and no line", (await more(p).count()) === 0 && (await line(p).count()) === 0);
    ok("T4: no page error", errors.length === 0, errors.slice(0, 3));
    await ctx.close();
    const owner = await page(1440, tR);
    await openLead(owner.p, L1.id);
    ok("T4 pass: the Owner on the same lead sees \"More\"", await more(owner.p).waitFor({ timeout: 15_000 }).then(() => true, () => false));
    await owner.ctx.close();
  }

  // ---- T8: the client record (PF-26s part 2, qa's R1.34 report of 5 Dec: the part missing) ----------------------------
  {
    // A fresh lead won as a client through the API (FO-13c's recorded conflict check, then Convert), as check_csk1s does.
    const Lc = await newLead("Cleo");
    const eng = await api(tR, "POST", `/front-office/leads/${Lc.id}/engage`);
    const pid = sql(`select coalesce(max(id::text), '') from fo_prospect where lead_id = '${Lc.id}'`);
    const cc = await api(tR, "POST", "/front-office/conflict-checks", { prospectId: pid, requestId: randomUUID(), result: "NO_CONFLICT" });
    const conv = await api(tR, "POST", `/front-office/prospects/${pid}/convert`, {});
    let cid = "", until = Date.now() + 30_000;
    while (!cid && Date.now() < until) { cid = sql(`select coalesce(max(id::text), '') from case_client where fo_person_id = '${Lc.person}'`); if (!cid) await new Promise((r) => setTimeout(r, 250)); }
    const cnum = (await api(tR, "GET", `/runtime/clients/${cid}`)).body?.number as string;   // the number as the page shows it
    ok("T8 setup: a fresh lead engaged, checked and converted; its client names the person", eng.status < 300 && cc.status === 201 && conv.status === 200 && !!cid, { eng: eng.status, cc: cc.status, conv: conv.status, cid });
    const openClient = async (p: Page) => { await p.goto(`${BASE}/clients/${cid}`); await p.locator("[data-client-page]").waitFor({ timeout: 60_000 }); await p.waitForLoadState("networkidle").catch(() => undefined); };
    const { p, ctx, errors } = await page(1440, tR);
    await openClient(p);
    await more(p).waitFor({ timeout: 15_000 }).catch(() => undefined);
    ok("T8 pass: the Owner sees \"More\" on the client record, named for the client and its number", (await more(p).getAttribute("aria-label").catch(() => null)) === `More actions: ${Lc.name}, ${cnum}`, await more(p).getAttribute("aria-label").catch(() => null));
    if (gateOpen) {
      await pick(p);
      const ask = await p.getByRole("dialog").innerText();   // its title names the person
      await p.locator("[data-export-send]").click();
      const required = (await p.locator("[data-export-dialog]").innerText()).includes("This is required.") && sql(`select count(*) from platform_person_export where person_id = '${Lc.person}'`) === "0";
      await p.locator("[data-export-reason]").fill(`Sample: the client asked for their data ${run}`);
      await p.locator("[data-export-send]").click();
      await p.locator('[data-export-dialog="sent"]').waitFor({ timeout: 10_000 }).catch(() => undefined);
      ok("T8 pass: the dialog names the client; an empty Why → \"This is required.\" and nothing stored; Send → Preparing", ask.includes(Lc.name) && required && (await dialogMode(p)) === "sent", { ask: ask.slice(0, 200), required });
      await p.getByRole("button", { name: "Close" }).first().click();
      const ready = await p.locator("[data-export-download]").waitFor({ timeout: 90_000 }).then(() => true, () => false);
      const [dl] = ready ? await Promise.all([p.waitForEvent("download", { timeout: 20_000 }).catch(() => null), p.locator("[data-export-download]").click()]) : [null];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the file read loosely
      let json: any = null;
      if (dl) { try { json = JSON.parse(await (await import("node:fs/promises")).readFile((await dl.path())!, "utf8")); } catch { json = null; } }
      const cs = (json?.modules ?? []).find((m: { module: string }) => m.module === "case-side");
      const clients = cs?.sections?.find((x: { name: string }) => x.name === "clients")?.items ?? [];
      const lines = sql(`select string_agg(action || ':' || actor, ',' order by at) from audit_event where entity = 'platform_person_export' and detail->>'personId' = '${Lc.person}'`);
      ok("T8 pass (real): Download (expires …) saves the person's file from the client record; its case-side part holds this client; asked and downloaded by the Owner",
        ready && !!dl && json?.personId === Lc.person && JSON.stringify(clients).includes(cid) && lines.includes(`requested:staff:${R.id}`) && lines.includes(`downloaded:staff:${R.id}`), { ready, name: dl?.suggestedFilename(), clients: clients.length, lines });
    } else {
      await pick(p);
      ok("T8 pass (gate closed): the item opens Not available yet on the client record", (await dialogMode(p)) === "unavailable");
    }
    ok("T8: no page error for the Owner", errors.length === 0, errors.slice(0, 3));
    await ctx.close();
    const o = await page(1440, tO);
    await o.p.goto(`${BASE}/clients/${cid}`);
    const oRecord = await o.p.locator("[data-client-page]").waitFor({ timeout: 60_000 }).then(() => true, () => false);   // review r1 Nit 2: the record shows
    await o.p.waitForLoadState("networkidle").catch(() => undefined); await o.p.waitForTimeout(1_500);
    const allowedO = await api(tO, "GET", `/front-office/people/${Lc.person}/exports/allowed`);
    ok("T8 fail: the Case Officer (no key; the API's 403) sees the client record but no \"More\" and no line on it", oRecord && (await more(o.p).count()) === 0 && (await line(o.p).count()) === 0 && allowedO.status === 403, { record: oRecord, allowed: allowedO.status });
    await o.ctx.close();
  }

  // ---- T6: real, end to end --------------------------------------------------------------------------------------------
  if (gateOpen) {
    const { p, ctx, errors } = await page(1440, tR);
    const before = await api(tR, "GET", `/front-office/people/${L1.person}/exports`);
    await openLead(p, L1.id);
    await more(p).waitFor({ timeout: 15_000 });
    ok("T6 fail (real): before asking, the person's export list is empty and the line offers no file", before.status === 200 && before.body?.items?.length === 0 && (await line(p).getAttribute("data-export-line")) === "none" && (await p.locator("[data-export-download]").count()) === 0, before.body);
    await pick(p);
    await p.locator("[data-export-reason]").fill(`Sample: the person asked for their data ${run}`);
    await p.locator("[data-export-send]").click();
    await p.locator('[data-export-dialog="sent"]').waitFor({ timeout: 10_000 }).catch(() => undefined);
    const sent = await dialogMode(p);
    await p.getByRole("button", { name: "Close" }).first().click();
    const ready = await p.locator("[data-export-download]").waitFor({ timeout: 90_000 }).then(() => true, () => false);
    const kinds = await line(p).getAttribute("data-export-line");
    ok("T6 pass (real): Send → the dialog says Preparing, then polling turns the line into \"Download (expires …)\"", sent === "sent" && ready && kinds === "ready", { sent, ready, kinds, text: await line(p).innerText() });
    const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 20_000 }).catch(() => null), p.locator("[data-export-download]").click()]);
    let json: unknown = null;
    if (dl) { try { json = JSON.parse(await (await import("node:fs/promises")).readFile((await dl.path())!, "utf8")); } catch { json = null; } }
    const lines = sql(`select string_agg(action, ',' order by at) from audit_event where entity = 'platform_person_export' and detail->>'personId' = '${L1.person}'`);
    ok("T6 pass (real): Download saves the real file (its own name, JSON) and the audit trail has asked, ready and downloaded", !!dl && /\.json$/.test(dl.suggestedFilename()) && json !== null && /requested/.test(lines) && /ready/.test(lines) && /downloaded/.test(lines), { name: dl?.suggestedFilename(), lines });
    ok("T6: no page error", errors.length === 0, errors.slice(0, 3));
    await ctx.close();
  }

  // ---- T7: break round 1 --------------------------------------------------------------------------------------------
  {
    const { p, ctx, errors } = await page(1440, tR);
    seed(Lx.person, R.id, "QUEUED", 30 - 12 / 60);   // 12 s before the API's STALE_MS (who, whom and when never change: the row is made that old)
    await openLead(p, Lx.id);
    await more(p).waitFor({ timeout: 15_000 });
    await line(p).filter({ hasText: "Preparing export…" }).waitFor({ timeout: 5_000 }).catch(() => undefined);
    const before = await line(p).getAttribute("data-export-line");
    const crossed = await p.locator('[data-export-line="failed"]').waitFor({ timeout: 30_000 }).then(() => true, () => false);
    ok("T7 break M1: a QUEUED export crossing 30 min while the page is open turns into \"Export failed\" + Try again without a reload; fail: before the limit it read Preparing",
      before === "preparing" && crossed && (await line(p).innerText()).includes("Try again"), { before, crossed });
    await ctx.close();
    const b = await page(1440, tR);
    let release: () => void = () => undefined; const held = new Promise<void>((r) => { release = r; });
    let answered = false;
    await b.p.route(`**/api/front-office/people/${L1.person}/exports/allowed`, (r: Route) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ allowed: true }) }));
    await b.p.route(`**/api/front-office/people/${L1.person}/exports`, async (r: Route) => {
      if (r.request().method() === "GET") return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ items: [] }) });
      await held; answered = true;
      return r.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ id: randomUUID(), personId: L1.person, state: "QUEUED", reason: "x", createdAt: new Date().toISOString(), finishedAt: null, expiresAt: null, sizeBytes: null, sha256: null, failed: false }) });
    });
    await openLead(b.p, L1.id); await more(b.p).waitFor({ timeout: 15_000 });
    await pick(b.p); await b.p.locator("[data-export-reason]").fill("The person asked for their data");
    await b.p.locator("[data-export-send]").click();
    await b.p.keyboard.press("Escape");
    await b.p.getByRole("dialog").waitFor({ state: "detached", timeout: 5_000 }).catch(() => undefined);
    release(); await b.p.waitForTimeout(1_500);
    const stayedClosed = answered && (await b.p.getByRole("dialog").count()) === 0;
    let release2: () => void = () => undefined; const held2 = new Promise<void>((r) => { release2 = r; });
    await b.p.unroute(`**/api/front-office/people/${L1.person}/exports`);
    await b.p.route(`**/api/front-office/people/${L1.person}/exports`, async (r: Route) => {
      if (r.request().method() === "GET") return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ items: [] }) });
      await held2;
      return r.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ id: randomUUID(), personId: L1.person, state: "QUEUED", reason: "x", createdAt: new Date().toISOString(), finishedAt: null, expiresAt: null, sizeBytes: null, sha256: null, failed: false }) });
    });
    await pick(b.p); await b.p.locator("[data-export-reason]").fill("The person asked for their data");
    await b.p.locator("[data-export-send]").click(); release2();
    const sentOpen = await b.p.locator('[data-export-dialog="sent"]').waitFor({ timeout: 5_000 }).then(() => true, () => false);
    ok("T7 break m1: Cancel (Esc) while Send waits keeps the dialog closed when the answer comes; fail: left open, it shows Preparing", stayedClosed && sentOpen, { answered, stayedClosed, sentOpen });
    await b.ctx.close();
    const c = await page(1440, tR);
    await c.p.route(`**/api/front-office/people/${Lr.person}/exports/*/download`, (rt: Route) => rt.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ title: "Not available", status: 500, code: "FILE_MISMATCH" }) }));
    await openLead(c.p, Lr.id); await c.p.locator("[data-export-download]").waitFor({ timeout: 15_000 });
    await c.p.locator("[data-export-download]").click(); await line(c.p).getByRole("alert").waitFor({ timeout: 5_000 }).catch(() => undefined);
    const keptOn500 = (await c.p.evaluate(() => sessionStorage.getItem("xr-staff-session"))) !== null;
    await c.p.unroute(`**/api/front-office/people/${Lr.person}/exports/*/download`);
    await c.p.route(`**/api/front-office/people/${Lr.person}/exports/*/download`, (rt: Route) => rt.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ title: "Sign in again", status: 401, code: "TOKEN_EXPIRED" }) }));
    await c.p.locator("[data-export-download]").click();
    const ended = await c.p.waitForFunction(() => sessionStorage.getItem("xr-staff-session") === null, null, { timeout: 5_000 }).then(() => true, () => false);
    ok("T7 break m3: a 401 on Download ends the session (the stored session is gone); fail: a 500 keeps it", keptOn500 && ended, { keptOn500, ended });
    ok("T7: no page error", [...errors, ...b.errors, ...c.errors].length === 0, [...errors, ...b.errors, ...c.errors].slice(0, 3));
    await c.ctx.close();
  }

  // ---- T5: keyboard, axe, widths ------------------------------------------------------------------------------------
  for (const width of [1440, 1024, 375]) {
    const { p, ctx, errors } = await page(width, tR);
    await openLead(p, Lf.id);
    await more(p).waitFor({ timeout: 15_000 });
    const axe = async (what: string) => { const r = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze(); const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical"); ok(`T5 axe (WCAG 2.2 AA) at ${width}: ${what}`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 2).join(", ")}`)); };
    await axe("the header with More and the line");
    await more(p).focus(); await p.keyboard.press("Enter");
    await p.locator("[data-export-item]").waitFor({ timeout: 5_000 });
    await axe("the open menu");
    await p.keyboard.press("ArrowDown"); await p.keyboard.press("Enter");
    await p.locator("[data-export-dialog]").waitFor({ timeout: 5_000 }).catch(() => undefined);
    const opened = (await p.locator("[data-export-dialog]").count()) === 1;
    await axe("the dialog");
    await p.keyboard.press("Escape");
    await p.getByRole("dialog").waitFor({ state: "detached", timeout: 5_000 }).catch(() => undefined);
    await p.waitForFunction(() => document.activeElement?.hasAttribute("data-record-more"), null, { timeout: 2_000 }).catch(() => undefined);   // the focus moves back a tick after the close (review r1 I1)
    const back = await p.evaluate(() => document.activeElement?.hasAttribute("data-record-more"));
    const sideways = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    const box = await more(p).boundingBox();
    ok(`T5 at ${width}: keyboard only: Enter opens "More", arrows and Enter pick the item, Esc closes, the focus is back on "More"; no sideways scroll; "More" inside the screen`,
      opened && back === true && !sideways && !!box && box.x + box.width <= width, { opened, back, sideways, box });
    ok(`T5 at ${width}: no page error`, errors.length === 0, errors.slice(0, 3));
    await ctx.close();
  }
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
