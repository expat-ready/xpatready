// J-34 (R1.34, one person's data as an export, logged; AG-2-93, SA-11-36, SA-11-40; PF-26 parts 1-3, PF-26s #5039 and
// part 2 (the client record), CS-X1 and the services and client-money exporters #4936): the row's walk on an isolated copy
// of the running app (its own database and port; never :4400), in a real browser against the real routes, no stubbed
// request. Seeded from qa's walk tests/qa/qa_r134_walk.ts W1-W6 (qa capability R1.34 of 5 Dec, the part it named missing:
// the client-record export), in the order of screens/PF-26/shape.md "Journey j_34":
//   W1 (step 1) the Owner signs in on the staff sign-in card, opens Clients and the client from the list, and picks
//      More › Export personal data on the client's record;
//   W2 (step 2) the dialog names the client, says the file holds every part of the product's data about this one person
//      and that asking is logged; fail: an empty Why → "This is required." on the field and nothing stored; a Why in
//      Persian is sent; the record says "Preparing export…"; axe-core on the open dialog 0 serious;
//   W3 (step 3) "Download (expires …)" saves one JSON file holding a part for each of the six modules (front office's,
//      the case side's, client money's); the person's identity, lead, prospect, client record and issued invoice are in
//      it; fail: another person's lead made the same minute is not;
//   W4 (step 4, clause "logged with who and why") the export row keeps the Owner as requester and the Why byte for byte;
//      audit lines requested and downloaded by the Owner, ready by the system; the Activity log screen shows them;
//   W5 (step 5, clause "others refused") the Billing person (no key) signs in on the card and sees no "More" on the
//      client's record; the API answers 403 in words on allowed, request, list and download, nothing stored; a second
//      key holder (a Case Manager) opening the Owner's download gets 404;
//   W6 the next capability's first step (shape.md: "the person's record again"): the Owner comes back to the client's
//      record and the line under the header still offers this export's download; the lead's header carries the same
//      action.
// Data (Sample firm, Sample names): a fresh lead per run (API, as the Owner), engaged; an issued CAD invoice through client
// money's API (tests/lib/money-visible.ts, as the money checks do); FO-13c's recorded conflict check, then Convert, so the
// client exists; a Billing person set through the staff roles API; the Case Officer (user-O) made a Case Manager the same way. US$0, no model call, live AI off.
// Run from prototype/ (HEADED=1 for a visible browser):
//   zsh studio/tools/isolated.sh j34 4634 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SAMPLE_SEED=on && trap 'zsh studio/tools/isolated.sh j34 4634 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_34.ts j34 4634
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { moneyVisible } from "../lib/money-visible.ts";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { repoPath } from "../../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [NAME_ARG, PORT] = [process.argv[2] ?? "j34", Number(process.argv[3] ?? 4634)];
const DBNAME = `xr_studio_${NAME_ARG}`, WIDTH = 1440;
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = process.env.SHOTS ?? repoPath("product", "screens", "J-34"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other walks
const api = async (t: string | null, method: string, path: string, body?: unknown): Promise<{ status: number; body: any }> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const x = await r.text(); let b: unknown = x; try { b = JSON.parse(x); } catch { /* text */ } return { status: r.status, body: b };
};
const words = (b: { title?: string; detail?: string } | undefined) => typeof b?.title === "string" && b.title.length > 3 && !/exception|error:|stack/i.test(`${b.title} ${b.detail ?? ""}`);
const run = Date.now().toString(36).slice(-6);
const REQUIRED = ["front-office.person", "front-office.sales", "front-office.services", "platform.messages", "case-side", "client-money"];

// ------------------------------------------------------------------------------------------------ setup (API, Sample)
const firm = sql(`select id from platform_firm where key = 'sample-firm'`);
const staffOf = (actor: string) => sql(`select id || '|' || email || '|' || display_name from platform_staff where actor_id = '${actor}' and firm_id = '${firm}'`).split("|");
const [ownerId, ownerEmail, ownerName] = staffOf("user-R"), [billId, billEmail] = staffOf("user-T");
const [cmId, cmEmail] = staffOf("user-O");   // the Sample firm's Case Officer, made a Case Manager below: a second key holder
const signIn = async (email: string) => (await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", email, secondStep: true })).body?.token as string;
const tOwner = await signIn(ownerEmail);
const rB = await api(tOwner, "PATCH", `/platform/staff/${billId}/roles`, { roles: ["BILLING_FINANCE"], reason: "j_34: a Billing person (Sample)" });
const rC = await api(tOwner, "PATCH", `/platform/staff/${cmId}/roles`, { roles: ["CASE_MANAGER"], reason: "j_34: a second key holder (Sample)" });
if (sql(`select count(*) from money_payment_settings where firm_id = '${firm}'`) === "0") sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${firm}', 'seed:j34', now())`);
const given = `Bea${run}`, name = `${given} Sample`;
const lead = await api(tOwner, "POST", "/front-office/leads", { requestId: randomUUID(), source: "Phone call", givenNames: given, familyName: "Sample", email: `j34.${run}@example.org`, confirmedNew: true });
const leadId = lead.body?.id as string, person = lead.body?.person?.id as string;
const other = await api(tOwner, "POST", "/front-office/leads", { requestId: randomUUID(), source: "Phone call", givenNames: `Other${run}`, familyName: "Sample", email: `j34.other.${run}@example.org`, confirmedNew: true });
const engaged = await api(tOwner, "POST", `/front-office/leads/${leadId}/engage`);
const prospect = sql(`select coalesce(max(id::text), '') from fo_prospect where lead_id = '${leadId}'`);
moneyVisible(sql, firm, "person", person);
const inv = await api(tOwner, "POST", "/front-office/money/invoices", { personId: person, currency: "CAD" });
const line = await api(tOwner, "POST", `/front-office/money/invoices/${inv.body?.id}/lines`, { kind: "FEE", description: "Fee (Sample)", unitMinor: 12345, ratePpm: 0 });
const issued = await api(tOwner, "POST", `/front-office/money/invoices/${inv.body?.id}/issue`);
const check = await api(tOwner, "POST", "/front-office/conflict-checks", { prospectId: prospect, requestId: randomUUID(), result: "NO_CONFLICT" });   // FO-13c
const convert = await api(tOwner, "POST", `/front-office/prospects/${prospect}/convert`, {});
let clientId = ""; const until = Date.now() + 30_000;
while (!clientId && Date.now() < until) { clientId = sql(`select coalesce(max(id::text), '') from case_client where fo_person_id = '${person}'`); if (!clientId) await new Promise((r) => setTimeout(r, 250)); }
ok("setup: a Billing person; a second key holder (a Case Manager); a fresh lead engaged, its invoice issued, checked and converted to a client; a second person",
  rB.status < 300 && rC.status < 300 && lead.status === 201 && !!person && other.status === 201 && engaged.status < 300 && !!prospect && issued.status < 300 && check.status === 201 && convert.status === 200 && !!clientId,
  { rB: rB.status, rC: rC.status, lead: lead.status, engaged: engaged.status, inv: inv.status, line: line.status, issued: issued.status, check: check.status, convert: convert.status, clientId });

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const shot = (p: Page, n: string) => p.screenshot({ path: join(SHOTS, `${run}-${n}.png`), fullPage: false }).catch(() => undefined);
const signInOnScreen = async (p: Page, email: string) => {
  await p.goto(`${BASE}/front-office/leads`);
  const card = p.locator("[data-stand-in-sign-in]");
  await card.waitFor({ timeout: 60_000 });
  await card.getByLabel(/Firm/).fill("sample-firm");
  await card.getByLabel(/Work email/).fill(email);
  await card.getByRole("button", { name: "Sign in" }).click();
  await p.locator("[data-stand-in-sign-in]").waitFor({ state: "detached", timeout: 30_000 }).catch(() => undefined);
};
let fromList = false;   // review r1 Nit 1: W1 says the client was opened from the Clients list's own link
const openClient = async (p: Page) => {
  await p.goto(`${BASE}/clients`);
  const search = p.getByRole("searchbox").or(p.getByLabel(/Search/i)).first();
  if (await search.count()) { await search.fill(name); await search.press("Enter"); }
  const link = p.getByRole("link", { name: new RegExp(name) }).first();
  fromList = await link.waitFor({ timeout: 30_000 }).then(() => true, () => false);
  if (fromList) await link.click();
  await p.locator("[data-client-page]").waitFor({ timeout: 60_000 }).catch(() => undefined);
  await p.waitForLoadState("networkidle").catch(() => undefined);
};
const more = (p: Page) => p.getByRole("button", { name: new RegExp(`^More actions: ${name}`) });
try {
  // ---- W1: the Owner opens the client's record by screens -------------------------------------------------------------
  const ctx = await browser.newContext({ viewport: { width: WIDTH, height: 900 }, acceptDownloads: true });
  const p = await ctx.newPage(); const errors: string[] = []; p.on("pageerror", (e) => errors.push(String(e)));
  await signInOnScreen(p, ownerEmail);
  await openClient(p);
  const number = (await api(await signIn(ownerEmail), "GET", `/runtime/clients/${clientId}`)).body?.number as string;
  await signInOnScreen(p, ownerEmail);   // the API sign-in above ends the screen's session (signed in elsewhere, by design)
  await openClient(p);
  await more(p).waitFor({ timeout: 15_000 }).catch(() => undefined);
  ok(`W1 (${WIDTH}px): the Owner signs in on the card, opens the client from Clients; its header carries "More" named for the client and its number`,
    fromList && p.url().includes(`/clients/${clientId}`) && (await more(p).getAttribute("aria-label").catch(() => null)) === `More actions: ${name}, ${number}`, { fromList, url: p.url(), label: await more(p).getAttribute("aria-label").catch(() => null) });
  await shot(p, "1-client-header");
  await more(p).click();
  await p.getByRole("menuitem", { name: "Export personal data" }).click();
  const dialog = p.getByRole("dialog");
  await dialog.waitFor({ timeout: 10_000 });

  // ---- W2: the dialog, the required Why, Preparing ------------------------------------------------------------------
  const ask = await dialog.innerText();
  ok("W2: the dialog names the client, says the file holds every part of the product's data about this one person, and that asking is logged",
    ask.includes(name) && /every part of the product/i.test(ask) && /logged/i.test(ask), ask.slice(0, 300));
  const axe = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  const serious = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  ok("W2: axe-core on the open dialog: 0 serious or critical", serious.length === 0, serious.map((v) => v.id));
  await shot(p, "2-dialog");
  await dialog.getByRole("button", { name: "Send" }).click();
  const why = dialog.getByRole("textbox");
  ok("W2 fail: Send with an empty Why says \"This is required.\" on the field and stores nothing",
    (await dialog.innerText()).includes("This is required.") && (await why.getAttribute("aria-invalid")) === "true" && sql(`select count(*) from platform_person_export where person_id = '${person}'`) === "0");
  const reason = `درخواست مشتری برای داده‌هایش (${run})`;
  await why.fill(reason);
  await dialog.getByRole("button", { name: "Send" }).click();
  await p.getByText("Preparing export…").first().waitFor({ timeout: 10_000 }).catch(() => undefined);
  const preparing = (await p.locator("body").innerText()).includes("Preparing export…");
  await shot(p, "3-preparing");
  if (await dialog.count()) { await p.keyboard.press("Escape"); await dialog.waitFor({ state: "detached", timeout: 5_000 }).catch(() => undefined); }

  // ---- W3: the file ----------------------------------------------------------------------------------------------------
  const dl = p.getByRole("button", { name: /Download \(expires/ });
  await dl.first().waitFor({ timeout: 90_000 }).catch(() => undefined);
  ok("W2: after Send the client's record says \"Preparing export…\", then \"Download (expires …)\" appears", preparing && (await dl.count()) >= 1, (await p.locator("[data-export-line]").innerText().catch(() => "")).slice(0, 200));
  await shot(p, "4-ready");
  const [download] = await Promise.all([p.waitForEvent("download", { timeout: 30_000 }).catch(() => null), dl.first().click()]);
  const file = download ? await download.path() : null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the file read loosely
  let json: any = null; try { json = file ? JSON.parse(readFileSync(file, "utf8")) : null; } catch { /* not JSON */ }
  ok("W3: Download saves one JSON file with its own name", !!download && /\.json$/.test(download.suggestedFilename()) && json !== null, download?.suggestedFilename());
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mods: any[] = json?.modules ?? [];
  const has = (m: string) => mods.find((x) => x.module === m);
  ok("W3: the file holds a part for each of the six modules (front office's, the case side's, client money's, messages)", REQUIRED.every((m) => !!has(m)) && mods.length === REQUIRED.length, mods.map((m) => m.module));
  const sec = (m: string, s: string) => has(m)?.sections?.find((x: { name: string }) => x.name === s)?.items ?? [];
  const blob = JSON.stringify(json ?? {});
  ok("W3: the person's own rows are in it: identity, the lead, the prospect, the client record, the issued invoice",
    json?.personId === person && sec("front-office.person", "person").length === 1 && sec("front-office.sales", "leads").length >= 1 && sec("front-office.sales", "prospects").length >= 1
      && JSON.stringify(sec("case-side", "clients")).includes(clientId) && sec("client-money", "invoices").length === 1 && blob.includes("12345"),
    { leads: sec("front-office.sales", "leads").length, prospects: sec("front-office.sales", "prospects").length, clients: sec("case-side", "clients").length, invoices: sec("client-money", "invoices").length });
  ok("W3 fail: another person's lead (same firm, same minute) is not in the file", !blob.includes(`Other${run}`) && !blob.includes(other.body?.person?.id ?? "zz"));

  // ---- W4: logged with who and why --------------------------------------------------------------------------------------
  const row = sql(`select requested_by || '|' || reason || '|' || state from platform_person_export where person_id = '${person}'`).split("|");
  ok("W4: the export row keeps the Owner as requester and the Why exactly as typed (Persian kept)", row[0] === ownerId && row[1] === reason && row[2] === "READY", row);
  const lines = rawSql(`select action || '|' || actor from audit_event where entity = 'platform_person_export' and detail->>'personId' = '${person}' order by at`) ?? "";
  ok("W4: audit lines requested and downloaded by the Owner, ready by the system", lines.includes(`requested|staff:${ownerId}`) && lines.includes(`downloaded|staff:${ownerId}`) && /person_export\.ready\|system:/.test(lines), lines);
  await p.goto(`${BASE}/platform/activity-log`);
  await p.getByRole("heading", { level: 1 }).first().waitFor({ timeout: 60_000 }).catch(() => undefined);
  await p.waitForLoadState("networkidle").catch(() => undefined);
  const logText = await p.locator("main").innerText().catch(() => "");
  ok("W4: the Activity log screen shows the export lines with who did them", /data export/i.test(logText) && logText.includes(ownerName), logText.slice(0, 400));
  await shot(p, "5-activity-log");

  // ---- W5: others refused -------------------------------------------------------------------------------------------------
  const bctx = await browser.newContext({ viewport: { width: WIDTH, height: 900 } });
  const b = await bctx.newPage();
  await signInOnScreen(b, billEmail);
  await b.goto(`${BASE}/clients/${clientId}`);
  const bRecord = await b.locator("[data-client-page]").waitFor({ timeout: 60_000 }).then(() => true, () => false);   // review r1 Nit 2: the record shows
  await b.waitForLoadState("networkidle").catch(() => undefined); await b.waitForTimeout(1_500);
  const bText = await b.locator("body").innerText();
  ok("W5: the Billing person sees the client's record but no \"More › Export personal data\" on it", bRecord && (await b.getByRole("button", { name: /^More actions: / }).count()) === 0 && !bText.includes("Export personal data"), bText.slice(0, 200));
  await shot(b, "6-billing-client");
  await bctx.close();
  const [tBill, tCm] = [await signIn(billEmail), await signIn(cmEmail)];
  const base = `/front-office/people/${person}/exports`, exp = sql(`select id from platform_person_export where person_id = '${person}'`);
  const bA = await api(tBill, "GET", `${base}/allowed`), bP = await api(tBill, "POST", base, { reason: "billing" }), bL = await api(tBill, "GET", base), bD = await api(tBill, "GET", `${base}/${exp}/download`);
  ok("W5: the API refuses the Billing person in words: 403 on allowed, request, list and download; nothing stored",
    [bA, bP, bL, bD].every((r) => r.status === 403 && words(r.body)) && sql(`select count(*) from platform_person_export where person_id = '${person}' and requested_by = '${billId}'`) === "0", { a: bA.status, p: bP.status, l: bL.status, d: bD.status });
  const cA = await api(tCm, "GET", `${base}/allowed`), cD = await api(tCm, "GET", `${base}/${exp}/download`);
  ok("W5: a second key holder (the Case Manager) may ask, but opening the Owner's download answers 404", cA.status === 200 && cD.status === 404, { allowed: cA.status, download: cD.status });

  // ---- W6: the next capability's first step: the person's record again -------------------------------------------------------
  await openClient(p);   // the Owner's screen session is still theirs (only other people signed in since)
  await p.locator('[data-export-line="ready"]').waitFor({ timeout: 15_000 }).catch(() => undefined);
  ok("W6: back on the client's record, the line under the header still offers this export's download", (await p.locator('[data-export-line="ready"]').count()) === 1 && (await more(p).count()) === 1);
  await p.goto(`${BASE}/front-office/leads/${leadId}`);
  await p.getByRole("heading", { level: 1 }).first().waitFor({ timeout: 60_000 });
  await more(p).waitFor({ timeout: 15_000 }).catch(() => undefined);
  ok("W6: the person's lead carries the same More › Export personal data", (await more(p).count()) === 1);
  await shot(p, "7-lead-again");
  ok("W: no page error for the Owner", errors.length === 0, errors.slice(0, 3));
  await ctx.close();
} finally { await browser.close(); }
process.exit(summary() === 0 ? 0 : 1);
