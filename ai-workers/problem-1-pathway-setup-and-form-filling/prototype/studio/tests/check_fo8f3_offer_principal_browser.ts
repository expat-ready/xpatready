// FO-8-f3 (Lead 34, #5309 q4): when a won client's name is outside a principal applicant's limits (2 to 120 characters),
// the "Open a case?" card asks for the principal's name (a labelled field, a hint and "Why we ask") and "Open the case"
// sends it, so the click no longer ends in 400; the API is unchanged. Walked in a browser on an isolated copy (its own
// database and port, never :4400), the database read underneath. Each line has a pass and a fail:
//   P1 a 1-character client name shows the field; an empty Open is refused on the card (no request); the typed name, by
//      keyboard only, opens one case whose principal applicant is that name;
//   F1 a normal client name shows no field, and the opening sends no principal (the offer's own name is used);
//   A1 keyboard and screen reader: the field is named "Principal applicant", described by its hint (and its error when
//      shown, as an alert), "Why we ask" opens by Enter; axe clean (WCAG 2.2 A/AA) with the field and with its error.
// Sample rows only; US$0, no model call; live AI off. Run from prototype/ (HEADED=1 opens a visible browser):
//   zsh studio/tools/isolated.sh fo8f3 4651 start PLATFORM_IDENTITY=local PROSPECT_WON_POLL_MS=500 && tsx studio/tests/check_fo8f3_offer_principal_browser.ts 4651 xr_studio_fo8f3
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4651), process.argv[3] ?? "xr_studio_fo8f3"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "FO-8-f3", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const POLL = Number(process.env.PROSPECT_WON_POLL_MS) || 500;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown, actor?: string): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}), ...(actor ? { "x-actor": actor } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};

// ------------------------------------------------------------------------------------------------ setup (Sample)
await seedSampleFirms(db);
const fo = await seedSampleFirmsFrontOffice(db);
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
const vv = () => sql(`select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id)`);
if (!vv()) await api(null, "POST", "/demo/load", { sample: "configured" }, "user-A");
const VV = vv();
const service = sql(`select id from fo_service where firm_id = '${A}' and combination_id = '${VV}'`)
  || sql(`insert into fo_service (firm_id, label, combination_id, sort_order, created_by) values ('${A}', 'Sample service', '${VV}', 900, 'seed:fo8f3') returning id`);
ok("FO-8-f3 setup: the Sample firm, its front office, a released Visitor visa and a service on it are on the copy", !!A && fo.failed.length === 0 && !!VV && !!service, fo.failed);
const R = sql(`select id from platform_staff where actor_id = 'user-R'`);
const signIn = async (firmKey: string, actorId: string): Promise<string> => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey, actorId, secondStep: true });
  if (r.body?.token) return r.body.token as string;
  console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local): ${r.text.slice(0, 300)}`); process.exit(2);
};
const TA = await signIn("sample-firm", "user-R");
let n = 0;
/** A won client of firm A: a Sample lead on the Visitor visa service, engaged, conflict-checked and converted; its
 *  client appears by itself (the app's poll). The person's name is given whole (family name left empty when null). */
const wonClient = async (given: string, family: string | null) => {
  const email = `fo8f3.${++n}.${run}@example.org`;
  const p = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', '${given}', ${family === null ? "null" : `'${family}'`}, '${email}', 'seed:fo8f3', now()) returning id`);
  const lead = sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, interested_in_service_id, created_by, updated_at) values (gen_random_uuid(), '${A}', '${p}', 'MANUAL', 'Phone call', '${R}', '${service}', 'seed:fo8f3', now()) returning id`);
  const prospectId = (await api(TA, "POST", `/front-office/leads/${lead}/engage`)).body?.id as string;
  const cc = await api(TA, "POST", "/front-office/conflict-checks", { prospectId, requestId: crypto.randomUUID(), result: "NO_CONFLICT" });
  const cv = await api(TA, "POST", `/front-office/prospects/${prospectId}/convert`, {});
  if (cc.status !== 201 || cv.status !== 200) throw new Error(`win ${given}: ${cc.status} ${cv.status} ${cv.text.slice(0, 200)}`);
  const until = Date.now() + 20 * POLL;
  for (;;) {
    const c = sql(`select id from case_client where prospect_id = '${prospectId}'`);
    if (c) return { id: c, name: sql(`select display_name from case_client where id = '${c}'`) };
    if (Date.now() > until) throw new Error(`no client for ${given}`);
    await new Promise((res) => setTimeout(res, 100));
  }
};
const casesOf = (clientId: string) => Number(sql(`select count(*) from runtime_case where client_id = '${clientId}'`));
const principalOf = (caseId: string) => sql(`select s.label from case_participant p join answer_subject s on s.id = p.subject_id where p.case_id = '${caseId}' and p.role = 'principal'`);

// ------------------------------------------------------------------------------------------------ the browser
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1", slowMo: process.env.HEADED === "1" ? 200 : 0 }));
const errs: string[] = [];
const tab = async (token: string, actor = "user-O") => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((x) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x.token, expiresAt: Date.now() + 3_600_000 })); localStorage.setItem("xr-actor", x.actor); }, { token, actor });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `fo8f3-${name}.png`), fullPage: true });
const axe = async (p: Page, what: string) => { const v = (await new AxeBuilder({ page: p }).include("[data-offer-card]").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations; ok(`FO-8-f3 A1 axe: ${what}: no WCAG 2.2 A/AA violation`, v.length === 0, v.map((x) => `${x.id}: ${x.nodes[0]?.target}`)); };
const focused = (p: Page) => p.evaluate(() => { const el = document.activeElement as HTMLElement | null; return el ? (el.getAttribute("data-offer-principal-input") !== null ? "input" : el.tagName === "SUMMARY" ? `summary:${el.textContent}` : el.getAttribute("data-open-case") !== null ? "open" : el.tagName) : null; });
/** Tab forward until `want` has the focus (keyboard only). */
const tabTo = async (p: Page, want: string, max = 80) => { for (let i = 0; i < max; i++) { if ((await focused(p)) === want) return; await p.keyboard.press("Tab"); } throw new Error(`${want} not reached by Tab`); };
const card = (p: Page) => p.locator("[data-offer-card]");
const openClient = async (p: Page, id: string) => { await p.goto(`${BASE}/clients/${id}`); await p.locator("[data-client-page]").waitFor({ timeout: 60_000 }); await card(p).waitFor({ timeout: 30_000 }); };

try {
  const page = await tab(TA);
  const bodies: unknown[] = [];
  page.on("request", (r) => { if (r.method() === "POST" && r.url().includes("/open-case")) bodies.push(r.postDataJSON()); });

  // ------------------------------------------------------------------------------------------- P1 and A1: a 1-character name
  const q = await wonClient("Q", null);
  const offer = await api(TA, "GET", `/runtime/clients/${q.id}/offer`);
  ok("FO-8-f3 setup: the won client's name is 1 character, so the offer pre-fills no principal", q.name === "Q" && offer.status === 200 && offer.body?.offer?.principalName === null, [q.name, offer.text.slice(0, 200)]);
  await openClient(page, q.id);
  const field = page.getByRole("textbox", { name: "Principal applicant" });
  ok("FO-8-f3 P1 pass: a 1-character client name shows the principal field on the card, with \"Why we ask\" and the button (no \"cannot be opened from here\")",
    (await field.count()) === 1 && (await page.locator("[data-offer-principal-why] summary").innerText()).includes("Why we ask") && (await page.getByRole("button", { name: "Open the case" }).count()) === 1 && (await page.locator("[data-offer-blocked]").count()) === 0);
  const described = await field.evaluate((el) => (el.getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" | "));
  ok("FO-8-f3 A1 pass: the field's screen-reader name is \"Principal applicant\" (a real label) and it is described by its hint", /Type the principal applicant's name, 2 to 120 characters\./.test(described), described);
  await axe(page, "the card with the principal field"); await shot(page, "p1-field");

  // Keyboard only: Tab to "Why we ask", open it by Enter, read why.
  await page.locator("h1").click();   // start the Tab walk from the page, not the address bar
  await tabTo(page, "summary:Why we ask"); await page.keyboard.press("Enter");
  const whyOpen = await page.locator("[data-offer-principal-why]").evaluate((d) => (d as HTMLDetailsElement).open);
  const whyText = await page.locator("[data-offer-principal-why] p").innerText();
  ok("FO-8-f3 A1 pass: \"Why we ask\" is reached by Tab and opens by Enter, in plain words naming the client's name and the 2 to 120 limit", whyOpen && /The client's name, "Q", is shorter than the 2 to 120 characters a principal applicant's name needs\./.test(whyText), whyText);
  await shot(page, "p1-why");

  // An empty Open is refused on the card: no request, the words as an alert, the focus back in the field.
  await tabTo(page, "open"); await page.keyboard.press("Enter");
  const err = page.locator("[data-offer-principal-error]"); await err.waitFor({ timeout: 10_000 });
  const describedErr = await field.evaluate((el) => (el.getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" | "));
  ok("FO-8-f3 P1 fail: Open with the field empty sends nothing, opens nothing, shows the words as an alert and puts the focus back in the field (marked invalid and described by the words)",
    bodies.length === 0 && casesOf(q.id) === 0 && (await err.getAttribute("role")) === "alert" && (await err.innerText()) === "Type the principal applicant's name: at least 2 characters." && (await focused(page)) === "input"
    && (await field.getAttribute("aria-invalid")) === "true" && describedErr.includes("at least 2 characters"), [bodies.length, await focused(page), describedErr]);
  await axe(page, "the card with the field's error"); await shot(page, "p1-error");
  // One character typed is still too short (the same words), and nothing is sent.
  await page.keyboard.type("Z"); await page.keyboard.press("Enter");
  await err.waitFor({ timeout: 10_000 });
  ok("FO-8-f3 P1 fail: a 1-character principal typed is refused on the card too (Enter in the field), nothing sent", bodies.length === 0 && casesOf(q.id) === 0);

  // Round 2 (break m1, m2, m4): the card applies the server's own rules, so none of these reaches its 400.
  const cardSays = async (value: string) => { await field.fill(value); await field.press("Enter"); await err.waitFor({ timeout: 10_000 }); return err.innerText(); };
  const emoji = await cardSays("😀"), hidden = await cardSays("Quinn​Sample"), long = await cardSays("Q".repeat(121));
  ok("FO-8-f3 P1 fail (break m1, m2, m4): one emoji (1 character, 2 code units), a hidden zero-width space and 121 characters are each refused on the card in its own words; nothing is sent",
    bodies.length === 0 && casesOf(q.id) === 0 && /at least 2 characters/.test(emoji) && /control or invisible characters/.test(hidden) && /to 120 characters/.test(long), [emoji, hidden, long, bodies.length]);
  // A refusal that names the principal's field (Problem Details `fields`) shows on the field, the focus in it (review n2).
  const stub400 = (extra: Record<string, unknown>) => page.route(`**/api/runtime/clients/${q.id}/open-case`, (r) => r.fulfill({ status: 400, contentType: "application/problem+json", body: JSON.stringify({ type: "https://expatready.local/problems/validation", title: "Some details need fixing", status: 400, ...extra }) }));
  await stub400({ detail: "Sample server words about the name.", fields: { "principal.displayName": "Sample server words about the name." } });
  const srv = await cardSays("Server Refuses");
  await page.waitForFunction(() => document.activeElement?.hasAttribute("data-offer-principal-input"), null, { timeout: 10_000 });
  ok("FO-8-f3 P1 fail (review n2): the server's 400 naming the principal's field shows under the field as an alert, the focus back in it, and no refusal under the button",
    srv === "Sample server words about the name." && (await focused(page)) === "input" && (await page.locator("[data-offer-refusal]").count()) === 0 && casesOf(q.id) === 0, [srv, await focused(page)]);
  // A 400 about something else (the retainer's representative no longer licensed) is not the name's fault: it shows under the
  // button and the field is not marked invalid (round-2 review n5).
  await page.unroute(`**/api/runtime/clients/${q.id}/open-case`);
  await stub400({ detail: "Sample: that person is not a licensed representative of your firm.", errors: [{ field: "representative", message: "Sample: that person is not a licensed representative of your firm." }] });
  await field.fill("Other Fault"); await field.press("Enter");
  const other = page.locator('[data-offer-refusal="ERROR"]'); await other.waitFor({ timeout: 10_000 });
  ok("FO-8-f3 P1 fail (round-2 review n5): a 400 about the representative shows under the button, never on the name field (not marked invalid, no field error)",
    /not a licensed representative/.test(await other.innerText()) && (await err.count()) === 0 && (await field.getAttribute("aria-invalid")) === null && casesOf(q.id) === 0, await other.innerText());
  // 120 characters are counted as characters (round-2 review n6): 61 emoji (122 code units) pass the card and are sent.
  const before = bodies.length;
  await field.fill("😀".repeat(61)); await field.press("Enter");
  await other.waitFor({ timeout: 10_000 });   // the stub answers again: the card sent it
  ok("FO-8-f3 P1 pass (round-2 review n6): 61 emoji (61 characters, 122 code units) are within 120 characters: no card error, the request is sent", (await err.count()) === 0 && bodies.length === before + 1, [before, bodies.length]);
  await page.unroute(`**/api/runtime/clients/${q.id}/open-case`);
  // A 422 PRINCIPAL_NOT_OFFERED (the client renamed meanwhile) reads the offer again (review n1); typing clears that refusal (break m3).
  let offerReads = 0; const countReads = (r: { method(): string; url(): string }) => { if (r.method() === "GET" && r.url().endsWith(`/clients/${q.id}/offer`)) offerReads++; };
  page.on("request", countReads);
  await page.unroute(`**/api/runtime/clients/${q.id}/open-case`);
  await page.route(`**/api/runtime/clients/${q.id}/open-case`, (r) => r.fulfill({ status: 422, contentType: "application/problem+json", body: JSON.stringify({ status: 422, title: "Not the offer's principal", detail: "A case opened from this offer is for Someone, the person the prospect was won for.", code: "PRINCIPAL_NOT_OFFERED" }) }));
  await field.fill("Renamed Meanwhile"); await field.press("Enter");
  const notOffered = page.locator('[data-offer-refusal="PRINCIPAL_NOT_OFFERED"]'); await notOffered.waitFor({ timeout: 10_000 });
  await page.waitForTimeout(500);
  const readsAfter422 = offerReads;
  await page.unroute(`**/api/runtime/clients/${q.id}/open-case`); page.off("request", countReads);
  await field.fill("");
  ok("FO-8-f3 P1 (review n1, break m3): a 422 PRINCIPAL_NOT_OFFERED reads the offer again, and typing in the field clears that refusal", readsAfter422 >= 1 && (await notOffered.count()) === 0 && casesOf(q.id) === 0, readsAfter422);
  bodies.length = 0;   // the stubbed requests above were not openings

  // The typed name, by keyboard: Enter in the field opens the case with it.
  const typed = `Quinn Sample ${run}`;
  await field.focus(); await page.keyboard.type(`  ${typed}  `);
  ok("FO-8-f3 P1: typing clears the error", (await err.count()) === 0);
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/cases\/[0-9a-f-]{36}$/, { timeout: 60_000 });
  const qCase = new URL(page.url()).pathname.split("/").pop()!;
  await page.getByText(`Client: ${q.name}`).first().waitFor({ timeout: 60_000 }).catch(() => null);
  ok("FO-8-f3 P1 pass: Open sends the typed name (trimmed) as the principal and opens exactly one case for the client, whose principal applicant is that name; the client keeps its own name",
    bodies.length === 1 && JSON.stringify((bodies[0] as { principal?: unknown }).principal) === JSON.stringify({ displayName: typed }) && casesOf(q.id) === 1
    && sql(`select client_id from runtime_case where id = '${qCase}'`) === q.id && principalOf(qCase) === typed && sql(`select display_name from case_client where id = '${q.id}'`) === "Q", [bodies, principalOf(qCase)]);
  await shot(page, "p1-landed");

  // ------------------------------------------------------------------------------------------- F1: a normal name
  const nm = await wonClient(`Nora${run}`, "Sample");
  bodies.length = 0;
  await openClient(page, nm.id);
  ok("FO-8-f3 F1 fail: a normal client name shows no principal field; the card shows the offer's name read-only, as before",
    (await page.getByRole("textbox", { name: "Principal applicant" }).count()) === 0 && (await page.locator("[data-offer-principal-ask]").count()) === 0 && (await page.locator("[data-offer-principal]").innerText()) === nm.name);
  await shot(page, "f1-no-field");
  await page.getByRole("button", { name: "Open the case" }).click();
  await page.waitForURL(/\/cases\/[0-9a-f-]{36}$/, { timeout: 60_000 });
  const nmCase = new URL(page.url()).pathname.split("/").pop()!;
  ok("FO-8-f3 F1 fail: the opening for a normal name sends no principal; the case's principal is the offer's own name",
    bodies.length === 1 && (bodies[0] as Record<string, unknown>).principal === undefined && casesOf(nm.id) === 1 && principalOf(nmCase) === nm.name, [bodies, principalOf(nmCase)]);

  // ------------------------------------------------------------------------------------------- the API stays as it is
  const q2 = await wonClient("K", null);
  const bare = await api(TA, "POST", `/runtime/clients/${q2.id}/open-case`, { clientActor: "user-P" });
  ok("FO-8-f3: the API is unchanged: without a principal, a 1-character client's opening is still the 400 the card now prevents (nothing opened)", bare.status === 400 && casesOf(q2.id) === 0, [bare.status, bare.text.slice(0, 200)]);

  ok("FO-8-f3: no error on any page walked", errs.length === 0, errs);
} finally {
  await browser.close(); await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
